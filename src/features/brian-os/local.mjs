const CITIES = { hue:'Huế', hcm:'TP.HCM', tdm:'Thủ Dầu Một', hanoi:'Hà Nội', danang:'Đà Nẵng' };
const ZONE = 'Asia/Ho_Chi_Minh';
export function localWeather(userId, storage, now = Date.now()) {
  try {
    const choice = JSON.parse(storage.getItem('av-hub-city-v1:' + userId) || '"hue"');
    const city = Object.hasOwn(CITIES, choice) ? choice : 'hue';
    const data = JSON.parse(storage.getItem('av-hub-weather-v1:' + city) || 'null');
    return { city: CITIES[city], temp: data?.city === city && Number.isFinite(data.temp) && now >= data.at && now - data.at < 7200000 ? data.temp : null };
  } catch { return {city:'Huế',temp:null}; }
}
export function localDate(now = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now).map(p=>[p.type,p.value]));
  return {year:+parts.year,month:+parts.month-1,day:+parts.day};
}
export function calendarDays(year,month) {
  const offset = (new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
  const length = new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Array.from({length:Math.ceil((offset+length)/7)*7},(_,i)=>i>=offset&&i<offset+length?i-offset+1:null);
}
export function vietnamTime(now,language='vi') {
  return new Intl.DateTimeFormat(language==='en'?'en-GB':'vi-VN',{timeZone:ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
}
