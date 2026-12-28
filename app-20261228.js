'use strict';
const C=Core, KEY='ielts-night-pro.v1', today=C.day();
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
const empty=()=>({version:1,anchor:today,sessions:{},history:[],mistakes:{},custom:[],mocks:[]});
let S;try{S=JSON.parse(localStorage.getItem(KEY))||empty();if(S.version!==1)throw Error();}catch{S=empty();}
C.migrateProgress(S);
let bank=[...BANK,...S.custom], tab='records', activeId=today, trackIndex=0, activeTrack=null, objectUrl=null,pendingSeek=null,loop=null,loopTimer=null,loopRemaining=0;
let selectionDate=today,notified=false;const reasons=['미분류','못 들음','철자','복수형','숫자·날짜','의미·바꿔쓰기','정정·오답유도','집중력'];
function notify(text){$('#notice').textContent=text;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));return true;}catch{notify('저장 공간이 부족하거나 저장이 차단됐습니다. 내 교재에서 백업을 내려받으세요.');return false;}}
function current(){return S.sessions[activeId];}
function ensureSession(){
  if(!C.isStudyDay(today))return;
  const set=window.DAILY_SET;
  if(set){
    C.syncDailySession(S,set);
  }else if(!S.sessions[today]){
    S.sessions[today]={...C.makeSession(bank,C.DAILY_ANCHOR,today,true),id:today,practice:true,mode:'learn',assisted:true};
  }
  save();
}
function pendingWeekdaySets(){
  const completed=new Set(Object.values(S.sessions).filter(s=>s.submitted&&!s.practice).flatMap(s=>s.ids||[]));
  for(const h of S.history.filter(h=>h.type==='initial')){
    for(const result of h.results)completed.add(result.qid);
  }
  return [...(window.DAILY_SETS?.values()||[])].filter(set=>
    set.date<today&&C.isStudyDay(set.date)&&set.tracks.some(t=>t.questions.some(q=>!completed.has(q.id)))
  ).sort((a,b)=>a.date.localeCompare(b.date));
}
function findQ(id){for(const t of bank){const q=t.questions.find(q=>q.id===id);if(q)return {q,t};}return null;}
function sessionWindow(t){if(tab!=='today'||!current()?.trackIds.includes(t.id)||t.localAudio||!t.windows)return null;const ids=current().ids;return t.windows[ids.includes(t.questions[0].id)?0:1];}
function trackDuration(t){return sessionWindow(t)?.duration??t.duration;}
function mapHTML(){return `<figure class="museum-plan"><figcaption>Harbour Museum · N ↑<br><small>A–H 중 선택 · 같은 기호 재사용 가능</small></figcaption><svg viewBox="0 0 330 270" role="img" aria-label="북쪽 위: A B C, 중간: D 통로 E, 남쪽 아래: F G H. 중앙 통로가 입구부터 북쪽까지 이어집니다."><rect x="10" y="10" width="310" height="230" rx="9" fill="#f1f5f9" stroke="#94a3b8"/><path d="M165 230 V40 M50 125 H280 M50 45 H280" stroke="white" stroke-width="25"/>${[['A',55,45],['B',165,25],['C',275,45],['D',55,125],['E',275,125],['F',55,205],['G',165,205],['H',275,205]].map(([x,a,b])=>`<g><rect x="${a-22}" y="${b-17}" width="44" height="34" rx="7" fill="white" stroke="#64748b"/><text x="${a}" y="${b+6}" text-anchor="middle" fill="#0f172a" font-size="19" font-weight="700">${x}</text></g>`).join('')}<text x="165" y="265" text-anchor="middle" fill="#334155" font-size="13">↑ MAIN ENTRANCE</text></svg></figure>`;}
function formatLabel(q){return ({'multiple-choice':'객관식 · Choose ONE letter','matching':'매칭 · Choose ONE letter','map':'도면 표시 · Choose ONE letter A–H','form':'양식 완성','note':'노트 완성','sentence':'문장 완성','short-answer':'단답형'})[q.format]||'빈칸 완성';}
function typeGuide(){return `<details class="card"><summary>실제 시험 유형 · 풀이 안내</summary><p class="note">새 문제는 Cambridge 17~21의 Part별 구성·바꿔쓰기·오답 유도 방식을 참고해 제작합니다. Part 1 생활정보 → Part 2 안내·위치 → Part 3 의견·합의 → Part 4 강의·노트 완성. 공식 기출과 같은 난도임을 검증한 자료는 아닙니다.</p><p class="note">IDP의 6개 유형을 기준으로 연습합니다. 한 회차가 모든 유형을 포함하지는 않습니다.</p><ul><li>객관식: 선택지에서 가장 적절한 답 고르기</li><li>매칭: 항목과 설명 연결하기</li><li>지도·도면·다이어그램: 방향과 위치 표시하기</li><li>양식·노트·표·순서도·요약 완성: 지시된 단어 수 지키기</li><li>문장 완성: 문법과 문맥에 맞게 빈칸 채우기</li><li>단답형: 질문에 필요한 정보만 짧게 쓰기</li></ul><p class="note">현재 문제 은행에는 객관식·매칭·도면·양식/노트·문장·단답형이 있습니다. 도면 문제는 순환 과정에서 등장합니다. 5문항 음원은 전체 Part를 절반으로 나눈 연습 구간입니다.</p><a href="https://ielts.idp.com/prepare/article-free-listening-practice-questions/" target="_blank" rel="noopener">IDP 공식 유형 안내 ↗</a><button class="type-practice" data-library="p2-harbour-plan">도면 유형 바로 연습하기</button></details>`;}
function selectedTracks(){return (current()?.trackIds||[]).map(id=>bank.find(t=>t.id===id));}
function done(){return !!current()?.submitted;}
function restricted(){return tab==='today'&&current()?.mode==='exam'&&!done();}
function answered(){return current().ids.filter(id=>String(current().answers[id]??'').trim()).length;}
function format(n){return Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'0:00';}
function accuracyText(a){return a.n?a.percent+'%':'—';}
const navs=[['records','◴','성적'],['today','▶︎','강의'],['mistakes','↺','오답'],['books','＋','내 교재']];
function renderNav(){for(const [id,mobile] of [['nav',false],['mobile-nav',true]])$('#'+id).innerHTML=navs.map(([k,icon,label])=>`<button data-tab="${k}" class="${tab===k?'active':''}">${mobile?`<b>${icon}</b>`:`<span>${icon}</span>`}${label}</button>`).join('');}
function dueCount(){return Object.values(S.mistakes).filter(m=>!m.resolved).length;}
function render(){renderNav();$('#player').hidden=tab==='records'||tab==='books'||tab==='today'&&(!current()||selectedTracks().some(track=>!track)||(!C.isStudyDay(today)&&activeId===today));$('#date').textContent=C.day()+' · KST';$('#page-title').textContent=({today:'강의 듣기',lessons:'리스닝 라이브러리',mistakes:'근거를 찾는 오답노트',records:'성적 현황',books:'내 교재와 학습 데이터'})[tab];$('#view').innerHTML=({today:renderToday,lessons:renderLessons,mistakes:renderMistakes,records:renderRecords,books:renderBooks})[tab]();playerControls();}
function completedSetSession(set){
  return Object.values(S.sessions).find(s=>s.submitted&&!s.practice&&set.tracks.every(t=>s.trackIds?.includes(t.id)));
}
/* '26.12.23. 사용자 요청: 1 성적(현재 점수·목표·기록) / 2 강의(오늘·밀린 수업) / 3 오답 / 4 내 교재 */
const GOALS=[[16,'5.0','1단계 목표'],[23,'6.0','2단계 목표'],[30,'7.0','최종 목표']],PART_GOAL={1:9,2:8,3:6,4:7};
function lessonStatus(){
  const sets=[...(window.DAILY_SETS?.values()||[])].filter(s=>s.date<=today&&C.isStudyDay(s.date)),answeredIds=new Set();
  for(const s of Object.values(S.sessions))if(s.submitted&&!s.practice)for(const id of s.ids||[])answeredIds.add(id);
  for(const h of S.history)if(h.type==='initial')for(const r of h.results)answeredIds.add(r.qid);
  const heard=sets.filter(s=>s.tracks.every(t=>t.questions.every(q=>answeredIds.has(q.id)))),missed=pendingWeekdaySets();
  return {total:sets.length,heard:heard.length,left:sets.length-heard.length,missed,todayLeft:sets.some(s=>s.date===today)&&!heard.some(s=>s.date===today)};
}
/* 실제 시험처럼 Part마다 10문항: 처음 제출한 답 가운데 Part별 가장 최근 10문항을 모아 40문항으로 본다. */
function currentLevel(){
  const rows=C.initialHistory(S.history).flatMap(h=>h.results),parts=[1,2,3,4].map(p=>{const r=rows.filter(x=>x.part===p).slice(-10);return {p,n:r.length,c:r.filter(x=>x.ok).length};});
  const ready=parts.every(x=>x.n>=5),score=ready?parts.reduce((a,x)=>a+Math.round(x.c/x.n*10),0):null;
  return {parts,ready,score,band:score===null?null:C.band(score)};
}
function missedRows(list){return list.map(set=>{const t=set.tracks[0],started=S.sessions[set.date]?.trackIds?.includes(t.id);return `<div class="list-item row between"><div><small>${esc(set.date)} · Part ${t.part}</small><br><strong>${esc(t.title)}</strong></div><button data-makeup="${esc(set.date)}">${started?'이어서 풀기':'수업 시작'}</button></div>`;}).join('');}
const pct=n=>Math.max(0,Math.min(100,n/40*100));
function lessonBar(L){return `<div class="row between"><span>들은 수업</span><span>전체 ${L.total}개</span></div>
    <div class="cover-big"><strong>${L.heard}</strong><span>개 완료</span><em>${L.left?`남은 수업 ${L.left}개`:'모두 완료'}</em></div>
    <div class="cover-bar" role="img" aria-label="전체 ${L.total}개 중 ${L.heard}개 완료"><i style="width:${L.heard/L.total*100}%"></i></div>`;}
