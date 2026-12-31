/* 새 수업 JSON 검사: 출제 기준 v2 + 저장 규칙. 사용: node tools/validate-lesson.mjs 수업.json [--final]
   --final 은 음원까지 만든 뒤(길이·구간·fingerprint·publishedAt 포함) 마지막 검사. */
import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {createRequire} from 'node:module';
const here=new URL('./',import.meta.url),root=new URL('../',here),read=u=>readFile(u,'utf8');
const policy=JSON.parse(await read(new URL('standards/difficulty-policy-v2.json',here)));
const {validateDifficulty}=await import('data:text/javascript;base64,'+Buffer.from('const DIFFICULTY_POLICY='+JSON.stringify(policy)+';\n'+await read(new URL('standards/worker-difficulty-v2.js',here))+'\nexport {validateDifficulty};').toString('base64'));
const schedule=createRequire(import.meta.url)(new URL('schedule.js',root).pathname),die=m=>{console.error('실패: '+m);process.exit(1);};
const file=process.argv[2],final=process.argv.includes('--final'),d=JSON.parse(await readFile(file,'utf8')),t=d.tracks?.[0];
const print=t=>createHash('sha256').update(t.segments.map(s=>s.text.toLowerCase().replace(/\s+/g,' ').trim()).join(' ')).digest('hex');
if(d.tracks?.length!==1)die('수업은 track 1개여야 합니다');
if(!schedule.isStudyDay(d.date))die(d.date+'는 학습일이 아닙니다');
if(d.date>schedule.holidayCalendarThrough)die('공휴일 달력 범위를 넘었습니다');
if(schedule.partForDate(d.date)!==t.part)die(`${d.date}은 Part ${schedule.partForDate(d.date)}입니다`);
const id=`d${d.date.replace(/-/g,'')}-p${t.part}`;if(t.id!==id)die('track id는 '+id);
if(t.questions?.length!==5||t.questions.some((q,i)=>q.id!==`${id}-q${i+1}`))die('문항 5개와 q1~q5 ID를 확인하세요');
if(!t.title||!t.qualityReview)die('title·qualityReview가 필요합니다');
for(const s of t.segments)if(!s.text||s.translationMode!=='full'||String(s.ko||'').trim().length<30)die('구간마다 전체 한국어 번역이 필요합니다');
for(const q of t.questions){if(!['completion','choice','matching','multi'].includes(q.type))die(q.id+' type');if(!q.answer||!q.prompt||!q.why||!q.pair?.length)die(q.id+' 필수 항목 누락');if(!t.segments[q.segment]?.text.toLowerCase().includes(String(q.evidence||'\0').toLowerCase()))die(q.id+' evidence가 대본에 없습니다');}
const people=new Set(t.segments.flatMap(s=>[...s.text.matchAll(/^([A-Z]):/gm)].map(m=>m[1])));if(!people.size)people.add('A');
for(const p of people)if(!['F','M'].includes(t.speakers?.[p]?.gender))die(`speakers.${p}.gender가 필요합니다`);
try{console.log(id,validateDifficulty(t));}catch(e){die(e.message);}
const fp=print(t);
for(const dir of ['daily','daily-v2','weekdays-v1'])for(const f of await readdir(new URL('bucket/'+dir+'/',root))){const o=JSON.parse(await read(new URL(`bucket/${dir}/${f}`,root)));if(o.date!==d.date&&o.tracks.some(x=>print(x)===fp))die('기존 수업과 대본이 같습니다: '+f);}
if(final){
  if(d.fingerprint!==fp)die('fingerprint가 다릅니다. 올바른 값: '+fp);if(!d.publishedAt)die('publishedAt이 필요합니다');
  if(t.audio!==`audio/${id}.mp3`||!(t.duration>=80&&t.duration<=210))die('음원 이름 또는 길이(80~210초)');
  let at=0;for(const s of t.segments){if(Math.abs(s.start-at)>.1||s.end<=s.start)die('구간 시간이 이어지지 않습니다');at=s.end;}if(Math.abs(at-t.duration)>.1)die('구간 끝과 전체 길이가 다릅니다');
  const l=t.audioGeneration?.lufs;if(!(l>=-14.5&&l<=-13.5))die('음원 크기는 -14.5~-13.5 LUFS여야 합니다: '+l);
}
console.log('통과',final?'(최종)':'(원고) fingerprint '+fp);
