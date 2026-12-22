(function(root){
  const schedule=root.StudySchedule||(typeof require!=='undefined'?require('./schedule.js'):null);
  const day=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  const ordinal=d=>Math.floor(Date.parse(d+'T00:00:00Z')/86400000);
  const add=(d,n)=>new Date((ordinal(d)+n)*86400000).toISOString().slice(0,10);
  const norm=s=>String(s??'').toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'');
  function score(q,input){let n=norm(input);if(!n)return false;const words=n.split(/\s+/).filter(x=>!/^\d+(?:[:.,]\d+)*(?:st|nd|rd|th)?$/.test(x));if(q.type==='completion'&&words.length>(q.limit??1))return false;return q.answer.split('/').some(a=>norm(a)===n);}
  const DAILY_ANCHOR='2026-10-28';
  function plan(anchor,date){const delta=Math.max(0,schedule.offset(anchor,date));return {parts:[delta%4+1],window:Math.floor(delta/4)%2,round:Math.floor(delta/8)};}
  function makeSession(bank,anchor,date,practice=false){const p=plan(anchor,date),tracks=p.parts.map(part=>{const pool=bank.filter(t=>t.part===part&&!t.archived&&t.questions.length>=10);if(!pool.length)throw new Error('Part '+part+'에 연습 세트가 없습니다.');return pool[p.round%pool.length];});const ids=tracks.flatMap(t=>t.questions.slice(p.window*5,p.window*5+5).map(q=>q.id));return {id:date+(practice?'-extra':''),date,parts:p.parts,trackIds:tracks.map(t=>t.id),ids,answers:{},submitted:false,mode:'exam',assisted:false,played:{},createdAt:new Date().toISOString()};}
  function syncDailySession(state,set){const date=set.date,old=state.sessions[date],ids=set.tracks.flatMap(t=>t.questions.map(q=>q.id));if(old&&JSON.stringify(old.ids)===JSON.stringify(ids))return old;if(old){let key=date+'-previous';while(state.sessions[key])key+='-previous';state.sessions[key]={...old,id:key};for(const h of state.history)if(h.sessionId===date)h.sessionId=key;}
  return state.sessions[date]={id:date,date,parts:set.tracks.map(t=>t.part),trackIds:set.tracks.map(t=>t.id),ids,answers:{},mode:'exam',assisted:false,played:{},clipVersion:2,daily:true,submitted:false,createdAt:new Date().toISOString()};}
  function review(m,correct,date,at=new Date().toISOString()){if(m.resolved)return m;return {...m,stage:1,due:null,resolved:true,reviewCorrect:!!correct,completedAt:at,lastReview:date};}
  function firstSubmissionType(history,ss,rows){const seen=new Set(history.filter(h=>h.type==='initial').flatMap(h=>h.results.map(r=>r.qid)));return ss.practice||rows.every(r=>seen.has(r.qid))?'practice':'initial';}
  function migrateProgress(state){if(state.progressVersion===2)return state;for(const h of state.history){const ss=state.sessions[h.sessionId];if(h.type!=='review'&&ss&&!ss.practice)h.type='initial';}for(const m of Object.values(state.mistakes)){const reviews=state.history.filter(h=>h.type==='review').flatMap(h=>h.results.map(r=>({...r,date:h.date}))).filter(r=>r.qid===m.qid);if(reviews.length){m.resolved=true;m.reviewCorrect=reviews[0].ok;m.completedAt=reviews[0].date;}m.due=null;}state.progressVersion=2;return state;}
  function accuracy(history,part){const rows=history.filter(a=>a.type==='initial');let seen=new Set(),n=0,c=0;for(const a of rows)for(const r of a.results){if((!part||r.part===part)&&!seen.has(r.qid)){seen.add(r.qid);n++;if(r.ok)c++;}}return {n,c,percent:n?Math.round(c/n*100):null};}
  const weekStart=date=>add(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
  const recordDate=h=>h.studyDate||h.date;
  function initialHistory(history){const seen=new Set();return history.map((h,i)=>({...h,_index:i})).filter(h=>h.type==='initial').sort((a,b)=>String(a.at||a.date).localeCompare(String(b.at||b.date))||a._index-b._index).map(h=>({...h,results:h.results.filter(r=>{if(seen.has(r.qid))return false;seen.add(r.qid);return true;})})).filter(h=>h.results.length);}
  function weeklySummary(history,date){const start=weekStart(date),end=add(start,4),rows=initialHistory(history).filter(h=>recordDate(h)>=start&&recordDate(h)<=end&&schedule.isStudyDay(recordDate(h)));const a=accuracy(rows);return {start,end,history:rows,...a,days:new Set(rows.map(recordDate)).size,average:a.n?a.c/a.n*5:null};}
  function orderMistakes(mistakes,history,filter='open'){
    const first=new Map(),reviewed=new Map();
    history.forEach((h,index)=>h.results.forEach((r,position)=>{
      const event={at:h.at||h.date||'',index,position};
      if(h.type==='review'&&!reviewed.has(r.qid))reviewed.set(r.qid,event);
      if(h.type!=='review'&&!r.ok&&!first.has(r.qid))first.set(r.qid,event);
    }));
    function stamp(m){
      const event=(m.resolved?reviewed:first).get(m.qid);
      const at=m.resolved
        ? (m.completedAt?.includes('T')?m.completedAt:event?.at||m.completedAt||m.lastReview)
        : event?.at||m.createdAt;
      return {at:at||'',index:event?.index??-1,position:event?.position??0};
    }
    return Object.values(mistakes).filter(m=>filter==='all'||(filter==='resolved'?m.resolved:!m.resolved)).sort((a,b)=>{
      const x=stamp(a),y=stamp(b);
      return y.at.localeCompare(x.at)||y.index-x.index||x.position-y.position||a.qid.localeCompare(b.qid,undefined,{numeric:true});
    });
  }
  function band(n){return [[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[11,4]].find(([min])=>n>=min)?.[1]??null;}
  function validateBank(input){if(!Array.isArray(input)||!input.length||input.length>100)throw new Error('1~100개 세트의 JSON 배열을 입력하세요.');let ids=new Set();return input.map(t=>{if(!t||typeof t.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(t.id)||ids.has(t.id)||![1,2,3,4].includes(t.part)||typeof t.title!=='string'||!Array.isArray(t.questions)||t.questions.length!==10||!Array.isArray(t.segments)||!t.segments.length)throw new Error('세트 ID·Part·제목·10문항·segments를 확인하세요.');ids.add(t.id);let qids=new Set();for(const q of t.questions){if(!q||typeof q.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(q.id)||qids.has(q.id)||typeof q.prompt!=='string'||!q.prompt.trim()||typeof q.answer!=='string'||!q.answer.trim()||!Number.isInteger(q.segment)||!t.segments[q.segment]||!['choice','matching','completion','map'].includes(q.type)||q.limit!==undefined&&(!Number.isInteger(q.limit)||q.limit<1||q.limit>5))throw new Error('문항 형식·정답·segment 참조가 잘못되었습니다.');qids.add(q.id);if(q.type!=='completion'&&(!Array.isArray(q.options)||q.options.length<2||!q.options.some(o=>String(o).startsWith(q.answer+'.'))))throw new Error('선택지에 정답 기호가 없습니다.');}for(const s of t.segments)if(typeof s.text!=='string'||!s.text.trim()||typeof s.ko!=='string')throw new Error('대본과 한국어 해석 형식이 잘못되었습니다.');if(t.audio&&!/^https?:\/\//.test(t.audio)&&!/^audio\/[-\w.]+$/.test(t.audio))throw new Error('음원은 https 주소 또는 audio/ 파일이어야 합니다.');return t;});}
  root.Core={isStudyDay:schedule.isStudyDay,holidayName:schedule.holidayName,nextStudyDay:schedule.nextStudyDay,weekStart,recordDate,initialHistory,weeklySummary,orderMistakes,DAILY_ANCHOR,syncDailySession,firstSubmissionType,migrateProgress,day,ordinal,add,norm,score,plan,makeSession,review,accuracy,band,validateBank};if(typeof module!=='undefined')module.exports=root.Core;
})(typeof window!=='undefined'?window:globalThis);
