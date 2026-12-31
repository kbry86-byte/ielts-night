function validateDifficulty(t){
 const policy=DIFFICULTY_POLICY.parts[t.part],r=t.difficultyReview,words=t.segments.map(s=>s.text.replace(/^[ABC]:\s*/gm,'')).join(' ').match(/\b[\w]+(?:['’][\w]+)*(?:-[\w]+)*\b/g)?.length||0;
 if(words<policy.words[0]||words>policy.words[1])throw Error('Difficulty word range: '+policy.words.join('–')+'; got '+words);
 if(!r||r.standard!==DIFFICULTY_POLICY.version||r.reviewed!==true||r.answerOrderChecked!==true||typeof r.partFit!=='string'||r.partFit.trim().length<20||!Array.isArray(r.referenceBooks)||!r.referenceBooks.includes(21)||!Array.isArray(r.items)||r.items.length!==5)throw Error('Missing Cambridge-informed editorial review');
 let paraphrases=0,distractors=0;const seen=new Set(),plain=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 for(const q of t.questions){const item=r.items.find(x=>x.qid===q.id);if(!item||seen.has(item.qid)||typeof item.skill!=='string'||item.skill.trim().length<10)throw Error('Missing question difficulty review');seen.add(item.qid);
 if(typeof item.paraphrase==='string'&&item.paraphrase.trim().length>=15&&q.pair?.length===2&&plain(q.pair[0])!==plain(q.pair[1]))paraphrases++;
 if(typeof item.distractor==='string'&&item.distractor.trim().length>=15&&typeof q.trap==='string'&&q.trap.trim().length>=15&&typeof item.distractorEvidence==='string'&&item.distractorEvidence.trim().length>=8&&t.segments.some(s=>s.text.includes(item.distractorEvidence)))distractors++;
 if(q.type!=='completion'&&(!Array.isArray(q.options)||q.options.length<3||!q.options.some(o=>String(o).startsWith(q.answer+'.'))))throw Error('Invalid answer options');
 }
 if(paraphrases<policy.minParaphrases||distractors<policy.minDistractors)throw Error('Insufficient paraphrase/distractor coverage for Part '+t.part);
 if(t.questions.filter(q=>policy.coreTypes.includes(q.type)).length<policy.minCoreQuestions)throw Error('Question mix does not fit Part '+t.part);
 let last=-1;for(const q of t.questions){const pos=t.segments.slice(0,q.segment).reduce((n,s)=>n+s.text.length+1,0)+t.segments[q.segment].text.toLowerCase().indexOf(q.evidence.toLowerCase());if(pos<last)throw Error('Answers must follow audio order');last=pos;}
 validateExamForm(t,policy);
 return {words,paraphrases,distractors};
}
/* v2: 실제 시험지 구성 검사 */
function validateExamForm(t,policy){
 const same=(a,b)=>JSON.stringify(a.options)===JSON.stringify(b.options),qs=t.questions,groups=[];
 for(const q of qs){const g=groups[groups.length-1];if(g&&g[0].type===q.type&&(q.type==='choice'||q.type==='completion'||same(g[0],q)))g.push(q);else groups.push([q]);}
 if(policy.maxChoice&&qs.filter(q=>q.type==='choice').length>policy.maxChoice)throw Error('Too many three-option questions for Part '+t.part);
 for(const g of groups){
  if(g[0].type==='multi'){
   if(g.length!==2||g[0].prompt!==g[1].prompt||g[0].options.length!==5||g[0].answer===g[1].answer||!/^(In )?[Ww]hich TWO /.test(g[0].prompt))throw Error('Invalid choose-TWO pair');
  }
  if(g[0].type==='matching'){
   if(g.length<2||g[0].options.length<g.length+2||g.some(q=>!q.item||!q.stem||q.stem!==g[0].stem)||new Set(g.map(q=>q.answer)).size!==g.length)throw Error('Invalid matching box');
  }
 }
 if(!policy.sheet)return;
 const lines=t.sheet;if(!Array.isArray(lines))throw Error('Missing notes sheet');
 const slots=lines.filter(l=>/^@\d+$/.test(l)),heads=lines.filter(l=>l.startsWith('# ')),given=lines.filter(l=>!/^(@|# )/.test(l));
 if(slots.join()!=='@1,@2,@3,@4,@5')throw Error('Sheet must contain @1 to @5 in order');
 if(heads.length<policy.sheet.heads||given.length<policy.sheet.given)throw Error('Notes sheet needs more headings or given lines');
 for(const q of qs)for(const a of q.answer.split('/'))for(const l of [...heads,...given])if(new RegExp('\\b'+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(l))throw Error('Sheet gives away the answer: '+a);
}