/* 1번 화면 위쪽: 현재 성적과 목표, 수강 현황 */
function renderScore(){
  const L=lessonStatus(),V=currentLevel(),k=L.missed.length;
  let level;
  if(!V.ready)level=`<section class="cover-card"><div class="row between"><span>지금 내 성적</span><span>목표 7.0</span></div><p>Part마다 한 수업(5문항)씩 채점하면 현재 점수와 목표까지의 차이가 나옵니다.</p></section>`;
  else{
    const goal=GOALS.find(g=>V.score<g[0]),gap=30-V.score,weak=V.parts.map(x=>({...x,s:Math.round(x.c/x.n*10)})).sort((a,b)=>(PART_GOAL[b.p]-b.s)-(PART_GOAL[a.p]-a.s))[0];
    level=`<section class="cover-card">
    <div class="row between"><span>지금 내 성적</span><span>목표 7.0</span></div>
    <div class="cover-big"><strong>${V.band===null?'4.0 미만':V.band.toFixed(1)}</strong><span>40문항 중 ${V.score}개</span><em>${gap>0?`${gap}개 더 필요`:'목표 도달'}</em></div>
    <div class="cover-bar goal" role="img" aria-label="40문항 중 ${V.score}개, 목표 30개"><i style="width:${pct(V.score)}%"></i>${GOALS.map(g=>`<b style="left:${pct(g[0])}%"></b>`).join('')}</div>
    <div class="cover-scale">${GOALS.map(g=>`<span style="left:${pct(g[0])}%">${g[1]}<small>${g[0]}개</small></span>`).join('')}</div>
    <p><strong>${goal?`${goal[2]} ${goal[1]}까지 ${goal[0]-V.score}개만 더 맞히면 됩니다.`:'목표 점수에 도달했습니다. 이 점수를 계속 지키세요.'}</strong>${gap>0?`<br>5문항 수업에서 평균 ${(V.score/8).toFixed(1)}개를 맞히고 있습니다. 목표는 평균 3.8개입니다.`:''}</p>
    <div class="cover-parts">${V.parts.map(x=>{const s=Math.round(x.c/x.n*10);return `<div><span>Part ${x.p}</span><div class="cover-bar goal"><i style="width:${s*10}%"></i><b style="left:${PART_GOAL[x.p]*10}%"></b></div><span><strong>${s}</strong> / 목표 ${PART_GOAL[x.p]}</span></div>`;}).join('')}</div>
    ${PART_GOAL[weak.p]>weak.s?`<p>가장 부족한 곳은 Part ${weak.p}입니다.${L.missed.filter(s=>s.tracks[0].part===weak.p).length?` 밀린 Part ${weak.p} 수업 ${L.missed.filter(s=>s.tracks[0].part===weak.p).length}개부터 들어 보세요.`:''}</p>`:''}
    <small class="cover-note">Part별 최근 10문항, 처음 제출한 답 기준 · 앱 연습문제로 환산한 추정치이며 공식 점수가 아닙니다.</small>
  </section>`;}
  const lesson=L.total?`<section class="cover-card green">${lessonBar(L)}
    <p>${k?`하루 1개씩 더 들으면 ${Number(C.add(today,k-1).slice(5,7))}월 ${Number(C.add(today,k-1).slice(8))}일에 모두 따라잡습니다.`:L.left?'오늘 수업만 들으면 모두 완료입니다.':'밀린 수업이 없습니다. 이 흐름을 지켜 가세요.'}</p>
    <button data-tab="today">강의 들으러 가기</button></section>`:'';
  return `<div class="cover">${level}${lesson}</div>`;
}
/* 2번 화면 위쪽: 오늘 수업과 밀린 수업 고르기 */
function renderLessonPicker(){
  const L=lessonStatus(),k=L.missed.length,next=L.missed[0],set=C.isStudyDay(today)?window.DAILY_SETS?.get(today):null,t=set?.tracks[0];
  const row=(name,sub,btn)=>`<div class="pick"><div><small>${name}</small><strong>${sub}</strong></div>${btn}</div>`;
  return `<div class="cover"><section class="cover-card picker">
    ${t?row(`오늘 수업 · Part ${t.part}`,esc(t.title),`<button class="primary" data-action="golesson">${L.todayLeft?'듣기':'결과 보기'}</button>`):''}
    ${next?row(`밀린 수업 ${k}개 · ${esc(next.date.slice(5).replace('-','/'))} Part ${next.tracks[0].part}`,esc(next.tracks[0].title),`<button class="primary" data-makeup="${esc(next.date)}">듣기</button>`):row('밀린 수업','없습니다','')}
  </section>${C.isStudyDay(today)&&k>1?`<details class="card"><summary>밀린 수업 ${k}개 모두 보기</summary>${missedRows(L.missed)}</details>`:''}</div>`;
}
function renderWeekend(){
  const next=C.nextStudyDay(today),holiday=C.holidayName(today);
  const saturday=C.add(C.weekStart(today),5)===today;
  const pending=pendingWeekdaySets(),pendingDates=new Set(pending.map(s=>s.date));
  const completed=[...(window.DAILY_SETS?.values()||[])].filter(set=>set.date<today&&C.isStudyDay(set.date)&&!pendingDates.has(set.date)).sort((a,b)=>b.date.localeCompare(a.date));
  const unavailable=window.DAILY_ERROR||'';
  return `${renderLessonPicker()}<section class="hero">
    <h2>${holiday?esc(holiday)+' · 휴식':saturday?'토요일 · 휴식':'일요일 · 휴식'}</h2>
    <p class="note">오늘은 새 수업 없이 쉬는 날입니다. 원하시면 미완료 수업을 보충하거나 지난 수업을 복습하세요.</p>
    <p class="note">다음 새 수업 ${next} · Part ${C.plan(C.DAILY_ANCHOR,next).parts[0]}</p>
    <div class="row"><button data-tab="mistakes">오답 복습</button><button data-tab="records">주간 성적</button></div>
  </section>
  ${unavailable?`<section class="card" role="alert"><p>${esc(unavailable)}</p><button data-action="reload">다시 불러오기</button></section>`:''}
  <section class="card" style="margin-top:16px">
    <h3>미완료 수업 ${pending.length?pending.length+'개':''}</h3>
    <p class="note">오래된 수업부터 표시합니다. 보충 점수는 원래 배정된 학습일에 반영됩니다.</p>
    ${pending.map(set=>{
      const track=set.tracks[0];
      const started=S.sessions[set.date]?.trackIds?.includes(track.id);
      return `<div class="list-item row between">
        <div><small>${esc(set.date)} · Part ${track.part}</small><br><strong>${esc(track.title)}</strong></div>
        <button data-makeup="${esc(set.date)}">${started?'이어서 풀기':'수업 시작'}</button>
      </div>`;
    }).join('')}
    ${!pending.length&&!unavailable?'<p class="note">밀린 평일 수업이 없습니다. 편하게 쉬셔도 됩니다.</p>':''}
  </section>
  <details class="card"><summary>완료한 수업 복습 · ${completed.length}개</summary>
    ${completed.map(set=>{const track=set.tracks[0],session=completedSetSession(set);return `<div class="list-item">
      <small>${esc(set.date)} · Part ${track.part}</small><h3>${esc(track.title)}</h3>
      <div class="row">${session?`<button data-review="${esc(set.date)}">결과·대본·해석 보기</button>`:''}<button data-library="${esc(track.id)}">다시 연습</button></div>
    </div>`;}).join('')||'<p class="note">완료한 수업이 여기에 표시됩니다.</p>'}
  </details>`;
}
function renderToday(){
  if(!C.isStudyDay(today)&&activeId===today)return renderWeekend();
  const ss=current(),tracks=selectedTracks(),t=tracks[trackIndex];
  if(!t||tracks.some(track=>!track))return '<section class="card"><p>수업 자료를 불러오지 못했습니다. 연결을 확인하고 다시 열어 주세요.</p></section>';
  const week=C.weeklySummary(S.history,today),n=answered(),total=ss.ids.length;
  const ids=ss.ids.slice(trackIndex*5,trackIndex*5+5);
  return `
    ${activeId===today?renderLessonPicker():''}
    ${activeId!==today?`<p><button data-action="regular">${C.isStudyDay(today)?'오늘의 수업으로':'보충·복습 목록으로'}</button></p>`:''}
    ${Object.values(S.sessions).filter(x=>C.isStudyDay(today)&&!x.submitted&&!x.practice&&x.id!==activeId&&!pendingWeekdaySets().some(s=>s.date===x.id)&&x.trackIds?.every(id=>bank.some(t=>t.id===id))).map(x=>`<p><button data-resume="${esc(x.id)}">${esc(x.date)} 수업 이어서 풀기</button></p>`).join('')}
    <section class="hero" id="lesson">
      <div class="row between">
        <small>${esc(ss.date)}${ss.practice?' · 추가 연습':''} · Part ${ss.parts.join(' + ')}</small>
        ${ss.submitted?'<span class="pill">학습 완료</span>':''}
      </div>
      <h2>${esc(t.title)}</h2>
      <div class="progress"><div id="progress-fill" style="width:${(ss.submitted?total:n)/total*100}%"></div></div>
      <div class="row between"><small id="answercount">${n} / ${total}문항 입력</small><small>${format(trackDuration(t))}</small></div>
    </section>
    <div class="stats one">
      <div class="stat"><strong id="progress-number">${ss.submitted?ss.score:n} / ${total}</strong><small>${ss.submitted?'이번 수업 정답':'이번 수업 진행'}</small></div>
    </div>
    <div class="row between">
      <label class="row"><span class="note">풀이 방식</span><select id="mode" ${done()?'disabled':''}>
        <option value="exam" ${ss.mode==='exam'?'selected':''}>실전 · 1배속·1회</option>
        <option value="learn" ${ss.mode==='learn'?'selected':''}>학습 · 반복·배속 허용</option>
      </select></label>
      ${C.isStudyDay(today)?'<button class="small ghost" data-action="otherpair">다음 Part 추가 연습</button>':''}
    </div>
    ${tracks.length>1?`<div class="part-tabs">${tracks.map((track,i)=>`<button class="part-tab ${trackIndex===i?'active':''}" data-track="${i}">Part ${track.part} · ${esc(track.title)}</button>`).join('')}</div>`:''}
    <section class="card" style="margin-top:15px">
      ${t.context?`<p class="note">${esc(t.context)}</p>`:''}
      ${t.map?mapHTML():''}
      ${ids.map((id,i)=>questionHTML(findQ(id).q,trackIndex*5+i,ss)).join('')}
    </section>
    ${!ss.submitted?`<section class="card">
      <div class="row between"><span class="note">빈 답안은 오답으로 채점됩니다.</span>
        <button class="primary" data-action="submit" ${n?'':'disabled'}>${total}문항 제출 · 채점</button>
      </div>
    </section>`:`<section class="card" id="full-transcript">
      <h2>전체 대본과 한국어 해석</h2>
      <div class="row">
        <button data-action="playboth">음원 다시 듣기</button>
        <button data-tab="mistakes">오답노트 · ${total-ss.score}문항</button>
      </div>
      ${tracks.map(track=>`
        ${tracks.length>1?`<h3>Part ${track.part} · ${esc(track.title)}</h3>`:''}
        ${track.segments.map((segment,i)=>`<div class="transcript-part">
          <div class="row between">
            <span class="badge">문단 ${i+1} · ${format(segment.start)}–${format(segment.end)}</span>
            <button class="small" data-evidence="${esc(track.id)}|${i}">이 문단 듣기</button>
          </div>
          <p class="context" lang="en">${esc(segment.text)}</p>
          <p class="translation">${esc(segment.ko||'등록된 해석이 없습니다.')}</p>
        </div>`).join('')}
      `).join('')}
    </section>`}
    ${typeGuide()}
  `;
}
function questionHTML(q,i,ss){const mates=q.type==='matching'?ss.ids.map((id,n)=>({n,x:findQ(id).q})).filter(m=>m.x.type==='matching'&&JSON.stringify(m.x.options)===JSON.stringify(q.options)).map(m=>m.n):[],group=mates.length>1;const t=findQ(q.id).t, val=ss.answers[q.id]??'',ok=ss.results?.find(r=>r.qid===q.id)?.ok;return `${group&&mates[0]===i?`<div class="matchbox"><strong>${mates[0]+1}~${mates[mates.length-1]+1}번 공통 보기</strong>${q.options.map(o=>`<p>${esc(o)}</p>`).join("")}</div>`:""}<article class="question" id="q-${esc(q.id)}"><span class="question-type">${formatLabel(q)}</span><p><span class="qn">${i+1}</span><span>${esc(q.prompt)}</span></p>${q.type==='completion'?`<label><span class="note">${q.limit===2?'NO MORE THAN TWO WORDS':q.format==='form'?'ONE WORD AND/OR A NUMBER':'ONE WORD ONLY'} · 철자·복수형 확인</span><br><input class="answer" aria-label="${i+1}번 답" data-answer="${esc(q.id)}" value="${esc(val)}" ${ss.submitted?'disabled':''} autocomplete="off" autocapitalize="off" spellcheck="false"></label>`:`<div class="options ${q.type==='map'?'map-options':group?'map-options letters':''}">${q.options.map(o=>{let v=o.split('.')[0];return `<label class="option"><input type="radio" name="${esc(q.id)}" data-answer="${esc(q.id)}" value="${esc(v)}" ${val===v?'checked':''} ${ss.submitted?'disabled':''}><span>${esc(q.type==='map'||group?v:o)}</span></label>`;}).join('')}</div>`}${ss.submitted?`<div class="result ${ok?'':'wrong'}"><div class="row between"><strong class="${ok?'good':'bad'}">${ok?'정답':'오답'} · 인정 답안 ${esc(q.answer.split('/').join(' / '))}</strong><span class="badge">원문 ${q.segment+1}문단</span></div><p class="note">내 답: ${esc(val||'(미입력)')}</p>${evidenceHTML(q,t,{repeatCount:ok?3:MISTAKE_REPEAT_COUNT})}${!ok?mistakeFields(q.id):''}</div>`:''}</article>`;}
function tagExplain(tag){return ({'동의어':'같거나 비슷한 의미를 다른 어휘로 표현합니다. 낱말이 달라도 문맥의 의미를 연결하세요.','품사변환':'동사·명사 등 단어의 형태를 바꾸어 같은 내용을 표현합니다. 예: installed → installation.','문장구조·압축':'관계절 등을 짧은 수식어로 바꾸거나 압축합니다. 예: residents who work → working residents.','원인·결과':'원인을 설명한 표현과 그로 인한 결과를 연결해야 합니다. 연결어와 작동 원리를 함께 확인하세요.','직접 정보':'이 문항은 직접 제시한 정보가 핵심입니다. 모든 문제가 바꿔쓰기 유형인 것은 아닙니다.','구절·문장':'한 단어만 치환하지 않고 구절이나 문장 전체의 뜻을 다른 방식으로 표현합니다.'})[tag]||'문제와 대본에서 의미가 어떻게 이어지는지 비교하세요.';}
const MISTAKE_REPEAT_COUNT = 5;
function evidenceAudioHTML(q,t,label='근거 문단 반복 듣기',repeatCount=3){const sg=t.segments[q.segment],aligned=!t.localAudio&&Number.isFinite(sg.start)&&Number.isFinite(sg.end);return `<div class="row"><button class="small" data-evidence="${esc(t.id)}|${q.segment}" data-evidence-repeat="${repeatCount}">${esc(label)}${aligned&&repeatCount===MISTAKE_REPEAT_COUNT?' · '+repeatCount+'회':''}</button><span class="note">${aligned?format(sg.start)+'–'+format(sg.end)+' · 실제 생성 구간':'시간 정렬 미확인 · 직접 A/B 지정'}</span></div>`;}
function evidenceHTML(q,t,{showAudio=true,repeatCount=3}={}){const sg=t.segments[q.segment];return `<p class="evidence">“${esc(q.evidence||'등록된 근거 문장이 없습니다.')}”</p><p>${esc(q.why||'등록된 해설이 없습니다.')}</p>${q.pair?.length===2?`<div class="pairs"><span><small>문제·의미 표현</small>${esc(q.pair[0])}</span><span>↔</span><span><small>음원·대응 표현</small>${esc(q.pair[1])}</span></div><span class="tag">${esc(q.tag||'구절·문장')}</span><p class="note">${esc(tagExplain(q.tag))}</p>`:''}${q.trap?`<p class="trap" style="margin-top:12px">오답 유도: ${esc(q.trap)}</p>`:''}<div class="context-block" style="margin-top:16px"><p class="eyebrow" style="margin:0 0 8px">근거 앞뒤 맥락·한국어 해석</p><p class="context">${esc(sg.text)}</p><p class="translation">${esc(sg.ko||'등록된 해석이 없습니다.')}</p></div>${showAudio?evidenceAudioHTML(q,t,undefined,repeatCount):''}`;}
function mistakeFields(){return '';}
function renderLessons(){return `<section class="hero"><span class="eyebrow">FOUR PARTS, ONE ROUTINE</span><h2>평일 5문항, 하루 한 Part</h2><p class="note">기본 ${BANK.length}개 전체 음원 · ${BANK.reduce((n,t)=>n+t.questions.length,0)}문항. 새 자료는 월~금에 공급되며, 아래는 추가 연습용 자료입니다.</p></section><div class="stats">${[1,2,3,4].map(p=>`<div class="stat"><small>PART ${p}</small><strong>${bank.filter(t=>t.part===p).reduce((n,t)=>n+t.questions.length,0)}문항</strong><small>${['일상 대화','사회 상황 독백','학업 토론','학술 강의'][p-1]}</small></div>`).join('')}</div>${bank.map(t=>`<section class="card"><div class="row between"><span class="eyebrow">PART ${t.part}</span><span class="pill">${t.source==='original'?'자체 제작':'내 교재'}</span></div><h3 style="margin-top:12px">${esc(t.title)}</h3><p class="note">${esc(t.context||'사용자 등록 세트')}<br>${t.wordCount||'—'}단어 · ${format(trackDuration(t))} · 10문항 · ${t.localAudio?'기기 저장 음원':t.source==='original'?'합성 MP3':'등록 음원'}</p><div class="row"><button data-library="${t.id}">별도 학습으로 열기</button><button data-trackdownload="${t.id}">MP3 다운로드 ↓</button></div></section>`).join('')}<section class="card"><h3>시험 적합도 기준과 출처</h3><p>Part 1은 생활 대화, Part 2는 사회 상황 독백, Part 3은 학업 토론, Part 4는 학술 강의로 구성했습니다. 문제의 의미와 녹음의 표현이 다를 수 있고, 처음 제시한 정보가 정정되기도 합니다.</p><p class="note">업로드된 Cambridge 20·21의 유형과 대본 분량을 참고했습니다. 자체 제작 문항은 실제 응시자에게 난도를 검증한 공식 기출이 아닙니다. 패러프레이징·오답유도 태그는 앱의 학습용 분류이며 공식 IDP 분류표가 아닙니다. 확인일 2026-10-27.</p><ul class="note"><li><a target="_blank" rel="noopener" href="https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening">IELTS 공식 Listening 형식</a></li><li><a target="_blank" rel="noopener" href="https://ielts.idp.com/prepare/article-ielts-listening-test-multiple-choice-questions">IDP: 객관식·패러프레이징·오답 선택지</a></li><li><a target="_blank" rel="noopener" href="https://ielts.idp.com/prepare/article-ielts-listening-test-4-strategies-for-success-in-part-4">IDP: Part 4 전략과 의미 대응</a></li></ul></section>`;}
function renderMistakes(){const list=Object.values(S.mistakes),filter=window.mistakeFilter||'open',part=window.mistakePart||'all';const numbers=new Map();for(const h of S.history.filter(h=>h.type!=='review'))h.results.forEach((r,i)=>{if(!r.ok&&!numbers.has(r.qid))numbers.set(r.qid,i+1);});const rows=C.orderMistakes(S.mistakes,S.history,filter).filter(m=>findQ(m.qid)&&(part==='all'||findQ(m.qid).t.part===+part));return `<div class="stats key"><div class="stat"><strong>${list.filter(m=>!m.resolved).length}</strong><small>오답 정리 대기</small></div><div class="stat"><strong>${list.filter(m=>m.resolved).length}</strong><small>오답 정리완료</small></div></div><div class="row" style="margin:20px 0"><select id="mistakefilter" aria-label="오답 상태">${[['open','정리 대기'],['resolved','정리완료'],['all','모든 오답']].map(([v,l])=>`<option value="${v}" ${filter===v?'selected':''}>${l}</option>`).join('')}</select><select id="mistakepart" aria-label="Part 필터"><option value="all">모든 Part</option>${[1,2,3,4].map(p=>`<option ${+part===p?'selected':''}>${p}</option>`).join('')}</select></div>${rows.length?rows.map(m=>{const {q,t}=findQ(m.qid);return `<article class="card"><span class="eyebrow">PART ${t.part} · ${esc(t.title)}</span><h3 style="margin-top:14px"><span class="qn">${numbers.get(q.id)??t.questions.indexOf(q)+1}</span>${esc(q.prompt)}</h3><span class="pill">${m.resolved?'오답 정리완료 ✓':'오답 정리 대기'}</span><p class="note">최초 답: ${esc(m.firstAnswer||'(미입력)')}</p>${!m.resolved&&q.options?`<p class="note">${q.options.map(esc).join('<br>')}</p>`:''}${!m.resolved?`<div class="row"><input data-retest="${q.id}" aria-label="${q.id} 재시험 답" placeholder="정답을 입력하세요" autocomplete="off" autocapitalize="off"><button data-retestcheck="${q.id}">재시험 채점 · 정리완료</button></div>`:`<p class="note">재시험 결과: ${m.reviewCorrect===false?'오답 · 아래 정답과 근거를 확인하세요.':'정답'} · 정리완료</p>`}${evidenceAudioHTML(q,t,'근거문단 바로 듣기',MISTAKE_REPEAT_COUNT)}<details><summary>정답·근거·전체 해석 확인</summary><p class="good">인정 정답: ${esc(q.answer.split('/').join(' / '))}</p>${evidenceHTML(q,t,{showAudio:false})}</details></article>`;}).join(''):'<section class="card"><h3>이 상태의 오답이 없습니다.</h3><button data-tab="today">오늘 학습으로</button></section>'}`;}
function renderRecords(){
const now=C.weekStart(today),selected=window.recordWeek||C.initialHistory(S.history).map(h=>C.weekStart(C.recordDate(h))).sort().pop()||now,w=C.weeklySummary(S.history,selected),a=w,days=Array.from({length:5},(_,i)=>C.add(w.start,i)),weeks=[...new Set([now,...C.initialHistory(S.history).map(h=>C.weekStart(C.recordDate(h)))])].sort().reverse(),labels=['월','화','수','목','금'];
const score=x=>x.average===null?'—':x.average.toFixed(1),range=x=>x.start+'(월) ~ '+x.end+'(금)';
return `${renderScore()}<h2 class="section-title">주간 기록</h2><label class="row weekpick"><select id="recordweek" aria-label="성적 확인 주간">${weeks.map(start=>`<option value="${start}" ${start===w.start?'selected':''}>${start} ~ ${C.add(start,4)}${start===now?' · 이번 주':''}</option>`).join('')}</select></label>
<div class="stats key"><div class="stat"><strong>${accuracyText(a)}</strong><small>주간 정답률</small></div><div class="stat"><strong>${a.c} / ${a.n}</strong><small>주간 정답 / 풀이 문항</small></div><div class="stat"><strong>${score(w)} / 5</strong><small>5문항 기준 주간 평균</small></div><div class="stat"><strong>${w.days} / 5일</strong><small>최초 실전 완료한 날</small></div></div>
<details class="card"><summary>점수 계산 방법</summary><p class="note">나중에 푼 밀린 수업의 점수는 원래 배정된 평일에 반영됩니다. 오답 재시험과 추가 연습은 제외하며, 미학습일은 0점으로 계산하지 않습니다. 과거 10문항 기록도 실제 문항 수로 반영합니다. 평균 = 정답 수 ÷ 풀이 문항 수 × 5. 이 부분 연습 점수는 IELTS 밴드 점수가 아닙니다.</p></details>
<section class="card"><h3>선택한 주의 Part별 정답률</h3>${[1,2,3,4].map(p=>{const x=C.accuracy(w.history,p);return `<div class="list-item"><div class="row between"><strong>Part ${p}</strong><span>${accuracyText(x)} <small>(${x.c}/${x.n})</small></span></div><div class="progress" style="margin:8px 0"><div style="width:${x.percent||0}%"></div></div></div>`;}).join('')}</section>
<section class="card"><h3>월~금 최초 실전 점수</h3><div class="chart">${days.map((d,i)=>{const x=C.accuracy(w.history.filter(h=>C.recordDate(h)===d)),v=x.percent||0;return `<div class="bar" style="height:${v}%" aria-label="${d} ${x.n?x.c+'/'+x.n+' 정답':'학습 기록 없음'}"><span>${x.n?v+'%':'—'}</span><small>${labels[i]}<br>${d.slice(5)}</small></div>`;}).join('')}</div></section>
<section class="card"><h3>지난 주 성적</h3><div class="weekly-table-wrap"><table class="weekly-table"><thead><tr><th>주간</th><th>정답/문항</th><th>정답률</th><th>평균/5</th></tr></thead><tbody>${weeks.map(d=>{const x=C.weeklySummary(S.history,d);return `<tr class="${d===w.start?'selected-week':''}"><td>${x.start.slice(5).replace("-","/")}~${x.end.slice(5).replace("-","/")}${d===now?' · 이번 주':''}</td><td>${x.c}/${x.n}</td><td>${accuracyText(x)}</td><td>${score(x)}</td></tr>`;}).join('')}</tbody></table></div></section>
${S.history.some(h=>h.date>=w.start&&h.date<=C.add(w.start,6)&&!C.isStudyDay(C.recordDate(h)))?`<details class="card"><summary>기존 주말 풀이 기록 · 주간 성적 제외</summary>${S.history.filter(h=>h.date>=w.start&&h.date<=C.add(w.start,6)&&!C.isStudyDay(C.recordDate(h))).slice().reverse().map(h=>`<p class="note">${h.date} · ${h.results.filter(r=>r.ok).length}/${h.results.length}</p>`).join('')}</details>`:''}<section class="card"><h3>공식 40문항 모의평가 기록</h3><p class="note">교재에서 직접 푼 40문항 결과를 별도로 저장합니다.</p><form id="mock-form" class="row"><input name="label" aria-label="모의평가 이름" required placeholder="예: Cambridge 21 Test 1"><input name="score" aria-label="40문항 정답 수" type="number" min="0" max="40" step="1" required placeholder="정답 수" style="width:110px"><button>40문항 결과 저장</button></form>${S.mocks.map(m=>`<div class="list-item row between"><span>${esc(m.date)} · ${esc(m.label)}</span><strong>${m.score}/40 · 참고 ${C.band(m.score)??'4.0 미만'}</strong></div>`).join('')}</section>
<section class="card"><h3>선택한 주의 풀이 기록</h3>${S.history.filter(h=>C.recordDate(h)>=w.start&&C.recordDate(h)<=w.end).slice().reverse().map(h=>`<details><summary>${C.recordDate(h)}${h.studyDate?' · '+h.date.slice(5)+' 보충':''} · ${h.type==='initial'?'최초 실전':h.type==='review'?'오답 정리완료':'학습·추가 연습'} · ${h.results.filter(r=>r.ok).length}/${h.results.length}</summary>${h.results.map(r=>`<p class="note">Part ${r.part} · ${esc(findQ(r.qid)?.q.prompt||r.qid)}<br>내 답 ${esc(r.input||'(미입력)')} · ${r.ok?'정답':'오답'}</p>`).join('')}</details>`).join('')||'<p class="note">이 주간에는 아직 풀이 기록이 없습니다.</p>'}</section>`;
}
function renderBooks(){return `<section class="card" style="margin-top:0"><h3>학습 데이터 백업</h3><p class="note">기록은 현재 브라우저에 저장됩니다. 브라우저 삭제·기기 변경 전 백업하세요. 다른 주소의 기존 앱 기록은 자동으로 옮겨지지 않습니다. 이 개선판의 JSON 백업을 복원할 수 있으며, 로컬 음원은 별도로 다시 연결합니다.</p><div class="row"><button data-action="backup">학습 데이터 JSON 다운로드</button><label class="row">백업 복원 <input id="restore" type="file" accept=".json,application/json"></label></div></section><section class="card"><h3>교재 세트 JSON 등록</h3><p class="note">각 세트는 Part별 10문항, 대본 문단과 한글 해석으로 구성합니다. 정답 근거·패러프레이징이 제공되지 않으면 미제공으로 표시합니다. 시작 전에 템플릿을 내려받으세요.</p><div class="row"><button data-action="template">등록 템플릿 ↓</button><button data-action="exportbank">기본 학습 자료 JSON ↓</button></div><textarea id="import-json" aria-label="교재 JSON 입력" rows="5" style="margin-top:15px" placeholder="세트 배열 JSON을 붙여 넣으세요"></textarea><div class="row"><label>JSON 파일 <input type="file" id="import-file" accept=".json,application/json"></label><button class="primary" data-action="import">검증하고 등록</button></div><p class="note" style="margin-top:12px">기본 세트의 ID와 중복되는 항목은 덮어쓰지 않습니다. 10문항이 아닌 세트·잘못된 정답·없는 대본 참조는 등록하지 않습니다.</p></section><section class="card"><h3>MP3 파일 연결</h3><p class="note">파일은 이 브라우저의 기기 저장소에 저장됩니다. 등록 뒤 페이지를 다시 열어도 연결됩니다. 파일 자체는 학습 데이터 JSON 백업에 포함되지 않습니다.</p><div class="form-grid"><label>연결할 세트<select id="audio-track">${bank.filter(t=>!t.archived).map(t=>`<option value="${t.id}">Part ${t.part} · ${esc(t.title)}</option>`).join('')}</select></label><label>음원 파일 (100MB 이하)<input id="audio-file" type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg"></label></div><button data-action="attach" style="margin-top:15px">선택한 음원 저장·연결</button></section><section class="card"><h3>등록한 교재</h3>${S.custom.length?S.custom.map(t=>`<div class="list-item"><strong>${esc(t.title)}</strong><p class="note">Part ${t.part} · 10문항</p></div>`).join(''):'<p class="note">아직 별도로 등록한 교재가 없습니다.</p>'}<h3 style="margin-top:20px">기본 제작 자료</h3><p class="note">날짜별 새 자료 + 기본 50문항 · 영문 대본·문단별 전체 번역·정답 근거. 오늘의 문제는 서버에 날짜별로 공급됩니다. 기존 자료는 추가 연습과 오답 복습용으로 남습니다. 합성 음성이며 자연스러운 억양·여러 사람의 대화 환경을 완전히 재현하지는 못합니다. 실제 시험과의 난도 동등성이나 점수 향상을 보장하지 않습니다.</p></section>`;}

