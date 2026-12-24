// Godzinowa prognoza chmur i opadów w 25 punktach. Wysyłamy tylko zaokrągloną okolicę.
(()=>{
 'use strict';
 const clouds=['cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high'];
 const rainFields=['precipitation','precipitation_probability'];
 const hour=3600000,fmt=new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const stamp=ms=>new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',day:'2-digit',month:'2-digit'}).format(ms)+' · '+fmt.format(ms);
 const make=(tag,label,cls)=>{let b=document.createElement(tag);b.textContent=label;if(cls)b.className=cls;return b};
 const mercator=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;
 const cache=new Map();
 const side=5,middle=(side*side-1)/2;
 function series(points,rain){
   if(!Array.isArray(points)||points.length!==side*side)throw Error('Siatka');
   const now=Math.floor(Date.now()/hour)*hour;
   const length=rain?8:7,vars=['time',...(rain?rainFields:clouds)];
   for(const [idx,p] of points.entries()){
     if(!p?.hourly||(p.location_id!=null&&p.location_id!==idx))throw Error('Punkt prognozy');
     if(!vars.every(k=>Array.isArray(p.hourly[k])&&p.hourly[k].length>=length))throw Error('Siatka');
     for(let i=0;i<length;i++){
       if(p.hourly.time[i]!==now/1000+i*3600)throw Error('Czas modelu');
     }
   }
   return Array.from({length:7},(_,slot)=>{
     // Open-Meteo podaje sumę i szansę opadu za godzinę poprzedzającą znacznik.
     const i=slot+(rain?1:0),time=now+slot*hour;
     const cells=points.map(({hourly:h})=>{
       if(rain){
         const mm=h.precipitation?.[i],probability=h.precipitation_probability?.[i];
         if(!Number.isFinite(mm)||mm<0||!Number.isFinite(probability)||probability<0||probability>100)throw Error('Brak prognozy');
         return {mm,probability};
       }
       const [cover,low,mid,high]=clouds.map(k=>h[k]?.[i]);
       if(![cover,low,mid,high].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Brak prognozy');
       return {cover,low,mid,high};
     });
     return {time,cells};
   });
 }
 function mobileMap(world,lat,lon,dx,dy){
   if(location.protocol!=='https:'&&location.hostname!=='127.0.0.1')return;
   const box=make('div','','skyTiles'),copy=make('a','© OpenStreetMap','skyCredit');
   copy.href='https://www.openstreetmap.org/copyright';copy.target='_blank';copy.rel='noopener noreferrer';
   world.prepend(box);world.append(copy);
   const count=1024,west=(lon+180-dx)*count/360,east=west+2*dx*count/360;
   const top=mercator(lat+dy)*count,bottom=mercator(lat-dy)*count;
   for(let x=Math.floor(west);x<east;x++)for(let y=Math.floor(top);y<bottom;y++){
     const tile=new Image();tile.alt='';tile.decoding='async';tile.referrerPolicy='origin';
     tile.style.cssText='left:'+100*(x-west)/(east-west)+'%;top:'+100*(y-top)/(bottom-top)+'%;width:calc('+100/(east-west)+'% + 1px);height:calc('+100/(bottom-top)+'% + 1px)';
     tile.onerror=()=>tile.remove();tile.src='https://tile.openstreetmap.org/10/'+x+'/'+y+'.png';box.append(tile);
   }
 }
 window.neonRoadBase=mobileMap;
 window.neonSkyStart=(city,atlas,heading,satellite,mode='cloud')=>{
   const rain=mode==='rain',fields=rain?rainFields:clouds;
   const model=rain?'Model opadów':'Model zachmurzenia';
   let memory=cache.get(mode);
   const round=v=>Math.round(v*100)/100,lat=round(city.lat),lon=round(city.lon);
   const tv=!!window.neonSkyMap,dx=tv ? .34 : .19,dy=.12;
   const key=[lat,lon,dx,dy].join(',');
   const real=make('button',rain?'Windy':'Satelita');real.id='realSky';real.onclick=satellite;
   heading.insertBefore(real,heading.lastChild);
   const root=make('div','');root.id='cloudView';root.dataset.mode=mode;atlas.append(root);
   root.innerHTML='<div class="skyWorld"><canvas class="cloudPaint" width="720" height="720" hidden></canvas>'+
     '<div class="cloudStamp"><b></b><small></small></div><div class="skyCenter" hidden></div>'+
     '<div class="cloudMessage" role="status">Pobieram prognozę…</div></div>'+
     '<div class="skyLevels" hidden></div><div id="cloudHours"></div>'+
     '<div class="skyBar"><button id="cloudPlay" hidden>▶ Odtwórz</button><small></small></div>';
   const $=s=>root.querySelector(s),world=$('.skyWorld'),canvas=$('canvas'),status=$('.cloudMessage'),hours=$('#cloudHours'),play=$('#cloudPlay'),levels=$('.skyLevels');
   const title=$('.cloudStamp b'),subtitle=$('.cloudStamp small'),center=$('.skyCenter');
   const name=city.name==='Moja okolica'?'Okolica':city.name;
   title.textContent=name;subtitle.textContent=model;
   if(tv){canvas.width=1680;canvas.height=932}
   const params={lat,lon,dx,dy};
   const restore=window.neonSkyMap?.(world,params);
   if(!restore)mobileMap(world,lat,lon,dx,dy);
   let closed=false,timer=null,refresh,timeout,ctrl,frames,index=0,busy=false,level=0,previous,first=true;
   const keys=rain?['mm','probability']:['cover','low','mid','high'];
   const names=rain?['Opad','Szansa']:['Razem','Niskie','Średnie','Wysokie'];
   const value=(cell,n,brief=false)=>keys[n]==='mm'
     ?cell.mm.toLocaleString('pl-PL',{maximumFractionDigits:2})+(brief?'':' mm')
     :cell[keys[n]]+'%';
   const when=time=>stamp(time)+(rain?'–'+fmt.format(time+hour):'');
   const reduced=matchMedia('(prefers-reduced-motion: reduce)');
   function selectLevel(n){level=(n+keys.length)%keys.length;render(index)}
   names.forEach((name,n)=>{
     const button=make('button',name);
     button.append(make('b',''));button.onclick=()=>selectLevel(n);
     levels.append(button);
   });
   const pause=()=>{clearInterval(timer);timer=null;play.textContent='▶ Odtwórz';play.setAttribute('aria-pressed','false')};
   function clearTransition(){
     previous?.remove();previous=null;
     for(const animation of canvas.getAnimations())animation.cancel();
   }
   function render(i,blend=true){
     if(!frames||closed)return;
     index=(i+frames.length)%frames.length;
     const {time,cells}=frames[index],c=cells[middle];
     const field=keys[level];
     clearTransition();
     if(blend&&!canvas.hidden&&!reduced.matches&&(!rain||cells.some(v=>v[field]>0))){
       const ghost=canvas.cloneNode(false);previous=ghost;ghost.className='skyPrevious';
       ghost.getContext('2d').drawImage(canvas,0,0);canvas.before(ghost);
       ghost.animate([{opacity:1},{opacity:0}],{duration:570,fill:'forwards'}).onfinish=()=>ghost.remove();
       canvas.animate([{opacity:0},{opacity:1}],{duration:570});
     }
     if(rain)window.paintRain(canvas,cells,index,field);
     else window.paintClouds(canvas,!level?cells:cells.map(v=>({cover:v[field],low:0,mid:0,high:0,[field]:v[field]})),index);
     canvas.hidden=center.hidden=levels.hidden=false;
     title.textContent=name+' · '+(rain||level?names[level]:'Chmury');subtitle.textContent='Prognoza '+when(time);
     center.textContent=value(c,level);
     $('.skyBar small').textContent='Open-Meteo · odczyt '+fmt.format(memory.fetched)+' · kontury '+(field==='mm'?'0,1 / 1 / 3 mm':'25 / 60 / 85%')+' · obszary poglądowe';
     Array.from(levels.children).forEach((b,j)=>{
       b.lastChild.textContent=value(c,j);b.setAttribute('aria-pressed',String(j===level));
     });
     Array.from(hours.children).forEach((b,j)=>{
       const frame=frames[j];
       b.setAttribute('aria-pressed',String(j===index));b.lastChild.textContent=value(frame.cells[middle],level,true);
       b.setAttribute('aria-label',when(frame.time)+' · '+names[level]+' '+value(frame.cells[middle],level));
     });
   }
   function backToNow(){
     pause();render(0,false);
   }
   function toggle(){
     if(closed||!frames||document.hidden)return;
     if(timer!==null){backToNow();return}
     if(index!==0)render(0,false);
     play.textContent='Teraz';play.setAttribute('aria-pressed','true');
     timer=setInterval(()=>{
       if(closed||document.hidden){pause();return}
       if(index+1===frames.length){backToNow();return}
       render(index+1);
     },1400);
   }
   play.onclick=toggle;
   const fresh=()=>memory&&memory.key===key&&Date.now()-memory.fetched>=0&&Date.now()-memory.fetched<20*60000&&memory.frames[0].time===Math.floor(Date.now()/hour)*hour;
   async function load(){
     if(closed||busy||document.hidden)return;
     busy=true;clearTimeout(refresh);pause();
     const request=ctrl=new AbortController();
     timeout=setTimeout(()=>request.abort(),10500);
     try{
       if(!fresh()){
         const yy=[],xx=[];
         for(let j=0;j<side;j++)for(let i=0;i<side;i++){
           yy.push((lat+dy*(1-2*j/(side-1))).toFixed(3));
           xx.push((lon+dx*(2*i/(side-1)-1)).toFixed(3));
         }
         const q=new URLSearchParams({latitude:yy.join(','),longitude:xx.join(','),hourly:fields.join(','),forecast_hours:rain?'8':'7',timeformat:'unixtime',timezone:'GMT'});
         const response=await fetch('https://api.open-meteo.com/v1/forecast?'+q,{signal:request.signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
         if(!response.ok)throw Error('Brak danych');
         const results=series(await response.json(),rain);
         if(closed||request.signal.aborted)return;
         memory={key,frames:results,fetched:Date.now()};cache.set(mode,memory);
       }
       if(document.hidden)return;
       frames=memory.frames;hours.replaceChildren();status.hidden=true;play.hidden=false;
       frames.forEach(({time},i)=>{
         const b=make('button',tv?(i===0?'Teraz':fmt.format(time)):fmt.format(time).slice(0,2));b.append(make('span',''));
         b.onclick=()=>{pause();render(i,false)};hours.append(b);
       });
       render(0,false);
       if(first){first=false;toggle()}
     }catch{
       if(closed)return;
       pause();clearTransition();frames=null;hours.replaceChildren();play.hidden=levels.hidden=canvas.hidden=center.hidden=true;
       title.textContent=name;subtitle.textContent=model;
       $('.skyBar small').textContent='Open-Meteo · brak nowych danych';
       status.hidden=false;status.textContent=rain?'Brak prognozy opadów. Możesz włączyć Windy.':'Brak prognozy chmur. Możesz włączyć widok satelitarny.';
       const again=make('button','Ponów');again.onclick=load;status.append(again);
     }finally{
       clearTimeout(timeout);busy=false;
       if(!closed&&!document.hidden)refresh=setTimeout(load,frames?Math.min(hour-Date.now()%hour+1500,Math.max(5000,1200000-(Date.now()-memory.fetched)+1000)):300000);
     }
   }
   function visibility(){
     if(document.hidden){pause();clearTransition();clearTimeout(refresh)}
     else if(!closed)load();
   }
   document.addEventListener('visibilitychange',visibility);
   window.neonSky={mode,repaint(){render(index,false)},key(k){
     if(k==='Left'||k==='Right'){pause();render(index+(k==='Right'?1:-1),false);return true}
     if(k==='Up'||k==='Down'){selectLevel(level+(k==='Up'?1:-1));return true}
     if(k==='A'){if(frames)toggle();else load();return true}
     if(k==='X'){satellite();return true}
     return false;
   },stop(){
     closed=true;ctrl?.abort();pause();clearTransition();clearTimeout(refresh);clearTimeout(timeout);
     document.removeEventListener('visibilitychange',visibility);
     restore?.();window.neonSky=null;
   }};
   load();
 };
})();
