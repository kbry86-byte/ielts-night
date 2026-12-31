"""수업 음원을 여러 Kokoro 목소리로 만든다(전부 이 컴퓨터 안에서 합성, 대본은 밖으로 보내지 않음).
사용: python generate-voices.py 수업.json --models <모델 폴더> --out <audio 폴더> [--history <bucket 폴더>] [--suffix -v2] [--tracks id,id] [--download] [--plan]
각 track에 speakers가 있어야 한다. 예) 대화 "speakers":{"A":{"gender":"F"},"B":{"gender":"M"},"C":{"gender":"F"}}, 독백 "speakers":{"A":{"gender":"M"}}
voice를 비우면 가장 오래 쓰지 않은 목소리를 성별에 맞게 고른다. 대본의 이름·호칭과 성별이 어긋나면 멈춘다."""
import argparse,json,pathlib,re,subprocess,sys
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
p=argparse.ArgumentParser();p.add_argument('document',type=pathlib.Path);p.add_argument('--models',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True)
p.add_argument('--history',type=pathlib.Path);p.add_argument('--suffix',default='');p.add_argument('--tracks',default='');p.add_argument('--voices',type=pathlib.Path,default=HERE/'voices/voices.json');p.add_argument('--plan',action='store_true');p.add_argument('--download',action='store_true');p.add_argument('--threads',type=int,default=2);p.add_argument('--save-plan',action='store_true')
a=p.parse_args();VO=json.loads(a.voices.read_text());doc=json.loads(a.document.read_text())
tracks=doc if isinstance(doc,list) else doc['tracks'];only=set(filter(None,a.tracks.split(',')))
if only:tracks=[t for t in tracks if t['id'] in only]
WPM={1:155,2:160,3:163,4:158};SR=24000;TURN=.32;LUFS=-14.0  # 소리 크기는 음원에 직접 담는다(앱은 키우지 않음)
FEM='Laura Nina Elena Ruth Kim Anna Emma Sarah Kate Helen Lucy Maria Sophie Alice Rachel Claire Jane Amy Olivia Hannah Priya Maya Julia Susan Karen Linda Grace Chloe Zoe Megan Fiona Rosa Leila Aisha Isla Freya'.split()
MAL='Ben Tom James David John Peter Mark Paul Daniel Michael Simon Andrew Robert Oliver Harry Jack George Luke Martin Omar Raj Liam Callum Hugh Marcus Adam Ryan Kevin Alan Neil Oscar'.split()
def turns(text):
    r=[]
    for l in text.splitlines():
        if not l.strip():continue
        m=re.match(r'^([A-Z]):\s*(.*)',l);r.append((m[1],m[2]) if m else ('A',l))
    return r
def cue(t):
    g={}
    allt=[x for s in t['segments'] for x in turns(s['text'])]
    for who,l in allt:
        for m in re.finditer(r"(?:I'm|I am|[Nn]ame(?:'s| is)|This is) ([A-Z][a-z]+)\b|\b([A-Z][a-z]+) speaking",l):
            n=m[1] or m[2]
            if n in FEM:g[who]='F'
            if n in MAL:g[who]='M'
        if re.search(r'\bmy husband\b',l):g[who]='F'
        if re.search(r'\bmy wife\b',l):g[who]='M'
    if len({w for w,_ in allt})==2:
        for w,l in allt:                      # 상대를 이름으로 부르는 경우(2인 대화만)
            m=re.search(r", ([A-Z][a-z]+)[?.!]",l);o={'A':'B','B':'A'}.get(w)
            if m and o:
                if m[1] in FEM:g.setdefault(o,'F')
                if m[1] in MAL:g.setdefault(o,'M')
    return g
last={};seq=0
if a.history:
    for f in sorted(a.history.glob('*/*.json')):
        if f.stem=='index' or f.resolve()==a.document.resolve():continue
        try:d=json.loads(f.read_text())
        except Exception:continue
        for t in d.get('tracks',[]) if isinstance(d,dict) else []:
            for s in (t.get('speakers') or {}).values():
                if s.get('voice'):last[s['voice']]=max(last.get(s['voice'],''),d.get('date',''))