const boostableAudio = $('#audio');
const externalAudio = $('#external-audio');
const defaultGain = 10 ** (6 / 20);
const peakCeiling = 10 ** (-2.5 / 20);
let audio = boostableAudio;
let audioContext;
let limiterSetup;
let playbackLimiter;
let boostConnected = false;
let prepToken=0,preparing=false,prepared=false;

function resumeAudioContext() {
  if (audio !== boostableAudio || !window.AudioContext || !window.AudioWorkletNode) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
    if (!limiterSetup && audioContext.audioWorklet) {
      limiterSetup = audioContext.audioWorklet.addModule('playback-limiter.js').then(() => {
        const limiter = new AudioWorkletNode(audioContext, 'playback-limiter', {
          processorOptions: {gain: defaultGain, ceiling: peakCeiling},
        });
        limiter.connect(audioContext.destination);
        playbackLimiter = limiter;
      }).catch(() => { limiterSetup = undefined; });
    }
  } catch {
    // Native playback remains available when audio processing is unavailable.
  }
}

function connectPlaybackBoost() {
  if (audio !== boostableAudio || boostConnected || !playbackLimiter || audioContext.state !== 'running') return;
  try {
    audioContext.createMediaElementSource(boostableAudio).connect(playbackLimiter);
    boostConnected = true;
  } catch {
    // Native playback remains available if the browser cannot route the media element.
  }
}

