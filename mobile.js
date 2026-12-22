(() => {
  const button=document.getElementById('player-settings'),options=document.getElementById('player-options');
  let installEvent=null;const dialog=document.getElementById('install-dialog'),installButton=document.getElementById('native-install'),status=document.getElementById('install-status');
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const reflectInstalled=()=>{document.body.classList.toggle('standalone',standalone());if(standalone()){status.textContent='홈 화면 앱으로 실행 중입니다.';}};
  button.addEventListener('click',()=>{const open=options.hidden;options.hidden=!open;button.setAttribute('aria-expanded',String(open));button.textContent=open?'설정 접기 ▾':'재생 설정 ▴';});
  function showPlatform(platform){for(const b of document.querySelectorAll('[data-platform]')){b.classList.toggle('active',b.dataset.platform===platform);b.setAttribute('aria-pressed',String(b.dataset.platform===platform));}document.getElementById('ios-steps').hidden=platform!=='ios';document.getElementById('android-steps').hidden=platform!=='android';}
  function showInstall(){if(standalone()){status.textContent='이미 홈 화면 앱으로 실행 중입니다.';}showPlatform(/iPad|iPhone|iPod/.test(navigator.userAgent)?'ios':'android');installButton.hidden=!installEvent;if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
  for(const b of document.querySelectorAll('[data-install]'))b.addEventListener('click',showInstall);
  document.getElementById('close-install').addEventListener('click',()=>dialog.close());
  for(const b of document.querySelectorAll('[data-platform]'))b.addEventListener('click',()=>showPlatform(b.dataset.platform));
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;installButton.hidden=false;});
  installButton.addEventListener('click',async()=>{if(!installEvent)return;const event=installEvent;installEvent=null;installButton.hidden=true;try{await event.prompt();const choice=await event.userChoice;status.textContent=choice.outcome==='accepted'?'설치를 요청했습니다. 홈 화면에서 아이콘을 확인하세요.':'설치를 취소했습니다. 나중에 다시 홈 화면에 추가할 수 있습니다.';}catch{status.textContent='브라우저 메뉴에서 홈 화면에 추가를 선택하세요.';}});
  window.addEventListener('appinstalled',()=>{installEvent=null;installButton.hidden=true;status.textContent='앱 설치가 완료됐습니다.';});
  const publicURL='https://ielts-night-pro.kbry17.chatgpt.site/';
  document.getElementById('copy-app-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(publicURL);status.textContent='휴대전화 접속 주소를 복사했습니다.';}catch{status.textContent='접속 주소: '+publicURL;}});
  document.getElementById('share-app-link').addEventListener('click',async()=>{if(!navigator.share){status.textContent='주소 복사를 눌러 휴대전화로 보내주세요.';return;}try{await navigator.share({title:'IELTS 밤 11시',text:'하루 5문항 리스닝 앱',url:publicURL});}catch(e){if(e.name!=='AbortError')status.textContent='공유가 지원되지 않으면 주소를 복사해 주세요.';}});
  function keyboard(){const focused=/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)&&!['radio','checkbox','range','file'].includes(document.activeElement?.type);const covered=window.visualViewport?window.innerHeight-window.visualViewport.height:0;document.body.classList.toggle('keyboard-open',focused&&covered>130);}
  window.visualViewport?.addEventListener('resize',keyboard);document.addEventListener('focusin',keyboard);document.addEventListener('focusout',()=>setTimeout(keyboard,100));
  // Expose mobile media controls where the operating system supports them.
  const players=[document.getElementById('audio'),document.getElementById('external-audio')];
  if('mediaSession' in navigator){
    const update=()=>{if(typeof MediaMetadata==='function')navigator.mediaSession.metadata=new MediaMetadata({title:document.getElementById('tracktitle').textContent,artist:'IELTS 밤 11시',album:'매일 한 Part · 5문항 리스닝',artwork:[{src:new URL('icons/app-512-campus.png',location.href).href,sizes:'512x512',type:'image/png'}]});};
    const handlers={play:()=>{if(typeof audio!=='undefined'&&audio.paused)document.getElementById('play').click();},pause:()=>{if(typeof audio!=='undefined')audio.pause();},seekbackward:()=>document.querySelector('[data-action="seekback"]:not(:disabled)')?.click(),seekforward:()=>document.querySelector('[data-action="seekforward"]:not(:disabled)')?.click()};
    for(const [action,handler] of Object.entries(handlers)){try{navigator.mediaSession.setActionHandler(action,handler);}catch{}}
    for (const player of players) {
      player.addEventListener('loadedmetadata', () => { if (player === audio) update(); });
      player.addEventListener('play', () => { if (player === audio) navigator.mediaSession.playbackState='playing'; });
      player.addEventListener('pause', () => { if (player === audio) navigator.mediaSession.playbackState='paused'; });
    }
  }
  reflectInstalled();window.matchMedia('(display-mode: standalone)').addEventListener?.('change',reflectInstalled);
  if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
})();
