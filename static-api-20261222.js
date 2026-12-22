/* Claude 아티팩트용 정적 API: 원래 Worker(worker/index.js)의 읽기 경로를 브라우저에서 같은 규칙으로 재현한다.
   쓰기(/api/editor/*)는 없으며, 새 수업은 Claude가 bucket/ 파일로 추가 배포한다. */
(function(){
  const realFetch=window.fetch.bind(window);
  const schedule=window.StudySchedule;
  const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
  const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T00:00:00Z'));
  const ANCHOR=schedule.anchor;
  const dailyKey=d=>(d>=schedule.transition?'weekdays-v1/':'daily-v2/')+d+'.json';
  let index=null;
  const loadIndex=()=>index||(index=realFetch('bucket/index.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('index');return r.json();}));
  const has=async key=>{const i=await loadIndex();const [p,f]=key.split('/');return (i[p]||[]).includes(f.replace(/\.json$/,''));};
  const get=async key=>{if(!await has(key))return null;const r=await realFetch('bucket/'+key,{cache:'no-store'});return r.ok?r.json():null;};
  async function scheduled(d){let doc=await get(dailyKey(d));if(!doc&&schedule.reservations[d])doc=await get('daily-v2/'+schedule.reservations[d]+'.json');if(!doc)return null;return doc.date===d?doc:{...doc,date:d,originalReservationDate:doc.date};}
  async function catalog(){
    const i=await loadIndex(),t=day(),dates=new Set(),legacy=[],archive=[];
    for(const d of i['daily-v2']||[]){if(!validDate(d)||d>t)continue;if(d<'2026-10-31')dates.add(d);else if(d==='2026-10-31')archive.push(d);}
    for(const d of i['weekdays-v1']||[]){if(validDate(d)&&d<=t&&schedule.isStudyDay(d))dates.add(d);}
    for(const d of i.daily||[]){if(validDate(d)&&d<=t)legacy.push(d);}
    for(const [date,src] of Object.entries(schedule.reservations))if(date<=t&&(i['daily-v2']||[]).includes(src))dates.add(date);
    return {today:t,dates:[...dates].sort(),archiveDates:archive.sort(),legacyDates:legacy.sort(),anchor:ANCHOR,questionsPerDay:5,studyDays:[1,2,3,4,5],isStudyDay:schedule.isStudyDay(t),holiday:schedule.holidayName(t),holidayCalendarThrough:schedule.holidayCalendarThrough,nextStudyDate:schedule.nextStudyDay(t),updatedAt:new Date().toISOString()};
  }
  async function route(path){
    if(path==='catalog')return json(await catalog());
    const [kind,d]=path.split('/');
    if(!['daily','legacy','archive'].includes(kind))return json({error:'Not found'},404);
    if(!validDate(d)||d>day())return json({error:'Not released'},404);
    if(kind==='daily'){
      if(!schedule.isStudyDay(d)&&d>='2026-10-31')return json({error:'Weekend or public holiday break'},404);
      const data=d<ANCHOR?await get('daily/'+d+'.json'):await scheduled(d);
      return data?json(data):json({error:'Not ready'},404);
    }
    if(kind==='archive'&&d!=='2026-10-31')return json({error:'Not found'},404);
    const data=await get((kind==='legacy'?'daily/':'daily-v2/')+d+'.json');
    return data?json(data):json({error:'Not ready'},404);
  }
  window.fetch=function(input,init){
    const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
    const m=/^(?:\.\/|\/)?api\/([^?#]+)/.exec(url);
    if(m)return route(m[1]).catch(()=>json({error:'Local data error'},500));
    return realFetch(input,init);
  };
})();

/* 학습 기록 동기화: 앱 원래 저장(localStorage 'ielts-night-pro.v1')은 그대로 두고, Claude db에 개인 사본을 둔다.
   기기·브라우저가 바뀌거나 브라우저 저장이 지워져도 최신 기록을 되살린다. */
(function(){
  const KEY='ielts-night-pro.v1',STAMP='ielts-night-pro.savedAt',CHUNK=150000;
  const proto=Storage.prototype,origSet=proto.setItem;
  let local=null;try{local=window.localStorage;}catch{}
  const read=k=>{try{return local?.getItem(k)??null;}catch{return null;}};
  let ctx=null,pushTimer=null,pending=null,writing=false,banner=null;
  const status=t=>{window.SYNC_STATUS=t;const el=document.getElementById('sync-status');if(el)el.textContent=t;};
  async function getCtx(){
    if(ctx)return ctx;
    if(!window.claude?.use)return null;
    const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
    if(!db||!user)return null;
    const id=await user.id();if(!id)return null;
    return ctx={db,base:'data/users/'+id+'/'};
  }
  async function pull(c){
    const meta=await c.db.doc(c.base+'meta').get();
    if(!meta.exists)return null;
    const m=meta.data();let s='';
    for(let i=0;i<m.n;i++){const p=await c.db.doc(c.base+'c'+i).get();if(!p.exists)return null;s+=p.data().s;}
    if(s.length!==m.len)return null;
    return {savedAt:m.savedAt,value:s};
  }
  async function push(value,savedAt){
    const c=await getCtx();if(!c)return;
    const n=Math.max(1,Math.ceil(value.length/CHUNK));
    for(let i=0;i<n;i++)await c.db.doc(c.base+'c'+i).set({s:value.slice(i*CHUNK,(i+1)*CHUNK)});
    await c.db.doc(c.base+'meta').set({savedAt,len:value.length,n,v:1});
    status('Claude에 저장됨 · '+new Date(savedAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}));
  }
  async function drain(){
    if(writing||!pending)return;writing=true;
    while(pending){const p=pending;pending=null;try{await push(p.value,p.savedAt);}catch{status('Claude 저장 실패 · 다음 변경 때 다시 시도');}}
    writing=false;
  }
  function schedule(value,savedAt){pending={value,savedAt};clearTimeout(pushTimer);pushTimer=setTimeout(drain,1500);}
  proto.setItem=function(k,v){
    origSet.call(this,k,v);
    if(this===local&&k===KEY){const t=Date.now();try{origSet.call(this,STAMP,String(t));}catch{}schedule(String(v),t);}
  };
  function showReload(){
    if(banner)return;
    banner=document.createElement('div');banner.className='sync-banner';
    banner.innerHTML='<span>다른 기기에서 저장한 최신 학습 기록이 있습니다.</span><button type="button">불러오기</button>';
    banner.querySelector('button').addEventListener('click',()=>location.reload());
    document.body.append(banner);
  }
  /* 앱 시작 전 최대 5초 동안 Claude 기록을 확인한다. 늦게 도착하면 배너로 알린다. */
  window.STATE_READY=new Promise(resolve=>{
    let done=false;const finish=()=>{if(!done){done=true;resolve();}};
    setTimeout(finish,5000);
    (async()=>{
      try{
        const c=await getCtx();
        if(!c){status(window.claude?.use?'Claude 저장소 연결 안 됨 · 이 브라우저에만 저장':'이 휴대폰에 저장됨 · 내 교재에서 JSON 백업 권장');finish();return;}
        const remote=await pull(c);
        const localAt=Number(read(STAMP)||0),localVal=read(KEY);
        if(remote&&remote.savedAt>localAt){
          if(!done){try{origSet.call(local,KEY,remote.value);origSet.call(local,STAMP,String(remote.savedAt));}catch{}status('Claude 기록 불러옴');}
          else showReload();
        }else if(localVal&&(!remote||localAt>remote.savedAt)){schedule(localVal,localAt||Date.now());}
        else status('Claude와 동기화됨');
      }catch{status('Claude 저장소 확인 실패 · 이 브라우저에만 저장');}
      finish();
    })();
  });
})();

/* 파일 저장: 아티팩트 안에서는 <a download>가 막히므로 Claude downloads 기능을 쓴다. */
window.claudeSave=async function(name,blob){
  const d=window.claude?.use?await claude.use('downloads'):null;
  if(!d)throw Error('unavailable');
  return d.save({filename:name,data:blob});
};

/* 확인 창: 아티팩트 프레임은 브라우저 confirm()을 막으므로 화면 안에 직접 그린다. */
window.askConfirm=function(msg){
  return new Promise(res=>{
    const d=document.createElement('div');
    d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
    d.style.cssText='position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.45)';
    d.innerHTML='<div style="max-width:420px;width:100%;background:#fff;color:#111;border-radius:16px;padding:20px 18px;font-size:16px;line-height:1.55;box-shadow:0 10px 30px rgba(0,0,0,.25)"><p style="margin:0 0 16px"></p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" data-v="0" style="min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #ccc;background:#fff;color:#111;font-size:16px">취소</button><button type="button" data-v="1" style="min-height:44px;padding:0 18px;border-radius:10px;border:0;background:#17695f;color:#fff;font-size:16px;font-weight:600">확인</button></div></div>';
    d.querySelector('p').textContent=msg;
    d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;d.remove();res(b.dataset.v==='1');});
    document.body.append(d);d.querySelector('[data-v="1"]').focus();
  });
};