function stopAudio(){prepToken++;preparing=false;audio.pause();clearTimeout(loopTimer);loopTimer=null;loop=null;$('#loopstatus').textContent='';}
function playerControls(){const lock=restricted();for(const id of ['seek','rate','repeat','loopa','loopb','loopcount','loopgap'])$('#'+id).disabled=lock;for(const a of ['seekback','seekforward','seta','setb','clearloop','applyloop','download'])$(`[data-action="${a}"]`).disabled=lock;if(lock){audio.playbackRate=1;$('#rate').value='1';$('#repeat').value='none';loop=null;}$('#audiostatus').textContent=lock?'실전 연습 · 1배속 · 반복/탐색은 채점 후':'MP3 · 반복·배속·다운로드 가능';}
async function db(){return new Promise((ok,no)=>{const r=indexedDB.open('ielts-night-pro-audio',1);r.onupgradeneeded=()=>r.result.createObjectStore('audio');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(Error('음원 저장소에 접근할 수 없습니다.'));});}
async function audioBlob(id,blob){const d=await db();return new Promise((ok,no)=>{const tx=d.transaction('audio',blob?'readwrite':'readonly'),st=tx.objectStore('audio'),r=blob?st.put(blob,id):st.get(id);let result;r.onsuccess=()=>result=r.result;tx.oncomplete=()=>{d.close();ok(result);};tx.onerror=()=>{d.close();no(Error('음원 저장 공간이 부족하거나 저장에 실패했습니다.'));};});}
async function selectTrack(t,play=false,range=null){if(!t)return;stopAudio();$('#loopa').value='';$('#loopb').value='';$('#seek').value=0;activeTrack=t;prepared=false;pendingSeek=range;$('#tracktitle').textContent=t.title;$('#trackpart').textContent='PART '+t.part+' · '+(t.source==='original'?'SYNTHESISED AUDIO':'MY AUDIO');if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}let source=(range?null:sessionWindow(t))?.audio||t.audio;try{if(t.localAudio){const b=await audioBlob(t.id);if(!b)throw Error('이 기기의 음원 파일이 없습니다. 내 교재에서 다시 연결하세요.');objectUrl=URL.createObjectURL(b);source=objectUrl;}if(!source)throw Error('등록된 MP3가 없습니다. 내 교재에서 음원을 연결하세요.');const nextAudio = new URL(source, location.href).origin === location.origin ? boostableAudio : externalAudio;
  if (audio !== nextAudio) {
    audio.removeAttribute('src');
    audio.load();
    audio = nextAudio;
    $('#play').textContent = '▶';
    $('#play').setAttribute('aria-label', '재생');
  }
  audio.src=source;audio.load();audio.playbackRate=+$('#rate').value;playerControls();
  if (range) {
    const count = range.count;
    loop = {a: range.start, b: range.end, count, gap: 2};
    loopRemaining = count;
    $('#loopa').value = range.start;
    $('#loopb').value = range.end;
    $('#loopcount').value = String(count);
    $('#loopgap').value = String(loop.gap);
    $('#loopstatus').textContent = '근거 문단 · ' + count + '회 반복';
  }
  if(play)await startPlayback();}catch(e){notify(e.message+' 원본 음원 또는 로컬 파일 연결을 확인하세요.');}}
