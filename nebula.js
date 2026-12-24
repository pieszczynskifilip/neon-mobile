// Rysunkowa warstwa prognozy. Dane sterują gęstością i piętrem, kształty są umowne.
(()=>{
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x));
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const glyphs=[
   'M-48 5 C-55 -4 -47 -12 -38 -11 C-39 -19 -31 -24 -22 -21 C-13 -44 15 -41 18 -20 C28 -26 39 -19 38 -10 C53 -11 55 6 42 8 C28 11 22 7 11 10 Q-1 16 -14 10 C-22 8 -40 13 -48 5Z',
   'M-49 3 C-53 -5 -44 -14 -34 -10 C-33 -25 -19 -30 -8 -23 C0 -42 25 -39 27 -17 Q40 -17 40 -7 C55 -7 53 6 41 8 Q27 13 17 10 Q7 15 -2 9 C-19 10 -42 14 -49 3Z',
   'M-47 6 C-54 -1 -48 -10 -40 -9 Q-40 -17 -28 -15 C-28 -38 -3 -42 7 -25 C16 -30 29 -23 29 -14 Q40 -18 41 -8 C52 -7 55 5 43 7 Q34 11 27 9 C16 8 -1 16 -15 10 Q-40 12 -47 6Z'
 ].map(s=>new Path2D(s));
 const highlights=[
   'M-36 -13 Q-33 -22 -22 -18 M-19 -22 Q-12 -38 3 -32 M22 -17 Q30 -21 34 -14',
   'M-30 -12 Q-24 -27 -9 -19 M-4 -24 Q5 -38 19 -28',
   'M-24 -17 Q-23 -34 -7 -31 M-1 -29 L1 -27 M9 -21 Q19 -26 25 -16'
 ].map(s=>new Path2D(s));
 const shade=new Path2D('M-54 -2 Q-42 6 -33 0 C-27 4 -14 1 -11 -7 Q-9 -1 3 -2 Q13 -3 13 -13 Q17 -6 25 -10 Q31 -14 28 -23 L60 -25 L60 22 L-55 22Z');
 const foot=new Path2D('M-53 3 Q-45 9 -34 4 C-21 7 -20 2 -12 3 Q-10 8 -1 7 Q6 7 13 2 Q24 4 30 -2 Q35 5 43 -2 Q50 -5 43 -15 L59 -11 L59 18 L-54 18Z');
 const flick=new Path2D('M-24 -8 C-18 -14 -10 -13 -7 -8 M-8 -8 Q-1 -13 3 -9 M34 1 Q41 -4 44 0');
 const swoosh=new Path2D('M-54 12 Q-45 10 -28 13 M26 14 Q48 11 54 14 M-38 17 L-22 17');
 function puff(c,x,y,width,stretch,variant,side,alpha,high){
   c.save();c.translate(x,y);c.scale(side*width/100,width*stretch/100);
   c.lineCap=c.lineJoin='round';
   const g=glyphs[variant],ink=(path,color,size)=>{
     c.strokeStyle=color;c.lineWidth=size;c.stroke(path);
   };
   c.globalAlpha=alpha*.48;c.fillStyle='#06152b';c.translate(1,4);c.fill(g);c.translate(-1,-4);
   c.globalAlpha=alpha;ink(g,'#0d344c',3.3);
   c.save();c.clip(g);
   const upper=c.createLinearGradient(-7,-33,1,13);
   upper.addColorStop(0,high?'#ffeed1':'#fff7dd');upper.addColorStop(.38,'#dffbff');
   upper.addColorStop(1,high?'#929cda':'#72bada');
   c.fillStyle=upper;c.fillRect(-56,-46,112,65);
   c.fillStyle=high?'#91a7df':'#79c4e1';c.fill(shade);
   c.fillStyle=high?'#6777b4':'#4379a7';c.fill(foot);
   ink(flick,'#85c4dc',1.25);
   ink(g,'#b1fdff',2.4);
   ink(highlights[variant],'#fff9e8',2.25);
   c.restore();
   ink(g,'#155477',.78);
   ink(swoosh,high?'#b1bcf4':'#8de6ed',1.36);
   c.restore();
 }
 function star(c,x,y,r){
   c.save();c.translate(x,y);c.scale(r,r);
   c.beginPath();c.moveTo(0,-1.45);c.quadraticCurveTo(.1,-.12,1,0);c.quadraticCurveTo(.1,.12,0,1.45);
   c.quadraticCurveTo(-.1,.12,-1,0);c.quadraticCurveTo(-.1,-.12,0,-1.45);
   c.fillStyle='#ffeab0';c.fill();c.restore();
 }
 // Krople i barwy pokazują interpolowaną prognozę godzinową.
 const droplet=new Path2D('M0 -21 C-3 -12 -15 -3 -15 5 C-15 24 15 24 15 5 C15 -3 3 -12 0 -21 Z');
 const glint=new Path2D('M-3 -9 Q-11 0 -10 6 M-8 10 L-7 11');
 const rim=new Path2D('M-5 15 Q9 18 12 6');
 function drop(c,x,y,size){
   c.save();c.translate(x,y);c.scale(size,size);c.rotate(.19);
   c.lineJoin=c.lineCap='round';
   c.fillStyle='#061d3a9c';c.translate(1,3);c.fill(droplet);c.translate(-1,-3);
   c.strokeStyle='#05233e';c.lineWidth=5;c.stroke(droplet);
   const g=c.createLinearGradient(-7,-12,8,17);
   g.addColorStop(0,'#acfaff');g.addColorStop(.4,'#37d5fb');
   g.addColorStop(.77,'#187ad6');g.addColorStop(1,'#153e92');
   c.fillStyle=g;c.fill(droplet);
   c.lineWidth=1.6;c.strokeStyle='#b5ffff';c.stroke(droplet);
   c.lineWidth=2.6;c.strokeStyle='#fff';c.stroke(glint);
   c.lineWidth=1.6;c.strokeStyle='#52f5ee';c.stroke(rim);
   c.restore();
 }
 // Interpolacja Hermite'a z ograniczonymi stycznymi. Wartości między
 // sąsiednimi węzłami pozostają w ich zakresie, bez sztucznych maksimów.
 function curve(row,start,u){
   const i=Math.min(3,Math.floor(u)),t=u-i,k=start+i;
   const a=row[k]-row[k-(i?1:0)],b=row[k+1]-row[k],d=row[k+(i<3?2:1)]-row[k+1];
   const m=a*b>0?2*a*b/(a+b):0,n=b*d>0?2*b*d/(b+d):0;
   return row[k]+t*(m+t*(3*b-2*m-n+t*(m+n-2*b)));
 }
 function surface(grid,key,w,h){
   const values=grid.map(v=>v[key]);
   if(values.length!==25||!values.every(v=>Number.isFinite(v)&&v>=0&&(key==='mm'||v<=100)))throw Error('Brak wartości w siatce prognozy');
   const data=new Float32Array(w*h),col=new Float64Array(5);
   for(let x=0;x<w;x++){
     for(let row=0;row<5;row++)col[row]=curve(values,5*row,x*4/(w-1));
     for(let y=0;y<h;y++)data[y*w+x]=curve(col,0,y*4/(h-1));
   }
   return data;
 }
 const contours={mm:[.1,1,3],percent:[25,60,85]};
 function zones(canvas,c,grid,field){
   // Niewielka tekstura dla obszarów, rysunki bezpośrednio w rozdzielczości mapy.
   const w=canvas.width/canvas.height>1.5?449:321,h=w===449?257:321;
   const layer=canvas.ownerDocument.createElement('canvas');
   layer.width=w;layer.height=h;
   const ctx=layer.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data;
   const rain=field!=='cover',amount=field==='mm',limits=amount?contours.mm:contours.percent;
   const values=surface(grid,field,w,h);
   const mask=values.includes(0)?new Uint8ClampedArray(w*h):null;
   const at=(u,v)=>Math.round(clamp(v)*(h-1))*w+Math.round(clamp(u)*(w-1));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=y*w+x,k=i*4,val=values[i];
     const coverage=smooth(val*(amount?12:.18));
     if(mask)mask[i]=255*coverage;
     if(!coverage)continue;
     const level=amount?Math.sqrt(val/(val+1.6)):val/100;
     // Lokalny gradient pozwala zachować szerokość konturu przy różnej
     // intensywności zjawiska. Jednolite obszary pozostają bez obwódki.
     const du=values[i+(x<w-1?1:0)]-values[i-(x?1:0)];
     const dv=values[i+(y<h-1?w:0)]-values[i-(y?w:0)];
     const width=Math.sqrt(du*du+dv*dv);
     const delta=Math.min(Math.abs(val-limits[0]),Math.abs(val-limits[1]),Math.abs(val-limits[2]));
     const line=width>1e-6?smooth(1-delta/width)*smooth(width/(amount?.002:.22)):0;
     const band=(val>=limits[0])+(val>=limits[1])+(val>=limits[2]);
     if(rain){
       pixels[k]=20+90*smooth((level-.62)*2.8)+116*line;
       pixels[k+1]=105+156*level+76*line;
       pixels[k+2]=255-42*level+32*line;
       pixels[k+3]=(41+60*level+11*band+110*line)*coverage;
     }else{
       pixels[k]=72+108*level+93*line;
       pixels[k+1]=172+36*level+71*line;
       pixels[k+2]=255;
       pixels[k+3]=(54*level+10*band+153*line)*coverage;
     }
   }
   ctx.putImageData(image,0,0);c.drawImage(layer,0,0,canvas.width,canvas.height);
   return {
     sample:(x,y)=>values[at(x,y)],
     finish(){
       if(!mask)return;
       // Nie rozciągaj ikon na całkowicie pogodne bądź suche miejsca.
       for(let i=0;i<mask.length;i++)pixels[i*4+3]=mask[i];
       ctx.putImageData(image,0,0);
       c.save();c.globalCompositeOperation='destination-in';
       c.drawImage(layer,0,0,canvas.width,canvas.height);c.restore();
     }
   };
 }
 window.paintRain=(canvas,cells,phase=0,field='mm')=>{
   const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
   if(!c||!w||!h)return;
   c.clearRect(0,0,w,h);
   const grid=cells.flat();
   if(grid.length===25&&grid.every(v=>v[field]===0))return;
   const area=zones(canvas,c,grid,field);
   // Szansa opadu może być dodatnia nawet przy prognozie 0 mm.
   if(field==='probability'){area.finish();return}
   const positions=[[.11,.34],[.49,.28],[.86,.19],[.24,.55],[.76,.48],[.12,.82],[.52,.74],[.85,.80]];
   for(const [i,[u,v]] of positions.entries()){
     const x=Math.round((w-1)*u),y=Math.round((h-1)*v);
     const value=area.sample(u,v);
     const density=field==='mm'?Math.sqrt(value/(value+1.6)):value/100;
     if(density<.13)continue;
     const size=Math.min(w,h)*(.0009+.0008*density);
     drop(c,x,y+size*2*Math.sin(phase+i),size);
   }
   area.finish();
 };
 window.paintClouds=(canvas,cells,phase=0)=>{
   const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
   if(!c||!w||!h)return;
   const grid=cells.flat();
   c.clearRect(0,0,w,h);
   if(grid.length===25&&grid.every(v=>v.cover===0))return;
   const area=zones(canvas,c,grid,'cover');
   let seed=1274;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   const layers=['low','mid','high'].map(key=>grid.map(v=>v[key]));
   function sample(u,v,values){
     const col=[0,5,10,15,20].map(start=>curve(values,start,clamp(u)*4));
     return curve(col,0,clamp(v)*4)/100;
   }
   const cols=w/h>1.5?5:3,dx=w/cols,dy=h/4;
   c.save();
   for(let row=0;row<4;row++)for(let col=-1;col<=cols;col++){
     const x=(col+.32+.45*(row%2)+.34*(rand()-.5)+.042*phase)*dx;
     const y=(row+.67+.58*(rand()-.5)-.017*phase+(row===0?.19:row===3?-.20:0))*dy;
     const amount=area.sample(x/w,y/h)/100;
     const [low,mid,hi]=layers.map(values=>sample(x/w,y/h,values));
     const airy=hi/(low+mid+hi+.01);
     const presence=smooth((amount-.67*rand()+.04)/.28)*smooth(amount*14);
     const width=dx*(.37+.49*rand())*(.63+.37*Math.sqrt(amount));
     const variant=Math.floor(rand()*3),side=rand()<.38?-1:1;
     const aspect=(.77+.24*rand())*(1-.5*airy);
     const small=rand(),gleam=rand();
     if(!presence)continue;
     puff(c,x,y,width,aspect,variant,side,presence*(.84-.18*airy),airy>.56);
     if(small>.38)puff(c,x-.39*dx,y+.32*dy,width*.38,.59,2,-side,presence*.52,airy>.56);
     if(gleam>.38){
       c.globalAlpha=presence*.93;
       star(c,x+.34*width,y-.25*width*aspect,width*.037);
       if(gleam>.7)star(c,x+.40*width,y-.34*width*aspect,width*.018);
     }
   }
   c.restore();
   area.finish();
 };
})();
