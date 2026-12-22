(function(root){
  const anchor='2026-10-28', transition='2026-11-02';
  const ordinal=d=>Math.floor(Date.parse(d+'T00:00:00Z')/86400000);
  const add=(d,n)=>new Date((ordinal(d)+n)*86400000).toISOString().slice(0,10);
  // Apply the new holiday policy prospectively; released lessons and their Parts stay immutable.
  const holidayPolicyFrom='2026-11-23',holidayCalendarThrough='2027-12-31';
  // KASA 2027 almanac (2026-06-29), cross-checked with KASI calendar data.
  // Update from official announcements for later years and newly declared temporary holidays.
  const holidays={
    '2026-12-25':'성탄절',
    '2027-01-01':'신정',
    '2027-02-06':'설 연휴','2027-02-07':'설날','2027-02-08':'설 연휴','2027-02-09':'설날 대체공휴일',
    '2027-03-01':'삼일절',
    '2027-05-01':'노동절','2027-05-03':'노동절 대체공휴일','2027-05-05':'어린이날','2027-05-13':'부처님오신날',
    '2027-06-06':'현충일','2027-07-17':'제헌절','2027-07-19':'제헌절 대체공휴일',
    '2027-08-15':'광복절','2027-08-16':'광복절 대체공휴일',
    '2027-09-14':'추석 연휴','2027-09-15':'추석','2027-09-16':'추석 연휴',
    '2027-10-03':'개천절','2027-10-04':'개천절 대체공휴일','2027-10-09':'한글날','2027-10-11':'한글날 대체공휴일',
    '2027-12-25':'성탄절','2027-12-27':'성탄절 대체공휴일'
  };
  const holidayName=d=>d>=holidayPolicyFrom?holidays[d]||'':'';
  const isWeekday=d=>{const n=new Date(d+'T00:00:00Z').getUTCDay();return n>0&&n<6;};
  const isStudyDay=d=>isWeekday(d)&&!holidayName(d);
  function nextStudyDay(d){do{d=add(d,1);}while(!isStudyDay(d));return d;}
  function offset(from,to){let n=0,sign=ordinal(to)>=ordinal(from)?1:-1;
    const lo=sign>0?from:to,hi=sign>0?to:from,total=ordinal(hi)-ordinal(lo),weeks=Math.floor(total/7);
    n=weeks*5;for(let i=weeks*7;i<total;i++)if(isWeekday(add(lo,i)))n++;
    n-=Object.keys(holidays).filter(d=>d>=holidayPolicyFrom&&d>=lo&&d<hi&&isWeekday(d)).length;
    return n*sign;
  }
  const partForDate=d=>((offset(anchor,d)%4+4)%4)+1;
  // Reuse two never-released reservations with their immutable track/question IDs.
  const reservations={'2026-11-03':'2026-11-01','2026-11-04':'2026-11-02'};
  const value={anchor,transition,add,isStudyDay,holidayName,holidayPolicyFrom,holidayCalendarThrough,holidays,nextStudyDay,offset,partForDate,reservations};
  root.StudySchedule=value;if(typeof module!=='undefined')module.exports=value;
})(typeof window!=='undefined'?window:globalThis);