async function startPlayback(){if(!activeTrack){const track=selectedTracks()[trackIndex];if(!track)return;await selectTrack(track);}if(restricted()&&current().played[activeTrack.id]==='ended'){notify('이 음원은 이미 한 번 들었습니다. 제출 후 복습하거나 학습 모드로 바꿔주세요.');return;}try{if(!prepared){const token=++prepToken;preparing=true;$('#play').textContent='■';for(let n=2;n>0;n--){$('#audiostatus').textContent='Part '+activeTrack.part+' · '+n+'초 후 시작';await new Promise(resolve=>setTimeout(resolve,1000));if(token!==prepToken)return;}preparing=false;prepared=true;playerControls();}await audio.play();}catch(e){notify('자동 재생이 허용되지 않았습니다. 아래 재생 버튼을 한 번 눌러주세요.');}}
let lastSaved=0;
function onActiveAudio(type, handler) {
  for (const player of [boostableAudio, externalAudio]) {
    player.addEventListener(type, () => { if (player === audio) handler(); });
  }
}
onActiveAudio('play',()=>{$('#play').textContent='Ⅱ';$('#play').setAttribute('aria-label','일시정지');if(restricted()){current().played[activeTrack.id]='started';save();}else if(current()&&!done()&&current().trackIds.includes(activeTrack.id)){current().assisted=true;save();}});
onActiveAudio('pause',()=>{$('#play').textContent='▶';$('#play').setAttribute('aria-label','재생');});
onActiveAudio('loadedmetadata',()=>{$('#seek').max=audio.duration||1;if(pendingSeek){audio.currentTime=pendingSeek.start;pendingSeek=null;}else if(tab==='today'&&current()?.positions?.[activeTrack.id]&&!done()&&restricted())audio.currentTime=Math.min(current().positions[activeTrack.id],audio.duration);$('#seek').value=audio.currentTime;$('#clock').textContent=format(audio.currentTime)+' / '+format(audio.duration);});
function finishLoopPass() {
  if (!loop) return false;
  if (loopTimer !== null) return true;

  audio.pause();
  if (loop.count && --loopRemaining === 0) {
    $('#loopstatus').textContent = loop.count + '회 재생 완료';
    loop = null;
    return true;
  }

  const {a, gap} = loop;
  $('#loopstatus').textContent = loop.count ? loopRemaining + '회 남음' : '계속 반복';
  loopTimer = setTimeout(() => {
    loopTimer = null;
    audio.currentTime = a;
    audio.play().catch(() => notify('반복 재생 버튼을 다시 눌러주세요.'));
  }, gap * 1000);
  return true;
}

