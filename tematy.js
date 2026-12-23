/* NEON | lokalne porządkowanie nagłówków PL i EN.
   Wynik punktowy służy wyłącznie do kolejności na liście.
   Mechanizmy rynkowe: https://www.ecb.europa.eu/mopo/intro/transmission/html/index.en.html
   https://www.investor.gov/introduction-investing/investing-basics/investment-products/stocks */
const NEONpress = (() => {
  'use strict';
  const hour = 3600000;
  const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[’']/g, '')
    .replace(/\bu\.s\.a?\.?(?=\s|$)/g, 'usa')
    .replace(/\bs\s*&\s*p\b/g, 'sp').replace(/[^a-z0-9]+/g, ' ').trim();

  const skip = /\b(?:horoskop\w*|zodiak\w*|celebryt\w*|plotk\w*|serial\w*|przepis na|jak przygotowac|przysmaki|pomysl na prezent|swiateczne zakupy|gdzie kupic|wyprzedaz prezentow|prezenty pod choinke|czyszczeni\w*|urlop wypoczynkowy|zagadka\w*|quiz\w*|wierszyk\w*|zobacz zdjecia|ile kosztuje bilet|loteri\w*|pilkars\w*|pilkarz\w*|reprezentacja polski|wimbledon|mistrzostwa swiata|mecz\w*|gol|gole|golem|futbol\w*|premier league|liga mistrzow|formul[ay] 1|nba|nfl|soccer|football|sportow\w*|athletes?|celebrit\w*|gossip|horoscope|gift guide|best deals|cyber monday deals|best credit cards|heres how to|tips for|buy these|stocks to buy|stocks to sell|how to |top stocks to|poradnik|co kupic|jak inwestowac|jak kupic|najlepsze lokaty|ranking kont|ranking lokat|kody rabatowe|promocja bankowa|material sponsorowany|artykul sponsorowany|partner materialu|autopromocja|onlyfans|zaginion\w*|pijany kierowca|horoskop dnia|reklama partnera)\b/;
  const peripheral = /\b(?:iphone tricks|iphone tips|recenzja|testujemy|unboxing|przecen\w*|iphone review|zobacz jak|holiday gifts?|celebryci|red carpet|koncert\w*|piosenk\w*|kupic pod choinke|filmy i seriale|gwiazda kina|wypadek samochodowy|wypadek autobusu|ofiary wypadku|smiertelny wypadek|ile zarabia|zarobki gwiazd|oprocentowanie lokat|sprawdz ile|kursy walut na dzis|kursy walut dzisiaj|ile kosztuje dzis|bilioner prywatnie)\b/;
  const chatter = /\b(?:influencer\w*|skandal\w*|fotos\w*|wakacj\w*|obiadu|swieta|pogod\w*|zabojstw\w*|morderstw\w*|wesele|smierc aktora|czy dostan\w*|kara za|wypadek|oszustwo|oszustwa|detained for|married|wedding|nude|video game|christmas gift)\b/;
  function classify(text, origin, source) {
    if (!text || skip.test(text) || peripheral.test(text)) return null;
    const match = pattern => pattern.test(text);
    const usa = match(/\b(?:usa|us|united states|amerykan\w*|wall street|waszyngton\w*|washington|nasdaq\w*|dow jones|sp 500|new york stock exchange|treasur(?:y|ies)|trump\w*)\b/);
    const euro = match(/\b(?:eurozon\w*|euro area|stref\w* euro|eur|euro|ebc|ecb)\b/);
    const pl = match(/\b(?:nbp|rpp|pln|zlot(?:y|ego|emu|ym|owk\w*)|polsce|polsk\w*|warszaw\w*|gpw|wig\s?\d*)\b/);
    const fed = match(/\b(?:fed(?! up)|fedu|fomc|federal reserve|rezerw\w* federaln\w*|powell\w*)\b/) ||
      /^(?:fed|fomc|federal reserve)(?: |$)/.test(source) && match(/\b(?:monetary policy|minutes of|rate|projections|statement|economic developments)\b/);
    const cb = fed || match(/\b(?:ebc|ecb|nbp|rpp|boe|boj|pboc|bank\w* centraln\w*|central bank\w*|bank of (?:japan|england|canada)|bank japonii|bank anglii|bank ludowy chin)\b/);
    const yields = match(/\b(?:rentownosc\w* (?:obligac\w*|papierow|amerykan\w*|10|2)|treasury yields?|bond yields?|treasur(?:ies|ys)|gilts|obligac\w* skarbow\w*|debt auction|yields? (?:rise|fall|jump|slip|climb|drop|hit))\b/);
    const rates = match(/\b(?:stop\w* procentow\w*|cieci\w* stop|obniz\w* stop|podwyz\w* stop|polityk\w* (?:pieniez\w*|monetarn\w*)|interest rates?|rates? (?:cut\w*|hike\w*|decision|increase\w*|hold)|monetary policy|quantitative easing)\b/);
    const cpi = match(/\b(?:inflac\w*|inflation\w*|deflac\w*|stagfl\w*|cpi|ppi|pce|consumer prices?|producer prices?)\b/);
    const economy = match(/\b(?:recesj\w*|recession\w*|pkb|gdp|bezroboc\w*|bezrobotn\w*|nonfarm|payrolls?|nfp|jobs report|labor market|jobless claims|unemployment|rynk\w* pracy|rynek pracy|pmi|ism manufacturing|sprzedaz detaliczn\w*|retail sales|industrial production|produkcj\w* przemyslow\w*|deficyt\w* budzet\w*|deficyt\w* .*budzet\w*|debt ceiling|government shutdown|zamknieci\w* rzadu|wzrost gospodarcz\w*|economic growth|banking crisis|bank runs?)\b/);
    const ndx = match(/\b(?:nasdaq\w*|ndx|us100|us 100|qqq|nq futures|nas 100|nasdaq100|magnificent (?:seven|7)|wspanial\w* siodemk\w*)\b/);
    const giant = match(/\b(?:nvidia\w*|nvda|tsmc|asml|amd|intel|broadcom\w*|avgo|openai|alphabet\w*|googl|msft|aapl|tsla|amzn|meta platforms|amazon web services|big tech|semiconductor\w*|polprzewodnik\w*|ai chips?|chipow|chipach|procesorow)\b/);
    const mega = giant || match(/\b(?:amazon\w*|apple|microsoft\w*|meta|tesl\w*|google|netflix\w*|oracle|palantir\w*|micron|marvell|qualcomm|chatgpt|sztuczn\w* inteligencj\w*)\b/);
    const trading = ndx || match(/\b(?:wall street|dow jones|dow futures|sp 500|sp500|djia|dax|nikkei|stock market|stocks?|stock futures|equities|futures|shares?|etfs?|gpw|wig\s?\d*|mwig40|swig80|wigu|wig20|gield\w*|notowan\w*|skup\w* akcji|akcj[ei] wlasn\w*|nwz|wza|indeks\w* (?:wzros\w*|spad\w*|rosn\w*|w dol|w gore)|hoss\w*|bess\w*|wyprzedaz na rynk\w*|rajd na rynk\w*|inwestorz\w*|inwestorow|vix|ipo|dywidend\w*|kapitalizacj\w*)\b/);
    const polStock = match(/\b(?:gpw|wig\s?\d*|mwig40|swig80|wig20|kghm|orlen\w*|pzu|pko bp|pekao|dino polska|allegro|cd projekt|lpp)\b/);
    const business = match(/\b(?:wzrost sprzedazy|sprzedaz\w*|inwest\w*|wyniki\w*|przychod\w*|zysk\w*|strat\w* netto|zysk netto|akcj[ei] spolki|akcj[ei] (?:rosna|spadaja|traca|zyskuja)|kurs akcji|dywidend\w*|spolk\w*|przejec\w*|fuzj\w*|ofert\w* publiczn\w*|wartosc rynkow\w*|zamowien\w*|kontrakt\w*|prognoz\w*|wycen\w*|popyt\w*|wydatk\w*|produkcj\w*|antymonopol\w*|earnings|capex|revenue\w*|profits?|guidance|forecasts?|sales|growth|demand|spending|investment\w*|valuation|merger|acquires?|acquisition|takeover|buyback|antitrust|data centers?|ai|chip\w*|centra danych|selloff|rally|surge\w*|zarzad\w*|prezes\w*|wiceprezes\w*|jump\w*|plunge\w*|fall\w*|soar\w*|wzrost\w*|spad\w*|rosn\w*|trac\w*|rekord\w*)\b/);
    const fx = match(/\b(?:dolar\w*|dollar\w*|usd|eurusd|usdpln|eurpln|forex|dxy|zlot(?:y|ego|emu|ym|owk\w*)|jen(?:a|em)?|yuan|yuan\w*|frank szwajcarsk\w*|kurs euro|kurs walut\w*|euro (?:zyskuje|spada|slabnie|traci)|walut\w* (?:traci|traca|drozeje|umacnia|oslabia))\b/);
    const oil = match(/\b(?:rop(?:a|y|e|ie)|brent|wti|opec\w*|crude|oil|rafineri\w*|naftow\w*|oilfields?|barylk\w*|ciesnin\w* ormuz|hormuz)\b/);
    const gas = match(/\b(?:gas prices?|natural gas|gaz(?:u|em)? ziemn\w*|gazociag\w*|cen\w* gazu|lng|nord stream|ttf|gazprom\w*|dostaw\w* gazu)\b/);
    const gold = match(/\b(?:zlot(?:o|a|u|em)|gold|bullion|xau(?:usd)?|kruszc\w*)\b/);
    const silver = match(/\b(?:srebr(?:o|a|ze|em)|silver|xag(?:usd)?)\b/);
    const btc = match(/\b(?:bitcoin\w*|btc(?:usdt?)?)\b/);
    const eth = match(/\b(?:ethereum\w*|ether|eth(?:usdt?)?)\b/);
    const crypto = btc || eth || match(/\b(?:kryptowalut\w*|crypto(?:currency|currencies)?)\b/);
    const wheat = match(/\b(?:wheat|pszenic\w*)\b/);
    const corn = match(/\b(?:corn|maize|kukurydz\w*)\b/);
    const cocoa = match(/\b(?:cocoa|cacao|kakao|kakaowc\w*)\b/);
    const grains = wheat || corn || match(/\b(?:grains?|zboz\w*)\b/);
    const crops = grains || cocoa;
    const metal = match(/\b(?:copper|miedz(?:i|ia)?|metali ziem rzadkich|rare earth\w*|stal\w* i aluminium)\b/);
    const trade = match(/\b(?:cl[ao]|cel(?:na|ne|ny|nych|nego|nej)|tariff\w*|wojn\w* handlow\w*|trade (?:truce|talks?|war|deal|agreement)|export controls?|chip export\w*|export\w* of chips|restrykcj\w* handlow\w*|zakaz\w* eksportu|eksport\w* chip\w*|blokad\w* handlow\w*|unijn\w* sankcj\w*)\b/);
    const geo = match(/\b(?:ukrain\w*|rosj\w*|rosyjsk\w*|russia\w*|putin\w*|kreml\w*|moskw\w*|zelensk\w*|iran\w*|izrael\w*|israel\w*|gaza|gazy|hamas\w*|stref\w* gazy|nato|chiny|chin|chinami|china|chinese|pekin\w*|beijing|tajwan\w*|taiwan\w*|cie[s]nin\w* tajwan\w*|kore\w* polnocn\w*|north korea|middle east|blisk\w* wsch\w*|liban\w*|syr(?:ia|ii)|india|indie|pakistan\w*|wenezuel\w*|venezuela|red sea|morze czerwone|kijow\w*|kyiv|niemiec|niemcy|francj\w*|eu|ue)\b/);
    const geopolitics = match(/\b(?:inwazj\w*|invasion|ceasefire|peace talks|peace deal|rozejm\w*|zawieszeni\w* broni|sankcj\w*|sanctions?|embarg\w*|wojn\w*|war|warfare|artyleryj\w*|ostrzal\w*|bombard\w*|nalot\w*|eskalacj\w*|missiles?|rakiet\w*|pocisk\w*|blokuj\w*|blokad\w*|blockade|odwet\w*|mobilizacj\w* wojsk\w*|airstrikes?|nuclear|atomow\w*|nuklearn\w*|militarn\w*|military|zbrojen\w*|granica panstw\w*|zamach stanu|blokad\w* (?:port\w*|ciesnin\w*)|strait of hormuz|ormuz|szczyt nato|supply chains?|lancuch\w* dostaw)\b/);
    const diplomatic = match(/\b(?:atak\w*|uderzy\w*|dron\w*|przechwyc\w*|zestrzel\w*|bron\w*|mysliwc\w*|ostrzeg\w*|negocjac\w*|rozmawia\w*|rozmow\w*|grozi\w*|konflikt\w*|zawarl\w*|porozumieni\w*|wojsk\w*|obron\w*|bezpieczenstw\w*|szczyt\w*|wybor\w*|pokoj\w*|attacks?|drone\w*|troops?|army|defen[cs]e|election\w*|summit\w*|tensions?|talks?|threaten\w*|strikes?|power grid|pipeline\w*)\b/);
    const relations = usa && match(/\b(?:china|chiny|chin|chinami|chins\w*|pekin\w*|beijing|chinese)\b/) &&
      match(/\b(?:relacj\w*|stosunk\w*|rozmow\w*|wspolprac\w*|rywalizacj\w*|spor\w*|ties|rivalry|relations|cooperation|dispute|export\w*)\b/);
    const geoNews = relations || (geo || usa) && (geopolitics || diplomatic) ||
      geopolitics && (origin==='world' || oil || gas || trade);
    if(chatter.test(text) && !geoNews && !cb && !ndx && !crops && !gas && !oil)return null;
    const tech = ndx || giant || match(/\b(?:tajwan\w*|taiwan\w*)\b/) && geoNews || (mega && (business || trade || trading));
    const energy = oil || gas;
    const markets = [];
    function add(...labels){ for(const label of labels) if(!markets.includes(label))markets.push(label) }
    const macro = cb || yields || rates || cpi || economy;
    const market = trading || fx || tech || energy || crops || crypto || gold || silver || metal || polStock && business;
    if(!macro&&!market&&!geoNews&&!trade)return null;
    if(!macro&&!geoNews&&!trade&&!trading&&!business&&!giant&&!gas&&!metal&&!crypto&&!crops&&
        match(/\b(?:milion\w* dolar\w*|miliard\w* dolar\w*|billion dollars|million dollars|zlota pilka|zlota palma|oliw\w*|olive oil|olej\w*|zlota jesien)\b/))return null;
    const category = macro?'macro':geoNews||trade?'world':'market';
    let impact,priority;
    if(cb || yields || rates){
      add('Obligacje');
      if(fed || usa)add('USD','Nasdaq');
      if(euro)add('EUR');
      if(pl && !fed)add('PLN');
      if(!fed && !usa && !euro && !pl)add('Waluty');
      impact = yields?'Wyższe rentowności mogą obniżyć dzisiejszą wycenę przyszłych zysków spółek.':
        'Zmiana oczekiwań co do stóp może poruszyć kursy walut i rentowności obligacji.';
      priority = fed?54:yields?48:41;
    }else if(cpi||economy){
      add('Obligacje');
      if(usa||match(/\b(?:pce|nonfarm|nfp|payrolls?)\b/))add('USD');
      if(euro)add('EUR');
      if(pl)add('PLN');
      if(markets.length===1)add('Waluty');
      impact = cpi?'Jeśli inflacja odbiega od oczekiwań, rynek może zmienić wycenę przyszłych stóp.':
        'Zaskoczenie w danych o gospodarce może zmienić oczekiwania wobec stóp i zysków firm.';
      priority = cpi?47:40;
    }else if(trade){
      add('Handel','Akcje');
      impact='Nowe bariery handlowe mogą podnieść koszty importu lub ograniczyć sprzedaż za granicą.';
      priority=48;
    }else if(energy){
      impact='Jeśli dostawy się skurczą, mogą wzrosnąć koszty energii i transportu.';
      priority=geoNews?51:41;
    }else if(geoNews){
      add('Handel','Akcje');
      impact=geopolitics?'Jeśli konflikt lub spór zakłóci dostawy, firmy mogą ponieść większe koszty.':
        'Znaczenie dla spółek zależy od tego, czy zmienią się warunki handlu i inwestycji.';
      priority=geopolitics?45:33;
    }else if(tech){
      impact=ndx?'Gdy silnie zmieniają się kursy największych spółek, mogą przesunąć cały indeks.':
        'Zmiana oczekiwań wobec zysków dużej spółki może wpłynąć na wyceny sektora technologii.';
      priority=ndx?56:50;
    }else if(crypto){
      impact='Przy niewielkiej płynności duże zlecenia mogą nasilać wahania cen kryptowalut.';
      priority=40;
    }else if(crops){
      impact='Jeżeli pogoda lub utrudnienia w eksporcie ograniczą podaż, koszty zakupu surowca mogą wzrosnąć.';
      priority=38;
    }else if(gold||silver||metal){
      impact=gold||silver?'Wyższe realne rentowności mogą zwiększyć atrakcyjność obligacji względem kruszców.':
        'Jeśli przemysł zwiększa zamówienia, może wzrosnąć popyt na metale.';
      priority=35;
    }else if(fx){
      impact='Zmiana kursu może zmienić koszt importu i wartość przychodów eksporterów.';
      priority=34;
    }else{
      add('Akcje');
      impact='Zmiana oczekiwań co do wyników spółek może wpłynąć na ich wycenę.';
      priority=trading?36:29;
    }
    if(tech)add('Nasdaq');
    if(trade)add('Handel');
    if(mega||tech&&!ndx)add('Technologia');
    if(oil)add('Ropa');
    if(gas)add('Gaz');
    if(gold)add('Złoto');
    if(silver)add('Srebro');
    if(btc)add('BTC');
    if(eth)add('ETH');
    if(crypto&&!btc&&!eth)add('Krypto');
    if(grains)add('Zboża');
    if(wheat)add('Pszenica');
    if(corn)add('Kukurydza');
    if(cocoa)add('Kakao');
    if(metal)add('Metale');
    if(polStock)add('GPW');
    if(fx){
      if(match(/\b(?:usd\w*|eurusd|dolar\w*|dollar\w*|dxy)\b/))add('USD');
      if(euro||match(/\b(?:eurusd|eurpln)\b/))add('EUR');
      if(pl||match(/\b(?:eurpln|usdpln)\b/))add('PLN');
      if(!markets.length)add('Waluty');
    }
    return {category,markets,impact,priority:priority+(usa||fed?6:0)+(tech&&macro?4:0)};
  }
  function canonical(raw){
    try{
      const url=new URL(raw);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return '';
      url.hash='';
      for(const k of [...url.searchParams.keys()])if(/^(?:utm_|fbclid$|gclid$|msclkid$)/i.test(k))url.searchParams.delete(k);
      url.searchParams.sort();
      return url.href;
    }catch{return ''}
  }
  function headline(raw){
    // Liczby, znak i kolejność muszą się zgadzać. Usuwamy tylko elementy redakcyjne.
    return normalize(raw.replace(/^\s*(?:breaking(?: news)?|pilne|aktualizacja)\s*[:\-–]\s*/i,'')
      .replace(/\s+[-|–]\s*(?:bankier\.pl|polsat news|rmf24|cnbc|pap|reuters)\s*$/i,'')
      .replace(/(\d)[.,](\d)/g,'$1dot$2').replace(/[-−]\s*(?=\d)/g,' minus ')
      .replace(/\+(?=\s*\d)/g,' plus ').replace(/%/g,' pct ').replace(/\?/g,' query '));
  }
  // Stabilny identyfikator nagłówka na potrzeby interfejsu.
  function key(str){
    let h=2166136261;
    for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
    return 'p'+(h>>>0).toString(36);
  }
  function rank(items,nowMs=Date.now()){
    if(!Array.isArray(items)||!Number.isFinite(nowMs))return [];
    const candidates=[];
    for(const item of items){
      if(!item||!Number.isFinite(item.time)||item.time<=0||item.time>nowMs||
        typeof item.title!=='string'||typeof item.source!=='string'||!item.source.trim()||item.title.length>700)continue;
      const link=canonical(item.url);
      if(!link)continue;
      const match=classify(normalize(item.title),item.category,normalize(item.source));
      if(!match)continue;
      const {category,markets,impact,priority}=match;
      const age=(nowMs-item.time)/hour;
      const score=Math.round((priority+36*Math.pow(.5,age/8)-Math.min(50,age/4))*100)/100;
      candidates.push({item,link,sig:headline(item.title),meta:{category,markets,impact,score}});
    }
    candidates.sort((a,b)=>b.item.time-a.item.time||b.meta.score-a.meta.score||a.link.localeCompare(b.link));
    const groups=[],seen=new Set(),recent=new Map();
    for(const {item,link,sig,meta} of candidates){
      if(seen.has(link))continue;
      seen.add(link);
      const group=recent.get(sig);
      const same=group&&group.time-item.time<=18*hour;
      if(same){
        if(group.source!==item.source&&!group.related.some(x=>x.source===item.source))group.related.push({...item});
        continue;
      }
      const next={...item,...meta,id:key(link),related:[]};
      groups.push(next);
      recent.set(sig,next);
    }
    return groups.sort((a,b)=>b.score-a.score||b.time-a.time||a.id.localeCompare(b.id));
  }
  return Object.freeze({rank});
})();
if(typeof window!=='undefined')window.NEONpress=NEONpress;
if(typeof module!=='undefined'&&module.exports)module.exports=NEONpress;
