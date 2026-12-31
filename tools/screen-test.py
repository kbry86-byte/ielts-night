#!/usr/bin/env python3
"""휴대폰 크기 화면으로 앱을 열어 오류를 찾는다. 준비: pip install playwright && playwright install chromium
사용: python3 tools/screen-test.py [날짜 ...]   (날짜를 안 쓰면 가장 최근 수업 4개)
네 칸(성적·강의·오답·내 교재)과 수업 화면을 열고, 화면 오류·404·가로 넘침을 본다. 화면 사진은 /tmp/ielts-*.png."""
import asyncio,functools,http.server,json,pathlib,sys,threading
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(ROOT)));threading.Thread(target=srv.serve_forever,daemon=True).start()
dates=sys.argv[1:] or sorted(p.stem for p in (ROOT/'bucket/weekdays-v1').glob('*.json'))[-4:]
async def main():
    fail=0
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for d in dates:
            cx=await b.new_context(viewport={'width':400,'height':860},timezone_id='Asia/Seoul',service_workers='block');pg=await cx.new_page();errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:errs.append(f'{r.status} {r.url}') if r.status>=400 else None)
            await pg.clock.set_fixed_time(d+'T10:00:00+09:00');await pg.goto(f'http://127.0.0.1:{srv.server_port}/');await pg.wait_for_timeout(4000)
            tabs=await pg.evaluate("[...document.querySelectorAll('#mobile-nav [data-tab]')].map(e=>e.dataset.tab)")
            for t in tabs:
                await pg.evaluate("t=>document.querySelector(`#mobile-nav [data-tab=${t}]`).click()",t);await pg.wait_for_timeout(400)
                w=await pg.evaluate("document.documentElement.scrollWidth")
                if w>400:errs.append(f'{t} 칸 가로 넘침 {w}px')
            await pg.evaluate("document.querySelector('#mobile-nav [data-tab=today]').click()");await pg.wait_for_timeout(600)
            n=await pg.locator('.exam-block').count()
            if len(tabs)!=4:errs.append(f'아래 칸이 {len(tabs)}개')
            if not n:errs.append('문제 화면이 나오지 않음')
            await pg.screenshot(path=f'/tmp/ielts-{d}.png',full_page=True)
            print(d,'정상' if not errs else errs,'문제 묶음',n);fail+=bool(errs);await cx.close()
        await b.close()
    sys.exit(bool(fail))
asyncio.run(main())