onActiveAudio('timeupdate', () => {
  $('#clock').textContent = format(audio.currentTime) + ' / ' + format(audio.duration);
  $('#seek').value = audio.currentTime;
  if (loop && !audio.ended && loop.b < audio.duration - 0.07 && audio.currentTime >= loop.b - 0.07) {
    finishLoopPass();
  }
  if (tab === 'today' && current() && Date.now() - lastSaved > 3000 && activeTrack) {
    current().positions ??= {};
    current().positions[activeTrack.id] = audio.currentTime;
    save();
    lastSaved = Date.now();
  }
});
onActiveAudio('ended',async()=>{if(finishLoopPass())return;if(tab!=='today'){if($('#repeat').value==='track'){audio.currentTime=0;await startPlayback();}return;}if(restricted()){current().played[activeTrack.id]='ended';save();}const ts=selectedTracks(),idx=ts.findIndex(t=>t.id===activeTrack.id);if(!restricted()&&$('#repeat').value==='track'){audio.currentTime=0;await startPlayback();return;}if($('#continuous').checked&&idx>=0&&idx<ts.length-1){trackIndex=idx+1;render();await selectTrack(ts[trackIndex],true);return;}if(!restricted()&&$('#repeat').value==='list'&&$('#continuous').checked){trackIndex=0;render();await selectTrack(ts[0],true);}});
onActiveAudio('error',()=>notify('MP3를 불러오지 못했습니다. 네트워크를 확인한 뒤 음원 선택 버튼으로 다시 시도하거나 내 교재에서 파일을 연결하세요.'));
$('#play').onclick=()=>{if(preparing){stopAudio();$('#play').textContent='▶';playerControls();}else if(audio.paused){
  if(loopTimer!==null){clearTimeout(loopTimer);loopTimer=null;audio.currentTime=loop.a;}
  startPlayback();
}else audio.pause();};$('#seek').oninput=e=>{if(!restricted())audio.currentTime=+e.target.value;};$('#rate').onchange=e=>{audio.playbackRate=restricted()?1:+e.target.value;};
async function downloadTrack(t){if(!t)return;try{let b=t.localAudio?await audioBlob(t.id):await fetch(sessionWindow(t)?.audio||t.audio).then(r=>{if(!r.ok)throw Error();return r.blob();});if(!b||b.size<1000)throw Error();download(t.id+(sessionWindow(t)?'-5questions':'')+'.mp3',b);notify('MP3 다운로드를 시작했습니다.');}catch{notify('직접 다운로드가 차단됐습니다. 원본 음원을 새 탭으로 열어 저장하거나 로컬 파일을 연결하세요.');if(t.audio&&/^https?:/.test(t.audio))window.open(t.audio,'_blank','noopener');}}
function download(name,data){const blob=data instanceof Blob?data:new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
function template(){return [{id:'cambridge21-t1-p1',title:'Cambridge 21 Test 1 Part 1',part:1,context:'보유 교재의 대본·문제를 입력하세요',source:'custom',audio:'',segments:[{text:'사용자 보유 영문 대본',ko:'전체 한국어 해석'}],questions:Array.from({length:10},(_,i)=>({id:'cambridge21-t1-p1-q'+(i+1),segment:0,type:'completion',limit:1,prompt:'보유 교재 '+(i+1)+'번 문제',answer:'사용자정답',evidence:'',why:'',pair:[],tag:'미분류'}))}];}
function submitDaily(){const ss=current();if(ss.submitted)return;if(!answered()){notify('한 문항 이상 답을 입력해 주세요.');return;}const rows=ss.ids.map(id=>{const {q,t}=findQ(id);return {qid:id,part:t.part,input:ss.answers[id]||'',ok:C.score(q,ss.answers[id])};});ss.submitted=true;ss.results=rows;ss.score=rows.filter(r=>r.ok).length;const type=C.firstSubmissionType(S.history,ss,rows),date=C.day();
  const entry={id:uid(),sessionId:ss.id,date,at:new Date().toISOString(),type,results:rows};
  if(type==='initial'&&ss.daily&&ss.date<date&&C.isStudyDay(ss.date))entry.studyDate=ss.date;
  S.history.push(entry);for(const r of rows)if(!r.ok&&!S.mistakes[r.qid])S.mistakes[r.qid]={qid:r.qid,firstAnswer:r.input,reason:'미분류',note:'',createdAt:S.history[S.history.length-1].at,stage:0,resolved:false,due:null};stopAudio();save();render();notify('채점 완료. 각 문항 아래에서 근거·맥락·패러프레이징을 확인하세요.');}
document.addEventListener('input',e=>{const el=e.target;if(el.dataset.answer){current().answers[el.dataset.answer]=el.value;save();$('#answercount').textContent=answered()+' / '+current().ids.length+'문항 입력';$('#progress-number').textContent=answered()+' / '+current().ids.length;$('#progress-fill').style.width=answered()/current().ids.length*100+'%';const b=$('[data-action="submit"]');if(b)b.disabled=!answered();}if(el.dataset.note){S.mistakes[el.dataset.note].note=el.value;save();}});
document.addEventListener('change',async e=>{const el=e.target;if(el.dataset.reason){S.mistakes[el.dataset.reason].reason=el.value;save();}if(el.id==='mode'){stopAudio();current().mode=el.value;current().assisted=true;save();render();notify('풀이 방식이 변경됐습니다. 첫 답안 제출은 최초 실전 기록으로 집계합니다.');}if(el.id==='recordweek'){window.recordWeek=el.value;render();}if(el.id==='mistakefilter'){window.mistakeFilter=el.value;render();}if(el.id==='mistakepart'){window.mistakePart=el.value;render();}if(el.id==='mistaketag'){window.mistakeTag=el.value;render();}if(el.id==='import-file'&&el.files[0])$('#import-json').value=await el.files[0].text();if(el.id==='restore'&&el.files[0]){try{let n=JSON.parse(await el.files[0].text());validateBackup(n);if(!(await (window.askConfirm||confirm)('현재 개선판 학습 기록을 이 백업으로 교체할까요? 먼저 현재 기록을 백업해 주세요.')))return;S=C.migrateProgress(n);bank=[...BANK,...S.custom];applyAudioOverrides();activeId=today;ensureSession();save();stopAudio();render();notify('백업 복원을 완료했습니다. 로컬 음원은 파일을 다시 연결하세요.');}catch(e){notify('복원하지 않았습니다: '+e.message);}}});
async function openSession(id){
  stopAudio();
  notify('');
  activeId=id;
  trackIndex=0;
  tab='today';
  render();
  window.scrollTo(0,0);
  await selectTrack(selectedTracks()[0]);
}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.tab){stopAudio();tab=b.dataset.tab;if(tab==='today'){activeId=today;trackIndex=0;}render();if(tab==='today')await selectTrack(selectedTracks()[0]);window.scrollTo(0,0);return;}if(b.dataset.makeup){
  const set=pendingWeekdaySets().find(set=>set.date===b.dataset.makeup);
  if(!set)return;
  C.syncDailySession(S,set);
  save();
  await openSession(set.date);
  return;
}if(b.dataset.review){
  const set=window.DAILY_SETS?.get(b.dataset.review);
  const session=set&&set.date<today&&completedSetSession(set);
  if(session)await openSession(session.id);
  return;
}if(b.dataset.resume){await openSession(b.dataset.resume);return;}if(b.dataset.track!==undefined){stopAudio();trackIndex=+b.dataset.track;render();await selectTrack(selectedTracks()[trackIndex]);return;}if(b.dataset.evidence){let [id,i]=b.dataset.evidence.split('|'),t=bank.find(t=>t.id===id);if(tab==='today'&&!done()){notify('대본과 근거는 제출 후 열립니다.');return;}const context=b.parentElement.previousElementSibling;
  if(context?.matches('details'))context.open=true;
  const sg=t.segments[+i],valid=!t.localAudio&&Number.isFinite(sg.start)&&Number.isFinite(sg.end);await selectTrack(t,true,valid?{start:sg.start,end:sg.end,count:Number(b.dataset.evidenceRepeat||3)}:null);if(!valid)notify('이 음원은 문단 시간 정렬이 확인되지 않았습니다. 직접 A/B 구간을 지정해 주세요.');return;}if(b.dataset.retestcheck){const id=b.dataset.retestcheck,{q,t}=findQ(id),m=S.mistakes[id];if(m.resolved)return;const inp=$(`[data-retest="${id}"]`),v=inp.value.trim();if(!v)return notify('재시험 답을 먼저 입력하세요.');const ok=C.score(q,v);S.mistakes[id]=C.review(m,ok,C.day());S.history.push({id:uid(),date:C.day(),at:new Date().toISOString(),type:'review',results:[{qid:id,part:t.part,input:v,ok}]});save();window.mistakeFilter='resolved';render();notify((ok?'정답입니다.':'오답입니다. 정답과 근거를 확인하세요.')+' 오답 정리완료로 저장했습니다.');return;}if(b.dataset.library){const t=bank.find(t=>t.id===b.dataset.library);activeId='practice-'+uid();S.sessions[activeId]={id:activeId,date:C.day(),parts:[t.part],trackIds:[t.id],ids:t.questions.slice(0,5).map(q=>q.id),answers:{},mode:'learn',assisted:true,submitted:false,practice:true,played:{}};tab='today';trackIndex=0;save();render();await selectTrack(t);window.scrollTo(0,0);return;}if(b.dataset.trackdownload){await downloadTrack(bank.find(t=>t.id===b.dataset.trackdownload));return;}