def cast(t):
    who=sorted({w for s in t['segments'] for w,_ in turns(s['text'])});sp=t.get('speakers') or {}
    for w in who:
        if sp.get(w,{}).get('gender') not in('F','M'):sys.exit(f"{t['id']}: speakers.{w}.gender(F/M)가 필요합니다")
    for w,g in cue(t).items():
        if sp[w]['gender']!=g:sys.exit(f"{t['id']}: {w}는 대본상 {g}인데 {sp[w]['gender']}로 지정됨")
    used=[sp[w]['voice'] for w in who if sp[w].get('voice')]
    for w in who:
        if not sp[w].get('voice'):
            c=[k for k,v in VO.items() if v['gender']==sp[w]['gender'] and k not in used and (len(who)>1 or v.get('solo'))]
            # 같은 성별끼리는 음높이가 충분히 다른 목소리만
            c2=[k for k in c if all(VO[u]['gender']!=VO[k]['gender'] or abs(VO[u]['pitch']-VO[k]['pitch'])>=20 for u in used)] or c
            sp[w]['voice']=min(c2,key=lambda k:(last.get(k,''),list(VO).index(k)));used.append(sp[w]['voice'])
        v=VO[sp[w]['voice']];assert v['gender']==sp[w]['gender'],(t['id'],w)
    assert len(set(used))==len(who),'화자마다 목소리가 달라야 합니다'
    global seq
    seq+=1;d='' if isinstance(doc,list) else doc.get('date','')
    for u in used:last[u]=f'{d}#{seq:04}'
    t['speakers']=sp;return who
HF='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
def need(name,url):                            # 공개 모델 파일만 내려받는다
    f=a.models/name;f.parent.mkdir(exist_ok=True,parents=True)
    if not f.exists():
        if not a.download:sys.exit(f'{f} 없음: --download를 붙이세요')
        subprocess.run(['curl','-sSfL','-o',str(f)+'.part',url],check=True);pathlib.Path(str(f)+'.part').rename(f)
    return f
K=None;ST={}
def engine():
    global K
    if K is None:
        import onnxruntime as rt
        from kokoro_onnx import Kokoro
        m=need('model.onnx',HF+'onnx/model.onnx');c=need('config.json','https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/config.json')
        o=rt.SessionOptions();o.intra_op_num_threads=a.threads
        npz=a.models/f'_voices.npz'
        if not npz.exists():np.savez(npz,none=np.zeros((1,1,256),np.float32))
        K=Kokoro.from_session(rt.InferenceSession(str(m),o,providers=['CPUExecutionProvider']),str(npz),vocab_config=str(c))
    return K
def style(key):
    if key not in ST:
        n=VO[key]['model'];ST[key]=np.fromfile(need(f'v/{n}.bin',HF+f'voices/{n}.bin'),np.float32).reshape(-1,1,256)
    return ST[key]
def pieces(text):                              # 문장 단위로 끊되 너무 짧으면 앞뒤와 묶는다
    out=[]
    for p in re.split(r'(?<=[.!?])\s+',text.strip()):
        if out and (len(out[-1])<45 or len(p)<25) and len(out[-1])+len(p)<230:out[-1]+=' '+p
        else:out.append(p)
    return out
def synth(key,text,sp):                         # 문장별 소리 목록(사이 쉼은 나중에 넣는다)
    text=re.sub(r'\b(twen|thir|for|fif|six|seven|eigh|nine)ty-(?=[a-z])',r'\1ty ',text,flags=re.I)
    out=[]
    for p in pieces(text):
        x,sr=engine().create(p,voice=style(key),speed=sp,lang='en-us' if VO[key]['model'][0]=='a' else 'en-gb');assert sr==SR
        x=np.asarray(x,np.float32);i=np.flatnonzero(np.abs(x)>.004);x=x[max(0,i[0]-480):i[-1]+1400].copy()
        n=240;x[:n]*=np.linspace(0,1,n);x[-n:]*=np.linspace(1,0,n);out.append(x)
    return out
