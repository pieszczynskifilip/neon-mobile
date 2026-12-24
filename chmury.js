// Godzinowa prognoza zachmurzenia w dziewięciu punktach. Wysyłamy tylko zaokrągloną okolicę.
(()=>{
 'use strict';
 const fields=['cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high'];
 const hour=3600000,fmt=new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const stamp=ms=>new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',day:'2-digit',month:'2-digit'}).format(ms)+' · '+fmt.format(ms);
 const make=(tag,label,cls)=>{let b=document.createElement(tag);b.textContent=label;if(cls)b.className=cls;return b};
 const mercator=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;
 let memory=null;
 function series(points){
   if(!Array.isArray(points)||points.length!==9)throw Error('Siatka');
   return Array.from({length:7},(_,i)=>{
     const time=points[0]?.hourly?.time?.[i]*1000;
     if(!Number.isFinite(time)||time!==Math.floor(Date.now()/hour)*hour+i*hour)throw Error('Czas modelu');
     const cells=points.map(({hourly:h})=>{
       const [cover,low,mid,high]=fields.map(k=>h[k]?.[i]);
       if(h.time[i]*1000!==time||![cover,low,mid,high].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Brak prognozy');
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
 window.neonSkyStart=(city,atlas,heading,satellite)=>{
   const round=v=>Math.round(v*100)/100,lat=round(city.lat),lon=round(city.lon);
   const tv=!!window.neonSkyMap,dx=tv ? .34 : .19,dy=.12;
   const key=[lat,lon,dx,dy].join(',');
   const real=make('button','Satelita');real.id='realSky';real.onclick=satellite;
   heading.insertBefore(real,heading.lastChild);
   const root=make('div','');root.id='cloudView';atlas.append(root);
   root.innerHTML='<div class="skyWorld"><canvas class="cloudPaint" width="720" height="720" hidden></canvas>'+
     '<div class="cloudStamp"><b></b><small></small></div><div class="skyCenter" hidden></div>'+
     '<div class="cloudMessage" role="status">Pobieram prognozę…</div></div>'+
     '<div class="skyLevels" hidden></div><div id="cloudHours"></div>'+
     '<div class="skyBar"><button id="cloudPlay" hidden>▶ Odtwórz</button><small></small></div>';
   const $=s=>root.querySelector(s),world=$('.skyWorld'),canvas=$('canvas'),status=$('.cloudMessage'),hours=$('#cloudHours'),play=$('#cloudPlay'),levels=$('.skyLevels');
   const title=$('.cloudStamp b'),subtitle=$('.cloudStamp small'),center=$('.skyCenter');
   const name=city.name==='Moja okolica'?'Okolica':city.name;
   title.textContent=name;subtitle.textContent='Model zachmurzenia';
   if(tv){canvas.width=1680;canvas.height=932}
   const params={lat,lon,dx,dy};
   const restore=window.neonSkyMap?.(world,params);
   if(!restore)mobileMap(world,lat,lon,dx,dy);
   let closed=false,timer,refresh,ctrl,frames,index=0,busy=false,level=0,previous;
   const keys=['cover','low','mid','high'],names=['Razem','Niskie','Średnie','Wysokie'];
   const reduced=matchMedia('(prefers-reduced-motion: reduce)');
   function selectLevel(n){level=(n+4)%4;render(index)}
   names.forEach((name,n)=>{
     const button=make('button',name);
     button.append(make('b',''));button.onclick=()=>selectLevel(n);
     levels.append(button);
   });
   const pause=()=>{clearInterval(timer);timer=null;play.textContent='▶ Odtwórz';play.setAttribute('aria-pressed','false')};
   function render(i){
     if(!frames||closed)return;
     index=(i+frames.length)%frames.length;
     const {time,cells}=frames[index],c=cells[4];
     const field=keys[level];
     previous?.remove();
     if(!canvas.hidden&&!reduced.matches){
       const ghost=canvas.cloneNode(false);previous=ghost;ghost.className='skyPrevious';
       ghost.getContext('2d').drawImage(canvas,0,0);canvas.before(ghost);
       ghost.animate([{opacity:1},{opacity:0}],{duration:570,fill:'forwards'}).onfinish=()=>ghost.remove();
       canvas.animate([{opacity:0},{opacity:1}],{duration:570});
     }
     window.paintClouds(canvas,!level?cells:cells.map(v=>({cover:v[field],[field]:v[field]})),index);
     canvas.hidden=center.hidden=levels.hidden=false;
     title.textContent=name+' · '+(level?names[level]:'Chmury');subtitle.textContent='Prognoza '+stamp(time);
     center.textContent=c[field]+'%';
     Array.from(levels.children).forEach((b,j)=>{
       b.lastChild.textContent=c[keys[j]]+'%';b.setAttribute('aria-pressed',String(j===level));
     });
     Array.from(hours.children).forEach((b,j)=>{
       b.setAttribute('aria-pressed',String(j===index));b.lastChild.textContent=frames[j].cells[4][field]+'%';
       b.setAttribute('aria-label',stamp(frames[j].time)+' · '+names[level]+' '+b.lastChild.textContent);
     });
   }
   function toggle(){
     if(!frames||document.hidden)return;
     if(timer){pause();return}
     play.textContent='Ⅱ Pauza';play.setAttribute('aria-pressed','true');
     render(index+1);timer=setInterval(()=>render(index+1),1800);
   }
   play.onclick=toggle;
   const fresh=()=>memory&&memory.key===key&&Date.now()-memory.fetched>=0&&Date.now()-memory.fetched<20*60000&&memory.frames[0].time===Math.floor(Date.now()/hour)*hour;
   async function load(){
     if(closed||busy||document.hidden)return;
     busy=true;clearTimeout(refresh);pause();
     const request=ctrl=new AbortController(),timeout=setTimeout(()=>request.abort(),10500);
     try{
       if(!fresh()){
         const yy=[],xx=[];
         for(const y of [dy,0,-dy])for(const x of [-dx,0,dx]){yy.push(round(lat+y));xx.push(round(lon+x))}
         const q=new URLSearchParams({latitude:yy.join(','),longitude:xx.join(','),hourly:fields.join(','),forecast_hours:'7',timeformat:'unixtime',timezone:'GMT'});
         const response=await fetch('https://api.open-meteo.com/v1/forecast?'+q,{signal:request.signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
         if(!response.ok)throw Error('Brak danych');
         const results=series(await response.json());
         if(closed||request.signal.aborted)return;
         memory={key,frames:results,fetched:Date.now()};
       }
       frames=memory.frames;hours.replaceChildren();status.hidden=true;play.hidden=false;
       frames.forEach(({time},i)=>{
         const b=make('button',fmt.format(time).slice(0,2));b.append(make('span',''));
         b.onclick=()=>{pause();render(i)};hours.append(b);
       });
       $('.skyBar small').textContent='Open-Meteo · odczyt '+fmt.format(memory.fetched)+' · kształty poglądowe';
       render(0);
     }catch{
       if(closed)return;
       frames=null;hours.replaceChildren();play.hidden=levels.hidden=canvas.hidden=center.hidden=true;
       title.textContent=name;subtitle.textContent='Model zachmurzenia';
       $('.skyBar small').textContent='Open-Meteo · brak nowych danych';
       status.hidden=false;status.textContent='Brak prognozy chmur. Możesz włączyć widok satelitarny.';
       const again=make('button','Ponów');again.onclick=load;status.append(again);
     }finally{
       clearTimeout(timeout);busy=false;
       if(!closed&&!document.hidden)refresh=setTimeout(load,frames?Math.min(hour-Date.now()%hour+1500,Math.max(5000,1200000-(Date.now()-memory.fetched)+1000)):300000);
     }
   }
   function visibility(){
     if(document.hidden){pause();clearTimeout(refresh)}
     else if(!closed)load();
   }
   document.addEventListener('visibilitychange',visibility);
   window.neonSky={key(k){
     if(k==='Left'||k==='Right'){pause();render(index+(k==='Right'?1:-1));return true}
     if(k==='Up'||k==='Down'){selectLevel(level+(k==='Up'?1:-1));return true}
     if(k==='A'){if(frames)toggle();else load();return true}
     if(k==='X'){satellite();return true}
     return false;
   },stop(){
     closed=true;ctrl?.abort();pause();clearTimeout(refresh);document.removeEventListener('visibilitychange',visibility);
     restore?.();window.neonSky=null;
   }};
   load();
 };
})();