let a=b.dataset.action;if(a==='reload'){window.location.reload();return;}if(a==='regular'){await openSession(today);}if(a==='submit')submitDaily();if(a==='golesson')$('#lesson').scrollIntoView({behavior:'smooth'});if(a==='otherpair'){const future=C.nextStudyDay(C.day()),ss=C.makeSession(bank,C.DAILY_ANCHOR,future,true);ss.id='practice-'+uid();ss.date=C.day();ss.practice=true;ss.mode='learn';ss.assisted=true;activeId=ss.id;S.sessions[activeId]=ss;stopAudio();trackIndex=0;save();render();await selectTrack(selectedTracks()[0]);notify('다음 Part 5문항 추가 연습입니다. 오늘의 최초 실전과 별도로 기록합니다.');}if(a==='playboth'){trackIndex=0;$('#continuous').checked=true;await selectTrack(selectedTracks()[0],true);}if(a==='seekback'&&!restricted())audio.currentTime=Math.max(0,audio.currentTime-5);if(a==='seekforward'&&!restricted())audio.currentTime=Math.min(audio.duration,audio.currentTime+5);if(a==='seta')$('#loopa').value=audio.currentTime.toFixed(1);if(a==='setb')$('#loopb').value=audio.currentTime.toFixed(1);if(a==='clearloop'){loop=null;clearTimeout(loopTimer);loopTimer=null;$('#loopstatus').textContent='구간 해제됨';}if(a==='applyloop'&&!restricted()){const x=Number($('#loopa').value),y=Number($('#loopb').value);if($('#loopa').value===''||$('#loopb').value===''||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<=x||y>audio.duration)throw Error('0 ≤ A < B ≤ 음원 길이가 되도록 입력하세요.');loop={a:x,b:y,count:+$('#loopcount').value,gap:+$('#loopgap').value};loopRemaining=loop.count;clearTimeout(loopTimer);loopTimer=null;audio.currentTime=x;$('#loopstatus').textContent='구간 반복 중';await startPlayback();}if(a==='download')await downloadTrack(activeTrack);if(a==='backup')download('IELTS-Night-Pro-backup.json',S);if(a==='template')download('IELTS-lesson-template.json',template());if(a==='exportbank')download('IELTS-practice-bank.json',BANK);if(a==='import'){const imported=C.validateBank(JSON.parse($('#import-json').value));if(imported.some(t=>bank.some(x=>x.id===t.id)||t.questions.some(q=>bank.some(x=>x.questions.some(y=>y.id===q.id)))))throw Error('기존 세트 또는 문항 ID와 중복됩니다. 다른 ID로 등록하세요.');S.custom.push(...imported);bank=[...BANK,...S.custom];applyAudioOverrides();save();render();notify(imported.length+'개 세트를 검증하고 등록했습니다.');}if(a==='attach'){const file=$('#audio-file').files[0],id=$('#audio-track').value;if(!file)throw Error('음원 파일을 먼저 선택하세요.');if(file.size>100*1024*1024)throw Error('음원 파일은 100MB 이하여야 합니다.');if(!file.type.startsWith('audio/')&&!/\.(mp3|wav|m4a|ogg)$/i.test(file.name))throw Error('오디오 파일을 선택하세요.');await audioBlob(id,file);const t=bank.find(t=>t.id===id);S.audioOverrides??={};S.audioOverrides[id]=file.name;t.localAudio=true;save();notify('기기에 음원을 저장했습니다: '+file.name);}}
catch(e){notify(e.message||'작업 중 오류가 발생했습니다.');}});
document.addEventListener('submit',e=>{if(e.target.id==='mock-form'){e.preventDefault();const f=new FormData(e.target),v=Number(f.get('score'));if(!Number.isInteger(v)||v<0||v>40)return notify('0~40 사이 정수 점수를 입력하세요.');S.mocks.unshift({date:C.day(),label:String(f.get('label')).slice(0,100),score:v});save();render();}});
function validateBackup(n){if(!n||n.version!==1||!/^\d{4}-\d{2}-\d{2}$/.test(n.anchor)||!Array.isArray(n.custom)||!Array.isArray(n.history)||!Array.isArray(n.mocks)||!n.sessions||!n.mistakes)throw Error('이 개선판에서 내보낸 백업 JSON이 아닙니다.');if(n.custom.length)C.validateBank(n.custom);const all=[...BANK,...n.custom],ids=new Set(all.flatMap(t=>t.questions.map(q=>q.id)));for(const s of Object.values(n.sessions))if(!Array.isArray(s.ids)||![5,10].includes(s.ids.length)||s.ids.some(id=>!ids.has(id))||new Set(s.ids).size!==s.ids.length||!s.answers||!Array.isArray(s.trackIds)||s.trackIds.some(id=>!all.some(t=>t.id===id)))throw Error('백업의 세션 참조가 잘못되었습니다.');for(const h of n.history)if(!Array.isArray(h.results)||!['initial','practice','review'].includes(h.type)||h.results.some(r=>!ids.has(r.qid)||typeof r.ok!=='boolean'||typeof r.input!=='string'))throw Error('백업의 기록 형식이 잘못되었습니다.');for(const m of Object.values(n.mistakes))if(!ids.has(m.qid)||!Number.isInteger(m.stage)||m.stage<0||m.stage>3||typeof m.resolved!=='boolean')throw Error('백업의 오답 형식이 잘못되었습니다.');for(const m of n.mocks)if(!Number.isInteger(m.score)||m.score<0||m.score>40||typeof m.label!=='string')throw Error('40문항 점수가 잘못되었습니다.');}
function applyAudioOverrides(){for(const t of bank)t.localAudio=!!S.audioOverrides?.[t.id];}
for(const ss of Object.values(S.sessions)){if(!ss.submitted&&!ss.clipVersion){if(!ss.daily){ss.positions={};ss.played={};}ss.clipVersion=2;}}
applyAudioOverrides();ensureSession();save();render();if(window.DAILY_ERROR)notify(window.DAILY_ERROR);selectTrack(selectedTracks()[0]);
setInterval(()=>{if(C.day()!==selectionDate&&!notified){notified=true;notify(C.isStudyDay(C.day())?'한국 날짜가 바뀌었습니다. 현재 풀이를 마친 뒤 다시 열면 오늘의 5문항을 확인할 수 있습니다.':'한국 날짜가 바뀌었습니다. 현재 풀이를 마친 뒤 다시 열어 주세요.');}},30000);
