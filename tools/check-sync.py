#!/usr/bin/env python3
"""두 앱이 같은지 점검. 사용: python3 tools/check-sync.py 아티팩트목록.json
목록은 아티팩트 도구 list_files 결과(파일마다 path, sha256)를 그대로 저장한 것. 다르면 종료 코드 1."""
import sys,json,hashlib,subprocess,importlib.util,pathlib
here=pathlib.Path(__file__).resolve().parent;root=here.parent
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('m',here/'make-artifact.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
# 저장소에만 있어도 되는 것
REPO_ONLY=('tools/','README.md','CLAUDE.md','CHANGELOG.md','.nojekyll','.gitignore','sw.js')
def rows(x):
    if isinstance(x,dict):
        if isinstance(x.get('path'),str) and x.get('sha256'):yield x['path'],x['sha256']
        for v in x.values():yield from rows(v)
    elif isinstance(x,list):
        for v in x:yield from rows(v)
    elif isinstance(x,str) and x.lstrip()[:1] in '{[' and 'sha256' in x:  # 도구 결과가 글자로 한 번 더 싸인 경우
        try:yield from rows(json.loads(x))
        except ValueError:pass
art=dict(rows(json.loads(pathlib.Path(sys.argv[1]).read_text('utf8'))))
if not art:raise SystemExit('목록에서 path·sha256을 찾지 못했습니다')
made=m.build();sha=lambda b:hashlib.sha256(b).hexdigest();now=m.app_js()
files=subprocess.run(['git','-C',str(root),'-c','core.quotepath=off','ls-files'],capture_output=True,text=True,check=True).stdout.split('\n')
old=lambda f:f.startswith('app-') and f.endswith('.js') and f!=now  # 지금 화면이 부르지 않는 옛 앱 파일
repo={f:sha(made[f] if f in made else (root/f).read_bytes()) for f in files if f and not f.startswith(REPO_ONLY) and not old(f)}
repo.update({'standards/'+p.name:sha(p.read_bytes()) for p in (here/'standards').iterdir() if p.is_file()})  # 출제 기준은 양쪽이 같아야 한다
used=''.join(p.read_text('utf8') for p in [*root.glob('bucket/**/*.json'),*root.glob('bank*.js*'),*root.glob('*.js')])
bad=[('아티팩트에 없음',f) for f in repo if f not in art]+[('내용이 다름',f) for f in repo if f in art and art[f]!=repo[f]];spare=[]
for f in art:
    if f in repo or old(f) or f.startswith('phone/'):continue
    (spare if f.startswith('audio/') and f not in used else bad).append(('저장소에 없음',f))
for k,f in sorted(bad):print(f'{k}: {f}')
print(f'비교 {len(repo)}개, 다른 것 {len(bad)}개, 아티팩트에만 남은 안 쓰는 옛 음원 {len(spare)}개(문제 아님), 아티팩트 파일 {len(art)}/512개');sys.exit(bool(bad))
