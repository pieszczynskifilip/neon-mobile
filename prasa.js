// Publiczne nagłówki RSS. Ustawienia i historia czytania pozostają w tej przeglądarce.
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const el=(name,cls,value)=>{
    const x=document.createElement(name);
    if(cls)x.className=cls;
    if(value!=null)x.textContent=value;
    return x;
  };
  const display=(id,v)=>{get(id).textContent=v};
  const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('neon_press_'+k))??fallback}catch{return fallback}};
  const save=(k,v)=>{try{localStorage.setItem('neon_press_'+k,JSON.stringify(v))}catch{}};
  const base='https://raw.githubusercontent.com/pieszczynskifilip/neon-mobile/prasowka/feed.json';
  const backup='https://api.github.com/repos/pieszczynskifilip/neon-mobile/contents/feed.json?ref=prasowka';
  const H=3600000, now=()=>Date.now();
  const topics={all:'Ważne',market:'Giełda',world:'Geopolityka',macro:'Makro'};
  const publishers={'Bankier.pl':'bankier.pl','Polsat News':'polsatnews.pl','RMF24':'rmf24.pl','CNBC':'cnbc.com','Fed':'federalreserve.gov'};
  const interests=[
    ['tech','Nasdaq i chipy',/nasdaq|us100|ndx|qqq|sox|nvid|chip|półprzew|semiconductor|\bai\b|tsmc|asml|big tech|microsoft|broadcom|alphabet|google|amazon|apple|meta platforms|tesla|palantir|oracle|data center|centrum danych/i,22],
    ['rates','Fed i obligacje',/\bfed\b|fomc|inflac|inflation|\bcpi\b|\bpce\b|rentowno|obligac|treasury|treasuries|bond yield|us10y|dxy|yield|dolar|dollar|st[oó]p procent|payroll|bezroboc|rynek pracy|rates/i,18],
    ['trade','Cła i konflikty',/iran|ormuz|israel|izrael|red sea|morze czerwone|opec|tajwan|taiwan|chin[ay]|pekin|beijing|chip export|middle east|bliski wsch|rosj|russia|ukrain|sankcj|sanction|tariff|trade truce|embarg|ceł|cła|handel/i,16],
    ['energy','Ropa i energia',/ropa|ropy|ropie|oil|crude|brent|wti|gas|gaz|opec|energia|energi[ai]|energy|electricity/i,13],
    ['poland','Polska i PLN',/\bgpw\b|\bwig|pln|złot(y|ego|emu|ówk)|nbp|\brpp\b|warszaw/i,8],
    ['gold','Złoto i srebro',/złot[oa]|srebr|gold|silver|xau|xag/i,8],
    ['crypto','BTC i ETH',/bitcoin|ethereum|crypto|krypto|\bbtc\b|\beth\b/i,6],
    ['agri','Kakao i zboża',/kakao|cocoa|wheat|zboż|pszenic|kukurydz|corn|usda/i,6]
  ];
  let prefs=read('prefs',null);
  if(!Array.isArray(prefs))prefs=interests.slice(0,4).map(x=>x[0]);
  let last=Number(read('last',0))||0,filter='all',focus='',onlyNew=false,recent=false,limit=6;
  let points=[],feed=null,direct=null,loading=false,error=false,checked=0;
  let expanded=new Set();
  const timePL=t=>new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}).format(t);
  const age=t=>{const m=Math.floor((now()-t)/60000);return m<1?'teraz':m<60?m+' min temu':m<1440?Math.floor(m/60)+' godz. temu':timePL(t)};
  const isNew=m=>!!last && m.time>last;
  const pressVisible=()=>!document.hidden&&get('view-market').classList.contains('active')&&get('market-news').classList.contains('active');
  function rememberVisible(){
    if(!pressVisible()||!points.length)return;
    const newest=Math.max(...points.map(t=>t.time));
    if(newest>(Number(read('last',0))||0))save('last',newest);
  }
  function clean(raw){
    if(!raw||!Number.isFinite(raw.generated)||raw.generated>now()+300000||!Array.isArray(raw.items))throw Error('format');
    const items=raw.items.slice(0,150).filter(a=>{
      try{
        const u=new URL(a.url);
        return Object.hasOwn(publishers,a.source)&&u.protocol==='https:'&&u.hostname.replace(/^www\./,'')===publishers[a.source]&&!u.password&&!u.username&&!u.port&&
          Number.isFinite(a.time)&&a.time<=now()&&a.time>now()-72*H&&typeof a.title==='string'&&a.title.length>0&&a.title.length<=400&&['market','world','macro'].includes(a.category);
      }catch{return false}
    });
    if(!items.length)throw Error('no feeds');
    return {generated:raw.generated,items,ok:[...new Set(items.map(i=>i.source))]};
  }
  function score(){
    const items=[...(direct?.items||[]),...(feed?.items||[])];
    const seen=new Set();
    points=NEONpress.rank(items.filter(m=>{
      if(now()-m.time>=72*H||seen.has(m.url))return false;
      seen.add(m.url);
      return true;
    })).map(m=>{
      const match=interests.filter(([id,,re])=>prefs.includes(id)&&re.test(m.title));
      const bonus=match.reduce((s,t)=>s+t[3],0);
      return {...m,why:match.map(t=>t[1]),score:m.score+Math.min(bonus,32)*Math.pow(.5,(now()-m.time)/(12*H))};
    }).sort((a,b)=>b.score-a.score||b.time-a.time);
  }
  function checkAgainst(m){
    const hits=t=>m.markets.some(x=>t.includes(x));
    if(/chip|sankcj|tariff|trade|handel|eksport|cł[ao]/i.test(m.title))return 'Czy znamy datę wejścia przepisów w życie i wyjątki? Same zapowiedzi mogą nie zmienić dostaw.';
    if(hits(['Obligacje','USD','Waluty']))return 'Porównaj ruch dolara z rentownością amerykańskich obligacji 10-letnich. Rozbieżność osłabia prostą interpretację.';
    if(hits(['Ropa','Gaz']))return 'Sprawdź, czy faktycznie zmalały dostawy i czy potwierdza to cena Brent. Sam konflikt nie przesądza o brakach.';
    if(hits(['Nasdaq','Technologia']))return 'Sprawdź SOX i Nasdaq‑100 względem szerokiego rynku. Ruch jednej spółki może nie objąć całego sektora.';
    if(hits(['BTC','ETH','Krypto']))return 'Sprawdź, czy podobnie zachowują się BTC i ETH, czy impuls dotyczy jednej platformy.';
    if(hits(['Złoto','Srebro']))return 'Sprawdź kierunek dolara i realnych rentowności w tym samym czasie.';
    if(m.category==='world')return 'Poszukaj drugiego niezależnego źródła i potwierdzonego wpływu na handel, transport lub dostawy.';
    return 'Sprawdź komunikat pierwotny i czas publikacji. Czy ruch zaczął się przed wiadomością?';
  }
  function link(item,cls,label){
    const a=el('a',cls,label);a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function card(m){
    const box=el('article','pressCard');
    const line=el('div','pressMeta');
    line.append(el('span','',m.source+' · '+topics[m.category]),el('time','',age(m.time)));
    if(isNew(m))line.prepend(el('b','pressDot','NOWE'));
    const title=link(m,'pressTitle',m.title);
    const tags=el('div','pressTags');
    m.markets.slice(0,4).forEach(t=>tags.append(el('span','',t)));
    const desc=el('p','pressImpact',m.impact);
    const details=el('details','detailPress');
    details.append(el('summary','',m.why.length?'Dlaczego widzę ten temat?':'Co sprawdzić?'));
    if(m.why.length)details.append(el('p','',m.why.join(' · ')));
    details.append(el('p','',checkAgainst(m)),el('p','pressDate','Publikacja • '+timePL(m.time)+' PL'));
    m.related.forEach(a=>details.append(link(a,'pressAlso','Także w '+a.source)));
    details.open=expanded.has(m.id);
    details.ontoggle=()=>{if(details.open)expanded.add(m.id);else expanded.delete(m.id)};
    box.append(line,title,tags,desc,details);
    return box;
  }
  function view(){
    const total=points.filter(isNew).length;
    const top=points[0];
    const aged=!feed||now()-feed.generated>H;
    const status=error?'Brak połączenia z RSS':aged?'Starszy odczyt':'Odczyt RSS';
    display('leadBadge',error||aged?'ARCHIWUM':total?'NOWE · '+total:'OTWÓRZ');
    display('newsCount',total?'· '+total:'');
    display('leadTitle',top?.title||(loading?'Sprawdzam źródła…':'Brak aktualnych wiadomości'));
    display('leadMeta',top?top.source+' · '+age(top.time)+' · '+top.markets.slice(0,2).join(' / '):'Giełda, makro i geopolityka');
    const stamp=feed?status+' • '+timePL(feed.generated)+' PL · '+feed.ok.length+' źr.':loading?'Pobieram…':'Brak zbiorczego RSS';
    display('pressStamp',stamp+(direct?' · CNBC '+timePL(direct.generated)+' PL':''));
    const sources=[...new Set([...(feed?.ok||[]),...(direct?.ok||[])])];
    display('pressSources',sources.length?'Widoczne źródła • '+sources.join(', ')+'. Kanały bez aktualnych wpisów lub niedostępne • '+(Object.keys(publishers).filter(k=>!sources.includes(k)).join(', ')||'brak')+'.':'Oczekuję na aktualne dane RSS.');
    document.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.topic)));
    get('pressNew').setAttribute('aria-pressed',String(onlyNew));
    display('pressNew',last?'Od wizyty · '+total:'Pierwsza wizyta');
    get('pressNew').disabled=!last;
    get('pressSort').setAttribute('aria-pressed',String(recent));
    const list=points.filter(m=>(filter==='all'||filter===m.category)&&(!onlyNew||isNew(m)));
    const counts=new Map();
    for(const m of list)for(const t of m.markets)counts.set(t,(counts.get(t)||0)+1);
    if(!counts.has(focus))focus='';
    const chips=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([m,n])=>{
      const btn=el('button','',m+' '+n);btn.setAttribute('aria-pressed',String(focus===m));
      btn.onclick=()=>{focus=focus===m?'':m;limit=6;view()};return btn;
    });
    get('pressMap').replaceChildren(...chips);
    const shown=focus?list.filter(m=>m.markets.includes(focus)):list;
    if(recent)shown.sort((a,b)=>b.time-a.time);
    get('pressItems').replaceChildren(...(shown.length?shown.slice(0,limit).map(card):[el('p','pressEmpty',loading?'Pobieram…':onlyNew?'Nie ma nowych nagłówków w tym filtrze.':'Brak świeżych nagłówków w tym widoku.')]));
    get('pressMore').hidden=shown.length<=limit;
    rememberVisible();
  }
  async function fetchFeed(url,api){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
    try{
      const response=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,headers:api?{Accept:'application/vnd.github.raw+json'}:{}});
      if(!response.ok)throw Error('rss');
      return clean(await response.json());
    }finally{clearTimeout(timer)}
  }
  // CNBC zezwala na bezpośredni dostęp w przeglądarce. Nie zmieniaj czasu wspólnego RSS.
  async function cnbc(){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
    try{
      const r=await fetch('https://www.cnbc.com/id/100003114/device/rss/rss.html',{
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal
      });
      if(!r.ok||Number(r.headers.get('content-length'))>2097152)throw Error('CNBC');
      const raw=await r.text();
      if(raw.length>2097152||/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('XML');
      const doc=new DOMParser().parseFromString(raw,'application/xml');
      if(doc.querySelector('parsererror'))throw Error('XML');
      const items=[];
      for(const row of [...doc.querySelectorAll('item')].slice(0,40)){
        const value=k=>row.querySelector(k)?.textContent.trim()||'';
        const title=value('title').replace(/\s+/g,' '),link=value('link'),stamp=value('pubDate');
        if(!title||/[<>]/.test(title)||!/(?:GMT|UTC|Z|[+-]\d\d:?\d\d)$/i.test(stamp))continue;
        if(!/^https?:\/\/(?:www\.)?cnbc\.com\/[^/]/i.test(link)||link.length>2048||/[\s\\<>]/.test(link))continue;
        const url=new URL(link);
        items.push({title,url:'https://'+url.hostname+url.pathname,time:Date.parse(stamp),category:'market',source:'CNBC'});
      }
      const extra=clean({generated:now(),items});
      extra.items=extra.items.sort((a,b)=>b.time-a.time).slice(0,14);
      return extra;
    }finally{clearTimeout(timer)}
  }
  async function refresh(force=false){
    if(loading||document.hidden||(!force&&now()-checked<180000))return;
    checked=now();loading=true;get('pressRefresh').disabled=true;display('pressRefresh','Pobieram…');
    try{
      let fresh;
      try{fresh=await fetchFeed(base+'?v='+Math.floor(now()/180000),false)}catch{fresh=await fetchFeed(backup,true)}
      if(!feed||fresh.generated>=feed.generated){feed=fresh;save('cache',feed)}
      error=false;
    }catch{error=true}
    try{
      if(!error&&feed&&now()-feed.generated<=H/4)direct=null;
      else if(!document.hidden){
        direct=await cnbc();
        save('cnbc',direct);
      }
    }catch{
      // Zachowaj ostatni udany odczyt wraz z jego rzeczywistym czasem.
      if(direct&&now()-direct.generated>H)direct=null;
    }finally{
      loading=false;get('pressRefresh').disabled=false;display('pressRefresh','Odśwież');score();view();
    }
  }
  function opened(){
    rememberVisible();
    refresh();
  }
  get('pressLead').onclick=()=>{showView('market');setMarketPane('news');opened()};
  get('newsTab').addEventListener('click',opened);
  document.querySelectorAll('button[data-view],button[data-go-view]').forEach(b=>b.addEventListener('click',()=>{
    if(pressVisible())opened();
  }));
  get('pressRefresh').onclick=()=>refresh(true);
  get('pressMore').onclick=()=>{limit+=6;view()};
  get('pressNew').onclick=()=>{onlyNew=!onlyNew;focus='';limit=6;view()};
  get('pressSort').onclick=()=>{recent=!recent;limit=6;view()};
  document.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{filter=b.dataset.topic;focus='';limit=6;view()});
  const settings=el('details','paperNotes');
  settings.append(el('summary','','Moje tematy'));
  settings.append(el('p','','Zaznaczone tematy mają pierwszeństwo. Wybór zostaje na tym urządzeniu.'));
  const interestBox=el('div','prefList');
  for(const [id,title] of interests){
    const btn=el('button','',title);
    btn.setAttribute('aria-pressed',String(prefs.includes(id)));
    btn.onclick=()=>{
      prefs=prefs.includes(id)?prefs.filter(x=>x!==id):[...prefs,id];
      btn.setAttribute('aria-pressed',String(prefs.includes(id)));
      save('prefs',prefs);score();view();
    };
    interestBox.append(btn);
  }
  settings.append(interestBox);
  get('pressMap').before(settings);
  const download=el('button','pressExport','Eksport nagłówków • OpenBB JSON');
  download.onclick=()=>{
    if(!points.length)return;
    const news=points.map(m=>({date:new Date(m.time).toISOString(),title:m.title,url:m.url}));
    const ref=URL.createObjectURL(new Blob([JSON.stringify(news,null,2)],{type:'application/json'}));
    const a=el('a');a.href=ref;a.download='NEON-world-news.json';a.click();setTimeout(()=>URL.revokeObjectURL(ref),30000);
  };
  get('pressSources').parentNode.append(download);
  try{feed=clean(read('cache',null))}catch{}
  try{
    const cached=clean(read('cnbc',null));
    if(cached.ok.length===1&&cached.ok[0]==='CNBC'&&cached.generated>(feed?.generated||0)&&now()-cached.generated<H)direct=cached;
  }catch{}
  score();view();refresh();
  const revisit=()=>{
    if(document.hidden)return;
    const previous=Number(read('last',0));
    if(previous>last)last=previous;
    score();view();refresh();
  };
  document.addEventListener('visibilitychange',revisit);
  window.addEventListener('pageshow',event=>{if(event.persisted)revisit()});
  window.addEventListener('online',()=>refresh(true));
  setInterval(()=>refresh(),180000);
})();
