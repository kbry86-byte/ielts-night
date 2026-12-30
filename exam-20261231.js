/* 실제 시험지 형식으로 문제를 묶어 보여 준다. '26.12.31. Cambridge 14·17·20·21(16회분) 분석 반영.
   문항 ID·정답·음원은 그대로이고 보이는 방식만 바꾼다. 새 수업은 track.sheet / q.stem / q.item을 JSON에 직접 담는다.
   sheet 줄: '# 소제목', '@n' = n번 문항, 그 밖 = 이미 적혀 있는 노트 줄 */
window.EXAM_SHEETS={
'd20261102-p4':['# Purpose of the study','Volunteers organise donated seeds without costly equipment','Only seeds that can be dried are included','# Preparing the seeds','Appearance is not a reliable guide','@1','Rapid heating is avoided because it may cause damage','@2','# Storage trial','Temperature and packaging stay the same','@3','# Checking the collection','@4','Affected envelopes are kept apart from the others','@5'],
'd20261106-p4':['# The problem','Louder announcements may not be easier to understand','Hard walls send sound back, so words overlap','# Preparing the room','@1','@2','Standing positions are marked','# Speech test','One speaker records all the sentences','@3','@4','# Taking measurements','Directly below a loudspeaker, results look too good','@5'],
'd20261109-p1':['# Customer','First time using the service','@1','# Cleaning needed','@2','@3','# Appointment','@4','# Access and drying','Parking: visitor space available','@5','After cleaning: keep windows open if possible'],
'd20261112-p4':['# Fresh snow','Crystals touch at only a few points','@1','# Setting up the trial','Snow on one plot was pressed down','@2','@3','# Taking readings','@4','On clear nights, soil under the compressed snow cooled most','# After a brief thaw','@5'],
'd20261113-p1':['# Description of bag','Colour: blue; zip: orange','@1','@2','# Where it was found','@3','# Checking ownership','@4','# Collection','Available until 6 p.m.','@5','Show: booking email'],
'd20261118-p4':['# Aim','A very stiff insert may not protect a glass jar','@1','# Drop test','Identical boxes, dropped from the same height','@2','@3','For the main comparison, boxes landed on their base','# Compression test','Inserts placed between two transparent plates','@4','# Further work','@5'],
'd20261119-p1':['# Borrower','Reason: school concert next week','@1','# Loan details','@2','@3','Length of loan: one week','# Payment','Paid on collection','@4','# Return','@5','Code: sent with the booking confirmation'],
'd20261124-p4':['# Finding the problem','Students complained about lunchtime queues','@1','The number of open tills did not change','# Measuring the wait','Timing began at a line on the floor','@2','# Comparing two displays','Both gave an estimate in minutes','@3','Customers completed a short questionnaire','@4','# Recommendation','@5','Checks should be repeated during the term'],
'd20261125-p1':['# Customer','Needs care for two rabbits while moving house','@1','# Stay','@2','Collection date: 20 December','# What to bring','@3','# Payment','Rabbits will share a larger enclosure','@4','Balance: paid on collection','# Before arrival','@5'],
'd20261130-p4':['# Cause of damage','Old sleeves become rough after repeated handling','@1','# Testing device','Covered books slide across a wooden surface','@2','@3','# Measuring wear','@4','Two assessors check each sample independently','# Limits of the test','@5','Next step: a limited trial in the library'],
'd20261201-p1':['# Repair','Item: winter coat, torn inside','@1','Buttons: leave as they are','# Material and price','@2','Colour: to be chosen later','@3','# Collection','@4','Customer will get a text when the coat is ready','Payment: on collection','@5'],
'd20261204-p4':['# Signs of wear','Marks are not always visible grooves','@1','# Recording the floor','The camera stays in a fixed position','@2','Lamps are kept at the same angle','@3','# Using old records','@4','An area with little wear may have been out of reach','# Limits of the evidence','@5'],
'd20261207-p1':['# Workshop','Level: basic maintenance for beginners','@1','Start time: 6.30 p.m.','Place: library annexe','@2','# What to bring','Tools: provided','@3','Identical training bikes are used in the first lesson','# Booking','@4','@5','Place held until the shop closes tomorrow'],
'd20261222-p4':['# Purpose','Ice was collected in winter and kept for six months or more','@1','# Location and shape','@2','Trees gave shade for most of the day','Chamber was dug deep into the earth and shaped like an egg','# Filling the chamber','Ice was cut from a shallow lake on the estate','@3','@4','# Access','@5','A well-built ice house could keep ice for up to two years'],
'd20261223-p1':['# Storage needed','Period: about three weeks','Items: sofa, bed, desk and about 20 boxes','@1','# Access','Site open every day, 7 a.m. to 10 p.m.','@2','# Cost','@3','@4','# Customer details','@5','Move-in date: 14 March'],
'd20261229-p4':['# Background','Used in hot, dry regions for many centuries','@1','# How the tower works','Open at the top on one or more sides','@2','@3','# When there is no wind','The sun heats the walls and warm air rises out of the top','Replacement air often comes from a shaded courtyard','@4','# Weaknesses','@5','# Use today','Architects borrow the idea for schools and offices'],
'd20261230-p1':['# Event','Birthday lunch on Saturday 6 February','@1','@2','# Facilities','Kitchen has an oven and a large fridge','@3','# On the day','@4','Room available from 9 a.m. until 4 p.m.','# Booking','@5','Confirmed when the form and deposit are received'],
'd20270105-p4':['# Finding prey by sound','People once thought barn owls relied on eyesight','@1','Stiff feathers on the face direct sound to the ears','@2','# Quiet flight','Large wings allow slow gliding with little flapping','@3','# Problems for barn owls','Soft feathers are not very waterproof','@4','Old barns have been turned into houses','Nest boxes do not reduce the danger from traffic','@5']
};
window.EXAM_MATCH={
'd20261116-p2':['Which action should visitors take for each of the following purposes?'],
'd20261120-p2':['Which volunteer can help with each of the following?'],
'd20261202-p2':['What special rule applies to each of the following categories of game?'],
'd20261224-p2':['Which feature is mentioned for each of the following areas?'],
'd20261231-p2':['What comment does the speaker make about each of the following parts of the mill?']
};
const Exam=(()=>{
  const WORDS=['','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN'];
  const letters=q=>q.options.map(o=>String(o).split('.')[0]);
  const same=(a,b)=>JSON.stringify(a.options)===JSON.stringify(b.options);
  const list=a=>a.length<4?a.slice(0,-1).join(', ')+' or '+a[a.length-1]:a[0]+'–'+a[a.length-1];
  const range=(a,b)=>a===b?'Question '+a:b===a+1?`Questions ${a} and ${b}`:`Questions ${a}–${b}`;
  const picks=v=>[...new Set(String(v||'').toUpperCase().match(/\b[A-H]\b/g)||[])].sort();
  function limitText(qs){
    const number=qs.some(q=>q.answer.split('/').some(a=>/\d/.test(a))),two=qs.some(q=>q.limit===2);
    return (two?'NO MORE THAN TWO WORDS':number?'ONE WORD':'ONE WORD ONLY')+(number?' AND/OR A NUMBER':'');
  }
  /* 이어진 같은 유형 문항을 시험지처럼 한 묶음으로 */
  function blocks(items){
    const out=[];
    for(const x of items){
      const last=out[out.length-1],p=last?.[last.length-1].q,q=x.q;
      const join=p&&p.type===q.type&&(q.type==='completion'?true:q.type==='matching'?same(p,q):q.type==='multi'?same(p,q)&&p.prompt===q.prompt&&last.length<2:true);
      if(join)last.push(x);else out.push([x]);
    }
    return out;
  }
  const rubric=(b,lines)=>`<div class="rubric"><strong>${range(b[0].n,b[b.length-1].n)}</strong>${lines.map(l=>`<p>${l}</p>`).join('')}</div>`;
  const ok=(x,ss)=>ss.results?.find(r=>r.qid===x.q.id)?.ok;
  function result(x,ss){
    if(!ss.submitted)return '';
    const {q,t}=x,good=ok(x,ss),val=ss.answers[q.id]||'';
    return `<div class="result ${good?'':'wrong'}"><div class="row between"><strong class="${good?'good':'bad'}">${good?'정답':'오답'} · 인정 답안 ${esc(q.answer.split('/').join(' / '))}</strong><span class="badge">원문 ${q.segment+1}문단</span></div><p class="note">내 답: ${esc(val||'(미입력)')}</p>${evidenceHTML(q,t,{repeatCount:good?3:MISTAKE_REPEAT_COUNT})}</div>`;
  }
  const num=x=>`<span class="qn">${x.n}</span>`;
  function gap(x,ss){
    const {q}=x,val=ss.answers[q.id]??'',state=ss.submitted?(ok(x,ss)?' right':' miss'):'';
    return `<span class="gap">${num(x)}<input class="answer${state}" aria-label="${x.n}번 답" data-answer="${esc(q.id)}" value="${esc(val)}" ${ss.submitted?'disabled':''} autocomplete="off" autocapitalize="off" spellcheck="false"></span>`;
  }
  function ask(x,ss){
    const [head,...rest]=x.q.prompt.split(/_{3,}/);
    return `<li class="ask" id="q-${esc(x.q.id)}">${esc(head)} ${gap(x,ss)}${esc(rest.join(' '))}</li>`;
  }
  function completion(b,ss){
    const t=b[0].t,plain=['sentence','short-answer'].includes(b[0].q.format),written=t.sheet||window.EXAM_SHEETS[t.id];
    const auto=b.map(x=>'@'+(t.questions.indexOf(x.q)+1));
    const usable=written&&auto.every(k=>written.includes(k))&&written.filter(l=>/^@\d+$/.test(l)).length===auto.length;
    const lines=(usable?written:auto).map(l=>{
      if(l.startsWith('# '))return `<li class="head">${esc(l.slice(2))}</li>`;
      if(/^@\d+$/.test(l))return ask(b.find(x=>x.q===t.questions[+l.slice(1)-1]),ss);
      return `<li>${esc(l)}</li>`;
    }).join('');
    const what=b[0].q.format==='short-answer'?'Answer the questions below.':b[0].q.format==='sentence'?'Complete the sentences below.':t.part===1?'Complete the form below.':'Complete the notes below.';
    return rubric(b,[what,`Write <b>${limitText(b.map(x=>x.q))}</b> for each answer.`])+
      `<div class="sheet">${plain?'':`<h3>${esc(t.title)}</h3>`}<ul>${lines}</ul></div>`+
      (ss.submitted?b.map(x=>`<article class="question"><p>${num(x)}<span>${esc(x.q.prompt)}</span></p>${result(x,ss)}</article>`).join(''):'<p class="note">철자와 단수·복수까지 맞아야 정답입니다. 숫자는 25처럼 써도 되고 영어로 써도 됩니다.</p>');
  }
  function itemText(q){
    if(q.item)return q.item;
    const p=q.prompt.replace(/[.?]$/,''),i=p.indexOf(': '),known=/^(Which|What|Match)\b/;
    if(i>0)return known.test(p)?p.slice(i+2):p.slice(0,i);
    const j=q.prompt.indexOf('? ');
    if(j>0)return q.prompt.slice(j+2).replace(/\.$/,'');
    return p.replace(/^Which volunteer can (teach you how|help you) (to )?/,'').replace(/^./,c=>c.toUpperCase());
  }
  const radios=(x,ss,short)=>`<div class="options ${short?'map-options letters':''}">${x.q.options.map(o=>{const v=String(o).split('.')[0],val=ss.answers[x.q.id]??'';return `<label class="option"><input type="radio" name="${esc(x.q.id)}" data-answer="${esc(x.q.id)}" value="${esc(v)}" ${val===v?'checked':''} ${ss.submitted?'disabled':''}><span>${esc(short?v:o)}</span></label>`;}).join('')}</div>`;
  const article=(x,ss,text,short)=>`<article class="question" id="q-${esc(x.q.id)}"><p>${num(x)}<span>${esc(text)}</span></p>${radios(x,ss,short)}${result(x,ss)}</article>`;
  function matching(b,ss){
    if(b.length<2)return choice(b,ss);
    const q=b[0].q,L=letters(q),stem=q.stem||window.EXAM_MATCH[b[0].t.id]?.[0]||'Match each of the following with the correct answer.';
    const where=range(b[0].n,b[b.length-1].n);
    return rubric(b,[esc(stem),L.length>b.length?`Choose <b>${WORDS[b.length]}</b> answers from the box and write the correct letter, <b>${list(L)}</b>, next to ${where}.`:`Write the correct letter, <b>${list(L)}</b>, next to ${where}.`])+
      `<div class="matchbox">${q.options.map(o=>`<p>${esc(o)}</p>`).join('')}</div>`+b.map(x=>article(x,ss,itemText(x.q),true)).join('');
  }
  function multi(b,ss){
    const q=b[0].q,L=letters(q),on=picks(ss.answers[q.id]),ids=b.map(x=>x.q.id).join('|');
    return rubric(b,[`Choose <b>TWO</b> letters, <b>${list(L)}</b>.`])+
      `<article class="question" id="q-${esc(q.id)}"><p>${b.map(num).join('')}<span>${esc(q.prompt)}</span></p><div class="options">${q.options.map(o=>{const v=String(o).split('.')[0];return `<label class="option"><input type="checkbox" data-multi="${esc(ids)}" value="${esc(v)}" ${on.includes(v)?'checked':''} ${ss.submitted?'disabled':''}><span>${esc(o)}</span></label>`;}).join('')}</div><p class="note">두 개를 고릅니다. 순서는 상관없고, 하나 맞힐 때마다 1점입니다.</p>${b.map(x=>result(x,ss)).join('')}</article>`;
  }
  const choice=(b,ss)=>rubric(b,[`Choose the correct letter, <b>${list(letters(b[0].q))}</b>.`])+b.map(x=>article(x,ss,x.q.prompt,false)).join('');
  const map=(b,ss)=>rubric(b,[`Label the plan. Write the correct letter, <b>${list(letters(b[0].q))}</b>.`])+b.map(x=>article(x,ss,x.q.prompt,true)).join('');
  const kinds={completion,matching,multi,map};
  const render=(items,ss)=>blocks(items).map(b=>`<div class="exam-block">${(kinds[b[0].q.type]||choice)(b,ss)}</div>`).join('');
  /* TWO 고르기: 두 문항에 같은 선택(예: "B D")을 함께 저장한다 */
  function toggle(el,answers){
    const boxes=[...document.querySelectorAll('input[data-multi]')].filter(b=>b.dataset.multi===el.dataset.multi);
    if(boxes.filter(b=>b.checked).length>2)el.checked=false;
    const value=boxes.filter(b=>b.checked).map(b=>b.value).sort().join(' ');
    for(const id of el.dataset.multi.split('|'))answers[id]=value;
  }
  function filled(q,mates,answers){
    if(q.type!=='multi')return !!String(answers[q.id]??'').trim();
    const pair=mates.filter(m=>m.type==='multi'&&m.prompt===q.prompt&&same(m,q));
    return picks(answers[q.id]).length>pair.indexOf(q);
  }
  const MIX={1:[['빈칸 채우기',98],['매칭',2]],2:[['상자·매칭',38],['3지선다',28],['TWO 고르기',25],['지도',9]],3:[['상자·매칭',46],['3지선다',32],['TWO 고르기',19],['빈칸 채우기',4]],4:[['노트 빈칸',100]]};
  const TIP={
    1:'먼저 나온 정보가 뒤에서 바뀌는 경우가 많습니다. 답을 적은 뒤에도 그 주제가 끝날 때까지 들으세요. 이름은 철자를 하나씩 불러 줍니다.',
    2:'상자 보기는 문제보다 두 개쯤 많습니다. 보기 문장은 녹음과 다른 말로 적혀 있으니 같은 단어보다 같은 뜻을 찾으세요.',
    3:'두 사람이 함께 동의한 내용인지 확인하세요. 한 사람만 꺼냈다가 거절된 의견이 오답 보기로 자주 나옵니다.',
    4:'소제목과 이미 적힌 줄이 지금 어디를 듣고 있는지 알려 줍니다. 정답은 녹음에 나온 단어를 바꾸지 않고 그대로 씁니다.'};
  const guide=p=>`<details class="card"><summary>Part ${p}${p%2?'은':'는'} 실제로 이렇게 나옵니다</summary><p style="margin-top:10px">${TIP[p]}</p><div class="mix">${MIX[p].map(([k,v])=>`<div><span>${k}</span><div class="cover-bar"><i style="width:${v}%"></i></div><span>${v}%</span></div>`).join('')}</div><p class="note">Cambridge 14·17·20·21의 리스닝 16회분, Part마다 160문항을 센 비율입니다. 앱 문제는 이 구성을 참고해 새로 만든 연습문제이며 공식 기출이 아닙니다.</p><a href="https://ielts.idp.com/prepare/article-free-listening-practice-questions/" target="_blank" rel="noopener">IDP 공식 유형 안내 ↗</a><button class="type-practice" data-library="p2-harbour-plan">도면 유형 연습하기</button></details>`;
  return {render,toggle,filled,guide,picks,limitText,blocks,itemText};
})();
