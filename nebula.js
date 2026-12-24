// Wizualizacja siatki prognozy. Faktura i oświetlenie są ilustracyjne.
(() => {
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  const mix=(a,b,t)=>a+(b-a)*t;

  // Stałe ziarno zachowuje ciągłość między godzinami i rozmiarami ekranu.
  let lattice;
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    const a=i&255,b=(i+1)&255,top=(j&255)<<8,bottom=((j+1)&255)<<8;
    const fx=smooth(x-i),fy=smooth(y-j);
    return mix(mix(lattice[top+a],lattice[top+b],fx),mix(lattice[bottom+a],lattice[bottom+b],fx),fy);
  }
  function sample(field,i,x,y){
    return mix(mix(field[i],field[i+1],x),mix(field[i+3],field[i+4],x),y);
  }
  window.paintClouds=(canvas,cells,phase=0)=>{
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
    if(!ctx||!w||!h)return;
    const grid=cells.flat();
    const channel=key=>grid.map(c=>clamp((c?.[key]||0)/100));
    const cover=channel('cover'),low=channel('low'),mid=channel('mid'),high=channel('high');
    const frame=ctx.createImageData(w,h),pixels=frame.data;
    if(!cover.some(Boolean)){ctx.putImageData(frame,0,0);return}
    if(!lattice){
      lattice=new Float32Array(65536);
      let n=34567;
      for(let i=0;i<lattice.length;i++){
        n=(Math.imul(n,1664525)+1013904223)>>>0;
        lattice[i]=n/2147483648-1;
      }
    }

    // Dolne piętro tworzy kłęby, a górne delikatne włókna. Skalę wyznacza siatka,
    // dzięki czemu mapa i jej miniatura pokazują te same pasma.
    const relief=new Float32Array(w*h),alpha=new Float32Array(w*h);
    const sx=1/Math.max(1,w-1),sy=1/Math.max(1,h-1);
    for(let y=0;y<h;y++){
      const ny=y*sy,row=ny>=.5?1:0,fy=2*ny-row;
      for(let x=0;x<w;x++){
        const nx=x*sx,col=nx>=.5?1:0,fx=2*nx-col,i=3*row+col,p=y*w+x;
        const amount=sample(cover,i,fx,fy);
        if(amount<=0)continue;
        const l=sample(low,i,fx,fy),m=sample(mid,i,fx,fy),a=sample(high,i,fx,fy);
        const veil=a/(a+m+1.4*l+.05);
        const u=(nx-.43*ny)*6-.12*phase,v=(.43*nx+ny)*5+.025*phase;
        const dx=noise(u*.71,v*.73)+.21*noise(u*2.9+33,v*2.9);
        const dy=noise(u*.85+88,v*.71)+.23*noise(u*2.7,v*2.7+51);
        const r=(u+.32*dx)*(1-.59*veil),s=(v+.28*dy)*(1.2+veil);
        const front=noise(r,s)+.63*noise(1.7*s-1.3*r,1.7*r+1.3*s);
        const tuft=noise(4.4*r,4.4*s)+.58*noise(7*r+5*s,7*s-5*r);
        const fine=noise(10*r+7*u,10*s+7*v)+.62*noise(30*v+4*s,30*u+4*r);
        const texture=.39*front+.23*tuft+.13*fine-.035;
        const mask=smooth(clamp(.5+(amount-.5+texture)*2.5));
        const volume=clamp(.53+.33*texture+.18*tuft+.07*fine+.09*l);
        relief[p]=volume*mask;
        alpha[p]=mask*Math.min(1,amount*8)*(.20+.34*volume)*(1-.36*veil);
      }
    }

    // Różnice wysokości na dwóch skalach podkreślają nasłonecznione krawędzie.
    const step=Math.max(1,Math.round(w/150));
    for(let y=0;y<h;y++){
      const prev=Math.max(0,y-1)*w,next=Math.min(h-1,y+1)*w;
      const back=Math.max(0,y-step)*w;
      for(let x=0;x<w;x++){
        const p=y*w+x,t=4*p;
        if(!alpha[p])continue;
        const z=relief[p],du=relief[next+Math.min(x+1,w-1)]-relief[prev+Math.max(0,x-1)];
        const slope=z-relief[back+Math.max(0,x-step)];
        const light=clamp(.23+.62*z+.48*du+.55*slope);
        pixels[t]=75+183*light;
        pixels[t+1]=123+132*light;
        pixels[t+2]=168+102*light;
        pixels[t+3]=255*Math.min(.55,alpha[p]*(.77+.38*light));
      }
    }
    ctx.putImageData(frame,0,0);
  };
})();
