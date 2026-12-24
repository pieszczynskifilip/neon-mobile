// Planowanie bez konta. Dane trasy trafiają do wybranej usługi po dotknięciu jej przycisku.
(() => {
  'use strict';
  const id = key=>document.getElementById(key);
  const el = (tag, text, cls)=>{
    const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x;
  };
  const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b};
  const link=(title,url)=>{const a=el('a',title);a.rel='noopener noreferrer';a.target='_blank';a.href=url;return a};
  const params=(base,query)=>base+'?'+new URLSearchParams(query);
  function open(url){window.open(url,'_blank','noopener,noreferrer')}
  const base='https://www.google.com/maps/';
  const mapSearch=q=>params(base+'search/',{api:1,query:q});
  const cityPath=n=>n.normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/gi,'l').toLowerCase().replace(/[^a-z0-9]+/g,'-');
  let city,layer='',selected=null;
  const root=id('droga');
  root.innerHTML='<div class="mapSwitch" role="group" aria-label="Warstwy mapy"></div>'+
    '<div id="atlas" hidden></div>'+
    '<div class="tripCard"><div class="tripHead"><h2>Dojazd</h2><button id="swapPoint" type="button">Zamień ↕</button></div>'+
    '<form id="trip" autocomplete="off"><label>Skąd<input id="origin" placeholder="Bieżąca lokalizacja w mapach" maxlength="160" autocomplete="off"></label>'+
    '<label>Dokąd<input id="destination" placeholder="Adres, przystanek lub lokal" maxlength="160" autocomplete="off" required></label>'+
    '<datalist id="warsawStops"></datalist><div id="rides" hidden role="status" aria-atomic="true"></div>'+
    '<div class="tripModes"><button type="submit">Komunikacja</button><button type="button" id="byCar">Auto</button><button type="button" id="onFoot">Pieszo</button></div>'+
    '<div class="tripMore"><button id="jak" type="button">Jakdojade ↗</button><button type="button" id="clearTrip">Wyczyść</button></div>'+
    '<p class="tripNote" id="tripStatus" role="status"></p></form></div>';
  const from=id('origin'),to=id('destination'),note=id('tripStatus'),atlas=id('atlas');
  const menu=root.querySelector('.mapSwitch');
  const layers=[['traffic','Korki'],['satellite','Chmury'],['rain','Deszcz'],['food','Jedzenie']];
  const localName=()=>city&&city.name!=='Moja okolica'?city.name:'';
  const place=v=>v.trim()+(v.trim() && localName() && !v.includes(',') && !v.toLowerCase().includes(localName().toLowerCase())?', '+localName():'');
  const inWarsaw=(lat,lon)=>lat>52.09&&lat<52.39&&lon>20.84&&lon<21.23;
  const warsaw=()=>city&&(cityPath(city.name)==='warszawa'||inWarsaw(city.lat,city.lon));
  const address=()=>from.value.trim() ? place(from.value) : localName();
  function message(t=''){note.textContent=t}
  function navigate(mode){
    if(!to.value.trim()){message('Wpisz punkt docelowy.');to.focus();return}
    const q={api:1,destination:place(to.value),travelmode:mode};
    if(from.value.trim())q.origin=place(from.value);
    open(params(base+'dir/',q));
  }
  id('trip').onsubmit=e=>{e.preventDefault();navigate('transit')};
  id('byCar').onclick=()=>navigate('driving');
  id('onFoot').onclick=()=>navigate('walking');
  id('jak').onclick=()=>{
    const a=from.value.trim(),b=to.value.trim();
    const town=warsaw()?'warszawa':cityPath(localName());
    if(!town){open('https://jakdojade.pl/');return}
    const url='https://jakdojade.pl/'+town+'/';
    if(!b){open(url);return}
    const data={tn:b};
    if(a)data.fn=a;
    const part=s=>encodeURIComponent(s.replace(/[\/\\]+/g,' ').replace(/^\.+$/,''));
    open(params(url+(a?part(a):'PunktA')+'/'+part(b),data));
  };
  id('swapPoint').onclick=()=>{
    [from.value,to.value]=[to.value,from.value];
    showFares();
    message(to.value?'':'Wpisz drugi punkt.');if(!to.value)to.focus();
  };
  id('clearTrip').onclick=()=>{from.value=to.value='';message();showFares()};
  id('trip').oninput=()=>{message();showFares()};
  const copy=button('Kopiuj cel',async()=>{
    if(!to.value.trim()){message('Najpierw wpisz cel.');return}
    try{await navigator.clipboard.writeText(place(to.value));message('Cel skopiowany.')}
    catch{to.focus();to.select();message('Skopiuj zaznaczony cel.')}
  });
  id('clearTrip').before(copy);
  // Publiczne karty wybranych lokali w katalogu Uber Eats Warszawa.
  // Współrzędne punktów adresowych PRG (zaokrąglone), a nie obszary dostawy.
  const places=[
    ["McDonald’s Łopuszańska","Łopuszańska 2",52.1907,20.9576,"mcdonalds-%C5%82opuszanska/5cohaahqQWycFYutCaFakQ"],
    ["The Morning After","Poznańska 7",52.2240,21.0123,"the-morning-after/g4igKMmWTv6VjyaYPGGQsw"],
    ["McDonald’s Warsaw Hub","Rondo Daszyńskiego 2",52.2295,20.9841,"mcdonalds-warsaw-hub/A3-toypdQICw6xE-OSGmJw"],
    ["Charlotte Wilanów","Krzysztofa Kieślowskiego 7",52.1638,21.0793,"charlotte-wilanow/PPNhiZVOR3imSFrmdJ0S9A"]
  ];
  // Punkty i dystans są rozpoznawane lokalnie. Brak zapytań z adresami trasy.
  const stops=[
    ['Dworzec Centralny',52.2288,21.0033,'Warszawa Centralna','Centralny'],
    ['Dworzec Zachodni',52.2189,20.9606,'Warszawa Zachodnia','Zachodni'],
    ['Dworzec Wschodni',52.2517,21.0522,'Warszawa Wschodnia','Wschodni'],
    ['Lotnisko Chopina',52.1700,20.9732,'WAW','Lotnisko Chopina w Warszawie'],
    ['Metro Centrum',52.2305,21.0108,'Centrum'],
    ['Pałac Kultury i Nauki',52.2317,21.0064,'PKiN','Pałac Kultury'],
    ['Stadion Narodowy',52.2394,21.0456,'PGE Narodowy'],
    ['Rynek Starego Miasta',52.2497,21.0122,'Stare Miasto','Starówka'],
    ...places.map(([name,street,lat,lon])=>[street,lat,lon,name])
  ];
  const lookup=new Map(),rides=id('rides');
  const stopKey=s=>cityPath(s.trim().replace(/,?\s+warszawa$/i,''));
  for(const [name,lat,lon,...aliases] of stops){
    const option=el('option','');option.value=name;id('warsawStops').append(option);
    for(const text of [name,...aliases])lookup.set(stopKey(text),[lat,lon]);
  }
  let home=null;
  function pointOf(text){
    const s=text.trim();
    if(!s)return null;
    if(home?.street && s===home.street.trim())return [home.lat,home.lon];
    const pair=s.match(/^(\d{2}(?:\.\d+)?)\s*,\s*(\d{2}(?:\.\d+)?)$/);
    return pair?[Number(pair[1]),Number(pair[2])]:lookup.get(stopKey(s));
  }
  function fareTo(end){
    const start=from.value.trim()?pointOf(from.value):city?.name==='Moja okolica'?[city.lat,city.lon]:null;
    if(!warsaw()||!start||!end||!inWarsaw(...start)||!inWarsaw(...end))return null;
    return window.neonFare(start,end,stops);
  }
  function showFares(){
    rides.replaceChildren();rides.hidden=!warsaw();
    if(rides.hidden)return;
    const fare=fareTo(pointOf(to.value));
    const label=el('div',fare?.label||window.neonFareExample(6).label,'fareHead');
    rides.append(label);
    if(fare){
      label.append(el('strong',fare.range));
      if(fare.extra)rides.append(el('div',fare.extra,'fareOther'));
      rides.append(el('small',[fare.distance,fare.context].filter(Boolean).join(' · ')));
      rides.append(el('small',(fare.personal?'Twój profil':'Szacunek')+' · '+(fare.known?'OSRM © OpenStreetMap':'przybliżona trasa')+' · bez cen na żywo'));
    }else{
      label.append(el('span','Warszawa · przykłady'));
      const line=el('div','','fareBands');
      for(const km of [3,6,10]){
        const col=el('div',km+' km');col.append(el('b',window.neonFareExample(km).range));line.append(col);
      }
      rides.append(line,el('small','Przykładowe trasy samochodem. Cena w aplikacji może się różnić.'));
    }
  }
  window.neonFareTo=fareTo;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)showFares()});
  function frame(title,src){
    const map=el('iframe','');map.title=title;map.allowFullscreen=true;
    map.referrerPolicy='no-referrer';map.src=src;return map;
  }
  function restaurants(){
    const cityFood=warsaw()?'https://www.ubereats.com/pl/city/warszawa-mazowieckie':'https://www.ubereats.com/pl/near-me';
    const options=el('div','','mapTools');
    options.append(link('Uber Eats ↗',cityFood),button('Restauracje na mapie ↗',()=>open(mapSearch('Restauracje w pobliżu '+(address()||city?.lat+','+city?.lon)))));
    atlas.append(options);
    if(!city){atlas.append(el('p','Wybierz miasto lub okolicę, aby wyświetlić mapę.','tripNote'));return}
    if(warsaw()){
      const list=el('div','','foodList');
      const dist=entry=>Math.hypot((entry[2]-city.lat)*111,(entry[3]-city.lon)*68);
      const near=places.slice().sort((a,b)=>dist(a)-dist(b));
      if(!selected)selected=near[0];
      atlas.append(el('p','Wybrane lokale z Uber Eats. Wybierz lokal, by zobaczyć jego punkt. Dostawę, cenę i godziny sprawdzisz u dostawcy.','tripNote'));
      for(const p of near){
        const item=button(p[0],()=>{selected=p;draw()});
        item.append(el('small',p[1]));item.setAttribute('aria-pressed',String(selected===p));list.append(item);
      }
      atlas.append(list);
    }
    const lat=selected?selected[2]:city.lat,lon=selected?selected[3]:city.lon;
    const url=params('https://www.openstreetmap.org/export/embed.html',{bbox:[lon-.009,lat-.005,lon+.009,lat+.005].join(','),layer:'mapnik',marker:lat+','+lon});
    atlas.append(frame(selected?selected[0]:'Okolica na OpenStreetMap',url));
    if(selected){
      const action=el('div','','mapTools');
      action.append(link('Menu i dostawa ↗','https://www.ubereats.com/pl/store/'+selected[4]),button('Dojazd tutaj',()=>{
        to.value=selected[1]+', Warszawa';showFares();message(selected[0]);to.scrollIntoView({block:'center'});
      }));
      atlas.append(action);
    }
    const near=el('p','Mapa © OpenStreetMap. ','tripNote');near.append(link('Otwórz mapę ↗','https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon));atlas.append(near);
  }
  function draw(){
    window.neonSky?.stop();
    const active=layer==='windy'?'satellite':layer;
    for(const item of menu.children)item.setAttribute('aria-pressed',String(item.dataset.layer===active));
    atlas.replaceChildren();atlas.hidden=!layer;
    if(!layer)return;
    const close=button('Zamknij ×',()=>{layer='';draw()});
    const heading=el('div','','tripHead');heading.append(el('h2',layers.find(x=>x[0]===active)[1]),close);atlas.append(heading);
    if(layer==='windy')heading.insertBefore(button('Model',()=>{layer='satellite';draw()}),close);
    if(layer==='food'){restaurants();return}
    if(!city){atlas.append(el('p','Najpierw wybierz miejscowość.','tripNote'));return}
    if(layer==='satellite'&&window.neonSkyStart){
      window.neonSkyStart(city,atlas,heading,()=>{layer='windy';draw()});
      return;
    }
    const {lat,lon}=city,traffic=layer==='traffic',sat=layer==='satellite'||layer==='windy';
    const src=traffic?params('https://embed.waze.com/pl/iframe',{zoom:12,lat,lon}):
      params('https://embed.windy.com/embed.html',{type:'map',location:'coordinates',metricRain:'mm',metricTemp:'°C',metricWind:'km/h',zoom:8,overlay:sat?'satellite':layer,product:sat?'satellite':'ecmwf',level:'surface',lat,lon,detailLat:lat,detailLon:lon,marker:'true'});
    const target=traffic?params('https://www.waze.com/pl/livemap/directions',{latlng:lat+','+lon,zoom:12}):
      'https://www.windy.com/?'+(sat?'satellite':layer)+','+lat+','+lon+',8';
    atlas.append(frame(traffic?'Ruch na drogach · Waze':sat?'Chmury z satelity · Windy':'Prognoza deszczu · Windy',src));
    const footer=el('div','','tripHead');
    footer.append(el('small',traffic?'Ruch i utrudnienia · Waze':sat?'Satelita · Windy':'Prognoza opadów · Windy'),link('Pełna mapa ↗',target));
    atlas.append(footer);
  }
  const marks={
    traffic:'M5 17v2m14-2v2M4 10l2-5h12l2 5m-16 0h16l1 2v5H3v-5l1-2m2 3h2m8 0h2',
    satellite:'M7 18a4.5 4.5 0 1 1 0-9 6 6 0 0 1 11.6 1.5A3.8 3.8 0 0 1 18 18H7 M6 2v2M1 6l2 1',
    rain:'M5 14a4 4 0 1 1 1.5-7 6 6 0 0 1 11.4 1A3.3 3.3 0 1 1 19 14 M9 15l-2 4m7-3-2 5m7-5-2 4',
    food:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 1-5 5-5 10h5m0-10v18'
  };
  for(const [key,name] of layers){
    const b=button(name,()=>{layer=layer===key||key==='satellite'&&layer==='windy'?'':key;draw()});
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const mark=document.createElementNS(icon.namespaceURI,'path');mark.setAttribute('d',marks[key]);
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.append(mark);b.prepend(icon);
    b.dataset.layer=key;menu.append(b);
  }
  window.neonDroga=(value,profile=null)=>{
    city=value;
    selected=null;layer='';from.value=profile?.street||'';to.value='';message();
    home=profile;
    for(const field of [from,to]){
      if(warsaw())field.setAttribute('list','warsawStops');
      else field.removeAttribute('list');
    }
    showFares();
    draw();
  };
  window.neonTripPause=()=>{if(layer){layer='';draw()}};
})();
