const CACHE = 'neon-mobile-v3.6.0';
const ROOT = new URL('./', self.location.href);
const FILES = ['index.html','trening.html','cytadela.webp','rdzen.webp','manifest.json','icon-192.png','icon-512.png','version.json','status.json','market-intel.json','prasa.js','prasa.css','tematy.js'];
FILES.push('droga.js','droga.css','miasto.js','miasto.css','chmury.js','nebula.js','fare.js');
const key = file => new URL(file,ROOT).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(f=>new Request(key(f), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for (const k of await caches.keys()) {
      if (/^neon-mobile-v\d+\.\d+\.\d+$/.test(k) && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  const file=url.pathname.slice(ROOT.pathname.length)||'index.html';
  if(!FILES.includes(file))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const saved=()=>cache.match(key(file));
    if(/\.(png|webp)$/.test(file)){ const hit=await saved(); if(hit)return hit; }
    try{
      const response=await fetch(req,{cache:'no-store'});
      if(!response.ok)throw Error('offline');
      if(file.endsWith('.json'))await response.clone().json();
      try{await cache.put(key(file),response.clone())}catch{}
      return response;
    }catch{
      return (await saved()) || new Response('Brak pliku offline',{status:503});
    }
  })());
});
self.addEventListener('message',e=>{
  if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting());
});
