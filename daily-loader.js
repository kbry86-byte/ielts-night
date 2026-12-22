window.DAILY_READY=(async()=>{
  const dailySets=new Map();
  window.DAILY_SETS=dailySets;
  window.DAILY_SET=null;
  window.DAILY_ERROR='';
  try{
    const catalog=await fetch('api/catalog',{cache:'no-store'}).then(r=>{
      if(!r.ok)throw Error('공급 서버 연결 실패');
      return r.json();
    });
    window.DAILY_CATALOG=catalog;
    const paths=[
      ...catalog.dates.map(d=>'daily/'+d),
      ...(catalog.archiveDates||[]).map(d=>'archive/'+d),
      ...(catalog.legacyDates||[]).map(d=>'legacy/'+d)
    ];
    const results=await Promise.allSettled(paths.map(path=>fetch('api/'+path,{cache:'no-store'}).then(r=>{
      if(!r.ok)throw Error('자료 로딩 실패');
      return r.json();
    })));
    const ids=new Set(BANK.map(t=>t.id));
    for(const [i,result] of results.entries()){
      if(result.status!=='fulfilled'){
        if(paths[i].startsWith('daily/'))window.DAILY_ERROR='일부 평일 수업을 불러오지 못했습니다. 다시 열어 주세요.';
        continue;
      }
      const set=result.value;
      for(const track of set.tracks){
        if(ids.has(track.id))continue;
        track.daily=true;
        track.date=set.date;
        BANK.push(track);
        ids.add(track.id);
      }
      if(paths[i].startsWith('daily/'))dailySets.set(set.date,set);
    }
    if(Core.isStudyDay(catalog.today)){
      window.DAILY_SET=dailySets.get(catalog.today)||null;
      if(!window.DAILY_SET)window.DAILY_ERROR='오늘의 새 자료를 준비 중입니다.';
    }
  }catch{
    window.DAILY_ERROR='학습 자료를 불러오지 못했습니다. 연결을 확인하고 다시 열어 주세요.';
  }
})();
