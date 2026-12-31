#!/usr/bin/env python3
"""저장소(휴대폰 판) → Claude 아티팩트 판. 두 판에서 달라야 하는 곳은 이 파일의 RULES가 전부다.
사용: python3 tools/make-artifact.py 출력폴더
출력폴더에 바뀐 파일(앱 JS, index.html, mobile.js, manifest)만 만든다. 나머지 파일은 저장소 것을 그대로 올린다."""
import re,sys,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
def app_js():
    return re.search(r'app-\d{8}\.js',(ROOT/'index.html').read_text('utf8'))[0]
RULES={
 'index.html':[("휴대폰 Chrome에서 이 주소를 열고 오른쪽 위 ⋮ → 앱 설치(또는 홈 화면에 추가)를 누르세요. 학습 기록은 이 기기에 저장되니 내 교재에서 JSON 백업을 가끔 받아 두세요.",
                "Claude 앱이나 claude.ai에서 이 아티팩트를 열면 됩니다. 학습 기록은 Claude에 자동 저장되어 다른 기기에서도 이어집니다.")],
 'APP':[("type:'application/json'}),u=URL.createObjectURL",
         "type:'application/json'});if(window.claudeSave){claudeSave(name,blob).then(()=>notify('파일을 저장했습니다: '+name)).catch(e=>{if(e?.code!=='declined')notify('이 화면에서는 파일 저장을 할 수 없습니다. 브라우저나 PC의 claude.ai에서 다시 시도하세요.');});return;}const u=URL.createObjectURL")],
 'mobile.js':[("if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});",
               "/* 아티팩트 프레임은 service worker를 허용하지 않는다 */")],
 'manifest.webmanifest':[('"id": "./"','"id": "/"'),('"start_url": "./?','"start_url": "/?'),('"scope": "./"','"scope": "/"')],
}
def build():
    out={}
    for name,rules in RULES.items():
        name=app_js() if name=='APP' else name
        text=(ROOT/name).read_text('utf8')
        for a,b in rules:
            if text.count(a)!=1:raise SystemExit(f'{name}: 바꿀 문구가 {text.count(a)}번 나옵니다. RULES를 고치세요 → {a[:50]}')
            text=text.replace(a,b)
        out[name]=text.encode('utf8')
    return out
if __name__=='__main__':
    dest=pathlib.Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True)
    for n,b in build().items():(dest/n).write_bytes(b);print(dest/n)
