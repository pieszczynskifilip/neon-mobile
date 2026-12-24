// Pole godzinowej prognozy z 25 punktów. Symbole opisują obszary pola.
(()=>{
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x));
 const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
 const contours={mm:[.1,1,3],percent:[25,60,85]};
 // Lokalna interpolacja Sheparda. Kołowy zasięg wag, najwyżej 9 sąsiadów.
 // W węzłach zachowujemy próbkę, poza nimi dodatnie wagi nie tworzą nowych ekstremów.
 function surface(values,w,h){
   const data=new Float32Array(w*h);
   for(let y=0;y<h;y++){
     const v=4*y/(h-1),row=Math.round(v),j=Math.min(3,Math.floor(v)),fy=v-j;
     for(let x=0;x<w;x++){
       const u=4*x/(w-1),col=Math.round(u),i=Math.min(3,Math.floor(u)),fx=u-i;
       const k=j*5+i,p=y*w+x;
       if(fx%1===0&&fy%1===0){data[p]=values[row*5+col];continue}
       const local=(values[k]*(1-fx)+values[k+1]*fx)*(1-fy)+(values[k+5]*(1-fx)+values[k+6]*fx)*fy;
       if(!local)continue;
       let sum=0,total=0;
       for(let r=Math.max(0,row-1);r<=Math.min(4,row+1);r++){
         const dy=v-r;
         for(let q=Math.max(0,col-1);q<=Math.min(4,col+1);q++){
           const dx=u-q,d=dx*dx+dy*dy;
           if(d>=2.25)continue;
           const t=2.25-d,weight=t*t/d;
           sum+=values[5*r+q]*weight;total+=weight;
         }
       }
       // Nie przenoś zjawiska na sąsiednie pola z samymi zerami.
       const value=sum/total;
       data[p]=value>0?value*smooth(2*local/value):0;
     }
   }
   return data;
 }
 function zones(canvas,c,grid,field){
   // Mała tekstura interpolacji niezależnie od rozdzielczości wyjściowej.
   const w=canvas.width/canvas.height>1.5?449:321,h=w===449?257:321;
   const layer=canvas.ownerDocument.createElement('canvas');
   layer.width=w;layer.height=h;
   const ctx=layer.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data;
   const rain=field!=='cover',amount=field==='mm',limits=amount?contours.mm:contours.percent;
   const values=surface(grid,w,h);
   const mask=grid.includes(0)?new Uint8ClampedArray(w*h):null;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=y*w+x,k=i*4,val=values[i];
     if(!val)continue;
     const coverage=smooth(val*(amount?16:.16));
     if(mask)mask[i]=255*coverage;
     const level=amount?Math.sqrt(val/(val+1.25)):val/100;
     // Izolinie o stałej grubości względem lokalnego spadku. Bez pasm
     // progowych ani ramki na jednolitym polu równym wartości progu.
     const du=values[i+(x<w-1?1:0)]-values[i-(x?1:0)];
     const dv=values[i+(y<h-1?w:0)]-values[i-(y?w:0)];
     const width=Math.sqrt(du*du+dv*dv);
     const delta=Math.min(Math.abs(val-limits[0]),Math.abs(val-limits[1]),Math.abs(val-limits[2]));
     const edge=width>1e-6?smooth(1-delta/width)*smooth(width/(amount?.003:.3)):0;
     const line=edge*edge,glow=edge-line;
     if(rain){
       const violet=smooth((level-.29)*1.48);
       pixels[k]=25+117*violet+101*line;
       pixels[k+1]=160-64*violet+84*line+51*glow;
       pixels[k+2]=239+16*level+21*edge;
       pixels[k+3]=(34+133*level+68*line+39*glow)*coverage;
     }else{
       pixels[k]=28+116*smooth(level)+116*line;
       pixels[k+1]=136+70*level+82*edge;
       pixels[k+2]=202+46*level+53*edge;
       pixels[k+3]=(17+113*level+96*line+39*glow)*coverage;
     }
   }
   ctx.putImageData(image,0,0);c.drawImage(layer,0,0,canvas.width,canvas.height);
   return {
     sample:(u,v)=>values[Math.round(clamp(v)*(h-1))*w+Math.round(clamp(u)*(w-1))],
     finish(){
       if(!mask)return;
       // Przytnij także smugi i znaki, które mogłyby wystawać poza prognozę.
       for(let i=0;i<mask.length;i++)pixels[i*4+3]=mask[i];
       ctx.putImageData(image,0,0);
       c.save();c.globalCompositeOperation='destination-in';
       c.drawImage(layer,0,0,canvas.width,canvas.height);c.restore();
     }
   };
 }
 const outline=new Path2D('M-10 7 H-18 L-23 2 V-4 L-18 -9 H-12 L-5 -16 H5 L12 -9 V-6 H18 L23 -1 V3 L19 7 H13');
 const base=new Path2D('M-10 7 H9 M-20 13 H-4 M0 13 H7');
 const rainBars=new Path2D('M-7 4 L-13 15 M1 4 L-7 19 M9 4 L3 15');
 function symbol(c,x,y,scale,rain){
   c.save();c.translate(x,y);c.scale(scale,scale);
   c.lineJoin='miter';c.lineCap='butt';
   const accent=rain?rainBars:base;
   c.strokeStyle='rgba(4,20,45,.8)';c.lineWidth=5;
   c.stroke(outline);c.stroke(accent);
   c.strokeStyle='#f0feff';c.lineWidth=2.2;c.stroke(outline);
   c.strokeStyle=rain?'#96deff':'#7efafd';c.lineWidth=2.3;c.stroke(accent);
   c.restore();
 }
 function marks(c,w,h,sample,rain,view){
   const {x=0,y=0,du=1,dv=1}=view||{};
   const aspect=w*du/(h*dv),scale=Math.min(w*du,h*dv)/475,placed=[];
   // Odstęp dobieramy w pikselach. Pierwszeństwo mają silniejsze obszary.
   // Zostaw miejsce na znacznik centrum i nagłówek.
   const candidates=[];
   for(let j=3;j<=17;j++)for(let i=2;i<=18;i++){
     const u=i/20,v=j/20;
     if((v<.31&&u<.4)||Math.hypot((u-.5)*aspect,v-.5)<.153)continue;
     const value=sample(x+u*du,y+v*dv);
     if(value<(rain?.06:12))continue;
     const level=rain?Math.sqrt(value/(value+1.25)):value/100;
     const inset=Math.min(u,1-u,v,1-v);
     candidates.push({u,v,score:level*(.8+.2*smooth(inset/.28))});
   }
   for(let n=0;n<(aspect>1.5?5:3);n++){
     let best,score=0;
     for(const a of candidates){
       let distance=1;
       for(const b of placed)distance=Math.min(distance,Math.hypot((a.u-b.u)*aspect,a.v-b.v));
       const merit=a.score*smooth((distance-.35)/.31);
       if(merit>score){best=a;score=merit}
     }
     if(!best||score<.04)break;
     placed.push(best);symbol(c,(x+best.u*du)*w,(y+best.v*dv)*h,scale,rain);
   }
 }
 function streaks(c,w,h,sample){
   // Stały układ kresek. Gęstość i długość zależą wyłącznie od ilości opadu.
   let seed=1274;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   const scale=Math.min(w,h)/720;
   c.save();c.lineWidth=1.5*scale;c.strokeStyle='#c0f6ff';
   c.beginPath();
   for(let i=0;i<450*w/h;i++){
     const u=rand(),v=rand(),value=sample(u,v),density=Math.sqrt(value/(value+1.25));
     const chance=rand(),length=(6+rand()*9)*scale*(.6+density);
     if(value<.05||chance>density)continue;
     c.moveTo(u*w,v*h);c.lineTo(u*w-length*.53,v*h+length);
   }
   c.globalAlpha=.48;c.stroke();c.restore();
 }
 function paint(canvas,cells,field){
   const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
   if(!c||!w||!h)return;
   c.clearRect(0,0,w,h);
   const grid=cells.flat().map(cell=>cell[field]);
   if(grid.length!==25||!grid.every(v=>Number.isFinite(v)&&v>=0&&(field==='mm'||v<=100)))throw Error('Brak wartości w siatce prognozy');
   if(!grid.some(Boolean))return;
   const area=zones(canvas,c,grid,field);
   // Prawdopodobieństwo to osobna warstwa, bez oznaczeń ilości opadu.
   if(field==='probability')return;
   if(field==='mm')streaks(c,w,h,area.sample);
   marks(c,w,h,area.sample,field==='mm',canvas.skyViewport);
   area.finish();
 }
 window.paintRain=(canvas,cells,phase=0,field='mm')=>paint(canvas,cells,field);
 window.paintClouds=(canvas,cells,phase=0)=>paint(canvas,cells,'cover');
})();