def rms(x):
    f=x[:len(x)//480*480].reshape(-1,480);e=np.sqrt((f*f).mean(1));return np.sqrt((e[e>e.max()*.1]**2).mean())
def ff(x,rate,af,out=48000):
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac','1','-i','-','-af',af,'-ar',str(out),'-f','f32le','-'],input=x.astype('<f4').tobytes(),capture_output=True,check=True);return np.frombuffer(r.stdout,'<f4')
def loud(x,rate=48000):
    e=subprocess.run(['ffmpeg','-nostats','-f','f32le','-ar',str(rate),'-ac','1','-i','-','-af','ebur128=peak=true','-f','null','-'],input=x.astype('<f4').tobytes(),capture_output=True).stderr.decode()
    e=e[e.rindex('Summary'):];return float(re.search(r'I:\s+(\S+) LUFS',e)[1]),float(re.search(r'Peak:\s+(\S+) dBFS',e)[1])
def master(x):
    """울림(저음 뭉침)을 걷고 자음을 살린 뒤, 느린 압축과 4배 정밀 피크 제한으로 찌그러짐 없이 크게 만든다."""
    n=len(x)*2
    y=ff(x,SR,'aresample=48000:resampler=soxr,highpass=f=85:p=2,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=0.9:g=2,acompressor=threshold=-26dB:ratio=2.2:attack=12:release=220:knee=6:makeup=1')
    g=LUFS-loud(y)[0]
    for _ in range(3):
        z=ff(y*10**(g/20),48000,'aresample=192000:resampler=soxr,alimiter=limit=0.82:attack=4:release=90:level=disabled:latency=1,aresample=48000:resampler=soxr')
        l,pk=loud(z)
        if abs(l-LUFS)<.15:break
        g+=LUFS-l
    z=np.pad(z,(0,max(0,n-len(z))))[:n];return z,l,pk
def encode(x,mp3):
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','48000','-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k',str(mp3)],input=x.astype('<f4').tobytes(),check=True)
a.out.mkdir(exist_ok=True,parents=True)
for t in tracks:
    who=cast(t);print(t['id'],{w:(t['speakers'][w]['gender'],t['speakers'][w]['voice']) for w in who},flush=True)
    if a.plan or a.save_plan:continue
    words=sum(len(l.split()) for s in t['segments'] for _,l in turns(s['text']));wpm=WPM[t['part']];sp={w:VO[t['speakers'][w]['voice']]['pace'] for w in who}
    for attempt in range(2):                   # 목소리별 기본 속도로 만들고, 남는 차이는 문장 사이 쉼으로 맞춘다
        clip=[[(w,synth(t['speakers'][w]['voice'],l,sp[w])) for w,l in turns(s['text'])] for s in t['segments']]
        voice=sum(len(x) for c in clip for _,xs in c for x in xs)/SR;gaps=sum(len(xs)-1 for c in clip for _,xs in c);ends=sum(len(c) for c in clip)
        pause=(words/wpm*60-voice-ends*TURN)/max(1,gaps);sent=min(.6,max(.18,pause));turn=TURN if gaps else TURN
        if pause>.6:turn=min(.6,TURN+(pause-.6)*gaps/ends)
        got=words/(voice+gaps*sent+ends*turn)*60
        if attempt or abs(got/wpm-1)<=.05:break
        sp={w:min(1.15,max(.75,v*wpm/got)) for w,v in sp.items()}
    gap=np.zeros(int(sent*SR),np.float32);clip=[[(w,np.concatenate([z for x in xs for z in (x,gap)][:-1])) for w,xs in c] for c in clip]
    gain={w:.1/rms(np.concatenate([x for c in clip for y,x in c if y==w])) for w in who}
    full=[];at=0
    for s,c in zip(t['segments'],clip):
        x=np.concatenate([z for w,y in c for z in (y*gain[w],np.zeros(int(turn*SR),np.float32))])
        s.pop('audio',None);s['start']=round(at,3);at+=len(x)/SR;s['end']=round(at,3);full.append(x)
    y,l,pk=master(np.concatenate(full));stem=t['id'].removesuffix('-legacy')+a.suffix
    encode(y,a.out/f'{stem}.mp3');t['audio']=f'audio/{stem}.mp3';t['duration']=round(at,2)
    for j,win in enumerate(t.get('windows') or []):
        cut=t['segments'][len(full)//2]['start'];z=y[:int(cut*48000)] if j==0 else y[int(cut*48000):];name=f'{stem}-half{j+1}.mp3';encode(z,a.out/name)
        st=0 if j==0 else cut;win.update(audio='audio/'+name,start=st,end=round(st+len(z)/48000,3),duration=round(len(z)/48000,3))
    t['audioGeneration']={'engine':'Kokoro-82M local neural TTS','externalScriptTransfer':False,'voices':[t['speakers'][w]['voice'] for w in who],'speed':{w:round(sp[w],2) for w in who},'lufs':round(l,1),'mastered':True}
    if not t.get('windows'):assert 80<=at<=210,at
    print('COMPLETE',t['id'],t['duration'],'초',round(words/at*60),'wpm',{w:round(sp[w],2) for w in who},'LUFS',l,'peak',pk,flush=True)
    if not a.plan:a.document.write_text(json.dumps(doc,ensure_ascii=False,indent=2))
if a.save_plan:a.document.write_text(json.dumps(doc,ensure_ascii=False,indent=2))
