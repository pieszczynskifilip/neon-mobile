// Publiczny kod, prywatny wybór miejscowości. Bez śledzenia urządzenia.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cityKey = 'neon_city_v1', reportKey = 'neon_forecast_v1';
  const minute = 60000, zone = 'Europe/Warsaw';
  const format = opts => new Intl.DateTimeFormat('pl-PL',{timeZone:zone,...opts});
  const time = format({hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const day = format({day:'2-digit',month:'2-digit'});
  const week = format({weekday:'long'});
  const stamp = ms => day.format(ms)+' · '+time.format(ms);
  const deg = x => Math.round(x)+'°';
  const pct = x => Number.isFinite(x) && x>=0 && x<=100 ? Math.round(x)+'%' : '—';
  const number = (x, a, b) => Number.isFinite(x) && x>=a && x<=b;
  const validPoint = p => p && typeof p.name==='string' && p.name.length<=100 && p.name.trim() &&
    number(p.lat,-90,90) && number(p.lon,-180,180);
  function node(tag, label, cls){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(label!=null)e.textContent=label;
    return e;
  }
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
  function save(k,val){
    try{
      if(val==null)localStorage.removeItem(k);
      else localStorage.setItem(k,JSON.stringify(val));
      return localStorage.getItem(k)===(val==null?null:JSON.stringify(val));
    }catch{return false}
  }
  function condition(n,sun=true){
    if(n===0)return sun?'Słonecznie':'Bezchmurnie';
    if(n===1)return 'Małe zachmurzenie';
    if(n===2)return 'Częściowe zachmurzenie';
    if(n===3)return 'Pochmurno';
    if(n===45||n===48)return 'Mgła';
    if(n===56||n===57||n===66||n===67)return 'Marznący opad';
    if(n>=51&&n<=55)return 'Mżawka';
    if(n>=61&&n<=65)return 'Deszcz';
    if(n>=71&&n<=77||n===85||n===86)return 'Śnieg';
    if(n>=80&&n<=82)return 'Przelotny deszcz';
    if(n===95||n===96||n===99)return 'Burza';
    return 'Brak opisu';
  }
  // Kontury wyłącznie z lokalnego zestawu. Żaden HTML nie pochodzi z odpowiedzi API.
  function symbol(code,sun=true){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 40 40');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    const cloud='M11 26a7 7 0 1 1 0-14 10 10 0 0 1 19 3 6 6 0 1 1 0 11H11';
    path.setAttribute('d',code<=1 ? (sun?'M20 11a9 9 0 1 1-.01 0M20 2v4m0 28v4M2 20h4m28 0h4M7 7l3 3m20 20 3 3M7 33l3-3M30 10l3-3':'M29 30A15 15 0 0 1 13 5 16 16 0 1 0 29 30Z') :
      cloud+(code>=95?'M21 27l-4 5h6l-4 6':(code>=71&&code<=77||code===85||code===86)?'M20 29v9m-4-7 8 5m-8 0 8-5':code>=51?'M12 30l-2 5m11-5-2 5m11-5-2 5':code>=45?'M6 31h28M11 36h18':''));
    svg.append(path);return svg;
  }
  async function get(base,params,controller){
    const t=setTimeout(()=>controller.abort(),9000);
    try{
      const res=await fetch(base+'?'+new URLSearchParams(params),{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error('http');
      return await res.json();
    } finally {clearTimeout(t)}
  }
  const pointKey = c => c.lat+','+c.lon;
  function validReport(r,c){
    if(!c||!r||r.point!==pointKey(c)||!number(r.fetched,Date.now()-48*60*minute,Date.now()+minute))return false;
    const a=r.current;
    if(!a||!number(a.time*1000,r.fetched-48*60*minute,r.fetched+15*minute)||!number(a.temperature_2m,-100,70)||!number(a.weather_code,0,99))return false;
    return [r.hourly,r.daily].every((series,i)=>{
      const fields=i?['temperature_2m_min','temperature_2m_max','weather_code','precipitation_probability_max']:['temperature_2m','weather_code','precipitation_probability'];
      return Array.isArray(series?.time) && series.time.length>0 && series.time.length<=150 &&
        series.time.every((t,k)=>number(t,a.time-172800,a.time+604800)&&(!k||series.time[k-1]<t)) &&
        fields.every(f=>Array.isArray(series[f])&&series[f].length===series.time.length && series[f].every(x=>x===null||number(x,-100,110)));
    });
  }
  const home=location.protocol==='file:'&&validPoint(window.neonPrivateHome)?window.neonPrivateHome:null;
  let saved=read(cityKey), city=home||(validPoint(saved)?saved:null), once=!!home;
  let report=read(reportKey), busy=null, search=null, queryId=0, failed=false, checked=0;
  if(!validReport(report,city))report=null;
  function render(){
    const mini=$('cityMini'), info=$('skyInfo'), body=$('skyData'), days=$('cityDays');
    $('cityName').textContent=city?.name||'Miasto';
    $('cityHome').hidden=!home&&!(once&&validPoint(saved));
    $('homeLabel').textContent=home?(city===home?'TV i sprzęt · Dom':'Poza domem'):'Powrót do '+(saved?.name||'');
    $('chooseCity').hidden=!city;
    $('forgetCity').hidden=!saved&&!city;
    $('sky').hidden=!city;
    $('skyRefresh').disabled=!!busy;
    body.replaceChildren();days.replaceChildren();
    info.className='';
    if(!city){mini.textContent='Pogoda i dojazdy';return}
    if(!validReport(report,city))report=null;
    if(!report){
      info.textContent=busy?'Pobieram prognozę…':'Brak prognozy. Sprawdź połączenie.';
      mini.textContent=city.name+' · Dojazdy i korki';return;
    }
    const a=report.current,h=report.hourly,d=report.daily, now=Date.now();
    const old=now-a.time*1000>=90*minute||day.format(a.time*1000)!==day.format(now);
    const date=stamp(a.time*1000);
    const weather=condition(a.weather_code,!!a.is_day);
    const temp=deg(a.temperature_2m);
    info.textContent=(old?'Archiwum · ':'Prognoza · ')+date;
    if(old)info.className='skyOld';
    mini.textContent=city.name+' · '+(old?'Archiwum '+date:temp+' '+weather+' · '+time.format(a.time*1000));
    const top=node('div',null,'skyNow');
    top.append(symbol(a.weather_code,!!a.is_day),node('strong',temp));
    const details=node('div');
    const desc=[];
    if(number(a.apparent_temperature,-110,90))desc.push('Odczuwalna '+deg(a.apparent_temperature));
    if(number(a.wind_speed_10m,0,500))desc.push('wiatr '+Math.round(a.wind_speed_10m)+' km/h');
    details.append(node('b',weather),node('small',desc.join(' · ')));
    top.append(details);body.append(top);
    if(!old){
      const ids=h.time.map((t,i)=>t*1000>now&&t*1000<=now+6*60*minute?i:-1).filter(i=>i>=0);
      if(ids.length){
        const line=node('div',null,'skyHours');
        line.setAttribute('aria-label','Godzina, temperatura i szansa opadu');
        for(const i of ids){
          const hour=node('div');
          hour.append(node('small',time.format(h.time[i]*1000)),node('b',h.temperature_2m[i]==null?'—':deg(h.temperature_2m[i])),node('span',pct(h.precipitation_probability[i])));
          line.append(hour);
        }
        body.append(line);
        const risks=ids.map(i=>h.precipitation_probability[i]);
        if(risks.every(p=>number(p,0,100)) && risks[0]>=40 && risks[0]-Math.min(...risks)>=25){
          const best=ids[risks.indexOf(Math.min(...risks))];
          body.append(node('p','Mniejsza szansa opadu o '+time.format(h.time[best]*1000)+' · '+pct(h.precipitation_probability[best]),'skyGap'));
        }
      }
    }
    const meta=node('div',null,'skyMeta');
    meta.append(node('span','Szansa opadu (%)'),node('span','Odczyt '+stamp(report.fetched)));
    body.append(meta);
    if(failed||busy)body.append(node('div',busy?'Odświeżam…':'Brak nowych danych. Wyświetlam ostatni zapis.','skyOld'));
    days.append(node('h2','Prognoza na 5 dni'));
    for(let i=0;i<Math.min(d.time.length,5);i++){
      const t=d.time[i]*1000, row=node('div',null,'skyDay'), code=d.weather_code[i];
      const label=old?day.format(t):day.format(t)===day.format(now)?'Dziś':week.format(t);
      const what=node('div');what.append(node('b',label),node('small',code==null?'—':condition(code)));
      const low=d.temperature_2m_min[i], high=d.temperature_2m_max[i];
      row.append(code==null?node('span','—'):symbol(code),what,node('span',pct(d.precipitation_probability_max[i])),node('b',(low==null?'—':deg(low))+' / '+(high==null?'—':deg(high))));
      days.append(row);
    }
    if(old)days.prepend(node('p','Archiwum · '+date,'skyOld'));
  }
  async function refresh(force=false){
    if(document.hidden||!city||busy)return;
    if(!force && (Date.now()-checked<2*minute || (!failed&&report&&Date.now()-report.fetched<15*minute&&Date.now()-report.current.time*1000<90*minute)))return;
    const point=city, ctrl=busy=new AbortController();
    checked=Date.now();render();
    try{
      const data=await get('https://api.open-meteo.com/v1/forecast',{
        latitude:point.lat,longitude:point.lon,timezone:zone,timeformat:'unixtime',forecast_days:5,
        current:'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
        hourly:'temperature_2m,precipitation_probability,weather_code',
        daily:'temperature_2m_min,temperature_2m_max,precipitation_probability_max,weather_code'
      },ctrl);
      if(busy!==ctrl)return;
      const next={point:pointKey(point),fetched:Date.now(),current:data.current,hourly:data.hourly,daily:data.daily};
      if(!validReport(next,point)||report&&next.current.time<report.current.time)throw Error('data');
      report=next;failed=false;
      if(!once)save(reportKey,report);
    }catch{if(busy===ctrl)failed=true}
    finally{if(busy===ctrl){busy=null;render()}}
  }
  const hint=$('cityHint'), query=$('cityQuery'), choices=$('cityChoices'), picker=$('cityPicker');
  function cancel(){
    queryId++;search?.abort();search=null;
    hint.textContent='';choices.replaceChildren();
  }
  function select(point,temporary=false){
    cancel();query.value='';
    busy?.abort();busy=null;checked=0;failed=false;
    city=point;once=temporary;report=null;
    if(!temporary){
      saved=point;
      const ok=save(cityKey,point);save(reportKey,null);
      if(!ok){once=true;hint.textContent='Brak dostępu do pamięci przeglądarki.'}
    }
    picker.hidden=!!city&&!hint.textContent;
    window.neonDroga?.(city,home&&city===home?home:null);
    render();refresh();
  }
  $('goHome').onclick=()=>select(home||saved,!!home);
  $('undoHome').onclick=()=>{
    select(null,true);picker.hidden=false;query.focus();
  };
  $('chooseCity').onclick=()=>{
    cancel();picker.hidden=!picker.hidden;
    if(!picker.hidden)query.focus();
  };
  $('forgetCity').onclick=()=>select(null);
  query.oninput=cancel;
  $('citySearch').onsubmit=async e=>{
    e.preventDefault();cancel();
    const name=query.value.trim(),id=queryId;
    if(name.length<2){hint.textContent='Wpisz co najmniej dwie litery.';return}
    hint.textContent='Szukam…';search=new AbortController();
    try{
      const data=await get('https://geocoding-api.open-meteo.com/v1/search',{name,count:10,countryCode:'PL',language:'pl',format:'json'},search);
      if(id!==queryId)return;
      for(const row of data.results||[]){
        const p={name:row.name,lat:row.latitude,lon:row.longitude};
        if(!validPoint(p)||row.country_code!=='PL')continue;
        const btn=node('button',p.name);
        btn.append(node('small',[row.admin2,row.admin1].filter(Boolean).join(' · ')));
        btn.type='button';btn.onclick=()=>select(p);choices.append(btn);
      }
      hint.textContent=choices.childElementCount?'Wybierz z listy':'Nie znaleziono miejscowości. Spróbuj pełnej nazwy.';
    }catch{if(id===queryId)hint.textContent='Wyszukiwanie niedostępne. Spróbuj ponownie.'}
  };
  $('cityGPS').onclick=()=>{
    cancel();const id=queryId;
    if(!navigator.geolocation){hint.textContent='Lokalizacja niedostępna. Wpisz nazwę.';return}
    hint.textContent='Sprawdzam okolicę…';
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(id!==queryId)return;
      const round=x=>Math.round(x*100)/100;
      select({name:'Moja okolica',lat:round(coords.latitude),lon:round(coords.longitude)},true);
    },()=>{if(id===queryId)hint.textContent='Brak lokalizacji. Wpisz miejscowość.'},{timeout:9000,maximumAge:120000,enableHighAccuracy:false});
  };
  $('skyRefresh').onclick=()=>refresh(true);
  function resume(){
    if(document.hidden||!document.querySelector('#view-city.active,#view-home.active'))return;
    render();refresh();
  }
  window.neonCityView=name=>{if(name!=='city')window.neonTripPause?.();if(name==='home'||name==='city')resume()};
  addEventListener('pageshow',resume);
  addEventListener('online',()=>{checked=0;resume()});
  document.addEventListener('visibilitychange',resume);
  setInterval(resume,minute);
  picker.hidden=!!city;
  window.neonDroga?.(city,home);render();
  if(location.hash==='#miasto')showView('city');
  addEventListener('hashchange',()=>{if(location.hash==='#miasto')showView('city')});
  resume();
})();
