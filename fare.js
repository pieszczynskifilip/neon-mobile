// Szacunek dla Warszawy. Żadne zapytanie o trasę nie opuszcza urządzenia.
// OSRM / © OpenStreetMap contributors (ODbL), publiczne miejsca wg kolejności stops.
// Dystans w hektometrach i czas swobodnego przejazdu w dziesiątych minuty.
(()=>{
  'use strict';
  const roads=[
    [0,36060,60106,77127,17035,8029,39074,55097,58101,14038,21039,101165],
    [47080,0,91143,93149,52083,51093,81136,78125,65108,54091,29046,142220],
    [62109,94157,0,147211,54092,63115,34062,61103,131191,64114,67117,131199],
    [84128,76119,151212,0,98148,89142,125171,135209,41062,83125,79125,96139],
    [9017,41065,54089,82132,0,9024,32057,49084,63106,13024,25044,94154],
    [13032,45080,57105,86147,17033,0,45086,51094,67120,20050,21043,103183],
    [48086,80134,28052,132192,40069,49092,0,55090,117172,50091,53093,117176],
    [49084,78127,44069,136191,40066,49090,46076,0,100170,53090,50085,121174],
    [61107,55074,135196,40064,75127,66121,109155,112188,0,67109,59103,99156],
    [13028,41071,60102,79128,16030,17041,38070,55097,63107,0,26050,93153],
    [18036,29047,76127,71114,32055,23049,54095,69117,52087,25046,0,113175],
    [100175,121197,133199,140145,100175,101186,106160,136199,96150,89155,115191,0]
  ];
  const privateFit=location.protocol==='file:'?window.neonTripProfile:null;
  const knots=[3,6,10,15];
  function curve(kind,km){
    const c=privateFit?.[kind];
    if(!Array.isArray(c)||c.length!==knots.length||!c.every(row=>Array.isArray(row)&&row.length===4&&row.every(n=>Number.isFinite(n)&&n>.2&&n<3)))return null;
    let j=knots.findIndex(n=>km<=n);
    if(j<0)j=knots.length-1;
    const i=Math.max(0,j-1),t=i===j?0:Math.min(1,(km-knots[i])/(knots[j]-knots[i]));
    return c[i].map((v,n)=>v+(c[j][n]-v)*t);
  }
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23',weekday:'short',month:'2-digit',day:'2-digit'});
  function pace(date){
    const p=Object.fromEntries(clock.formatToParts(date).map(x=>[x.type,x.value]));
    const work=!['Sat','Sun'].includes(p.weekday)&&!['0101','0106','0501','0503','0815','1101','1111','1224','1225','1226'].includes(p.month+p.day);
    const h=Number(p.hour);
    if(work&&h>=7&&h<10)return [2.75,'poranny szczyt'];
    if(work&&h>=15&&h<19)return [3.41,'popołudniowy szczyt'];
    if(h>=22||h<6)return [1.85,'noc'];
    return [work?2.44:2.22,''];
  }
  const dist=(a,b)=>Math.hypot((a[0]-b[0])*111.3,(a[1]-b[1])*68.3);
  // Przybliżona oś Wisły oraz przeprawy drogowe z północy na południe.
  const bridges=[[52.321,20.949],[52.294,20.983],[52.261,21.011],[52.247,21.023],[52.239,21.032],[52.234,21.039],[52.223,21.05],[52.211,21.078],[52.151,21.154]];
  function bank([lat,lon]){
    const i=bridges.findIndex(p=>p[0]<=lat);
    if(i<=0)return lon>(i===0?bridges[0][1]:bridges.at(-1)[1]);
    const [y,x]=bridges[i-1],[y1,x1]=bridges[i];
    return lon>x+(x1-x)*(lat-y)/(y1-y);
  }
  function road(a,b,stops){
    const straight=dist(a,b);
    if(straight<.2||straight>23)return null;
    const index=p=>stops.findIndex(s=>dist(p,[s[1],s[2]])<.12);
    const i=index(a),j=index(b),v=roads[i]?.[j];
    const airport=dist(a,[52.1700,20.9732])<.8?'z lotniska Chopina':dist(b,[52.1700,20.9732])<.8?'na lotnisko Chopina':'';
    if(v)return {km:Math.floor(v/1000)/10,free:(v%1000)/10,airport};
    const crossing=bank(a)!==bank(b);
    const via=crossing?Math.min(...bridges.map(p=>dist(a,p)+dist(p,b))):straight;
    const km=via*(crossing?1.19:1.24)+.38;
    return {km,free:0,airport};
  }
  function estimate(route,date){
    const {km,free,airport}=route;
    const comfort=curve('Comfort',km),x=curve('UberX',km);
    const [minutes,traffic]=pace(date);
    const personal=comfort&&x&&!airport&&km>=2&&km<=17;
    const speed=personal?comfort[3]:1;
    const mins=Math.max(3,Math.round(Math.max(free,minutes*km*speed*(km>12?Math.max(.78,1-(km-12)*.022):1))));
    const base=7.3+1.6*km+.65*mins;
    function fare(kind){
      let [rate,lo,hi]=personal?(kind==='Comfort'?comfort:x):[kind==='Comfort'?1.17:1,.78,1.27];
      const airportDelta=airport?(airport.startsWith('z ')?4:8):0;
      const price=Math.max(kind==='Comfort'?16:13,(base+airportDelta)*rate);
      const margin=free?0:.045;
      return Math.max(10,Math.floor(price*(lo-margin)))+'–'+Math.ceil(price*(hi+margin))+' zł';
    }
    const label=comfort?'Comfort':'UberX';
    const extra=comfort?'UberX '+fare('UberX'):'';
    const context=[airport,traffic].filter(Boolean).join(' · ');
    const distance='ok. '+km.toLocaleString('pl-PL',{maximumFractionDigits:1})+' km drogą · '+mins+' min';
    return {label,range:fare(label),extra,distance,context,personal,known:!!free};
  }
  window.neonFare=(a,b,stops,date=new Date())=>{
    const route=road(a,b,stops);return route?estimate(route,date):null;
  };
  window.neonFareExample=km=>estimate({km,free:0,airport:''},new Date());
})();
