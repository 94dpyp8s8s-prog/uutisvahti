const $ = id => document.getElementById(id);
const fmt = value => value ? new Intl.DateTimeFormat("fi-FI",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)) : "Ei saatavilla";
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function age(date){const h=Math.max(0,Math.floor((Date.now()-new Date(date))/3600000));return h<1?"alle tunti sitten":`${h} h sitten`;}
const palette=["#2563eb","#dc2626","#16803d","#9333ea","#d97706","#0891b2","#be185d","#665020","#475569","#111827"];
let articleColors=new Map();

const cityLocations={
  Helsinki:[60.1699,24.9384],Tampere:[61.4978,23.761],Turku:[60.4518,22.2666],
  Tallinna:[59.437,24.7536],Tukholma:[59.3293,18.0686],
  Lontoo:[51.5072,-0.1276],Pariisi:[48.8566,2.3522],
  Berliini:[52.52,13.405], "New York":[40.7128,-74.006],
  Washington:[38.9072,-77.0369],Doha:[25.2854,51.531],Tokio:[35.6762,139.6503]
};
const customStorageKey="uutisvahti-custom-feeds-v1";
const disabledSourceKey="uutisvahti-disabled-sources-v1";
let availableSources=[];
function disabledSources(){
  try{const values=JSON.parse(localStorage.getItem(disabledSourceKey)||"[]");
    return new Set(Array.isArray(values)?values.filter(s=>typeof s==="string"):[]);}
  catch{return new Set();}
}
function sourceActive(url){return !disabledSources().has(url);}
function setSourceActive(url,active){
  const disabled=disabledSources();if(active)disabled.delete(url);else disabled.add(url);
  localStorage.setItem(disabledSourceKey,JSON.stringify([...disabled]));
}

function customFeeds(){try{const a=JSON.parse(localStorage.getItem(customStorageKey)||"[]");return Array.isArray(a)?a.slice(0,5):[];}catch{return [];}}
function saveFeeds(feeds){localStorage.setItem(customStorageKey,JSON.stringify(feeds));renderCustomFeeds();}
function renderCustomFeeds(){
  const target=$("custom-feed-list");if(!target)return;
  const feeds=customFeeds();
  target.innerHTML=feeds.length?feeds.map((feed,i)=>`<div class="custom-feed-row"><label class="source-choice"><input type="checkbox" data-custom-toggle="${i}" ${sourceActive(feed.url)?"checked":""} aria-label="Aktivoi ${esc(feed.source)}"><span><strong>${esc(feed.source)}</strong><small>${esc(feed.location?.name||"")} · ${esc(feed.url)}</small></span></label><button type="button" class="feed-remove" data-remove-feed="${i}">Poista</button></div>`).join(""):"<p class='map-note'>Ei omia syötteitä.</p>";
}
function renderSourceCatalog(sources,pending){
  const target=$("source-list");if(!target)return;
  availableSources=sources||[];
  const active=availableSources.map((s,i)=>`<div class="source-row"><label class="source-choice"><input type="checkbox" data-source-toggle="${i}" ${sourceActive(s.url)?"checked":""} aria-label="Aktivoi ${esc(s.source)}"><span><strong>${esc(s.source)}</strong><small>${esc(s.location?.name||"")}</small></span></label><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">RSS ↗</a></div>`);
  const waiting=(pending||[]).map(s=>`<div class="source-row source-unavailable"><span><strong>${esc(s.source)}</strong><small>RSS-osoite vahvistamatta · ${esc(s.location?.name||"")}</small></span></div>`);
  target.innerHTML=[...active,...waiting].join("");
}

async function loadPersonalNews(){
  const feeds=customFeeds().filter(feed=>sourceActive(feed.url));
  if(!feeds.length)return {items:[],errors:[]};
  try{
    const r=await fetch("/api/custom-news",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({feeds}),cache:"no-store"});
    const d=await r.json();if(!r.ok)throw Error(d.error||"Omien RSS-syötteiden haku epäonnistui");
    return d;
  }catch(e){return {items:[],errors:[e.message]};}
}
function normalizeNews(d,custom){
  const combined=[...(d.fi||[]),...(d.world||[]),...(custom.items||[])].filter(item=>sourceActive((availableSources.find(s=>s.source===item.source)||customFeeds().find(s=>s.source===item.source))?.url || ""));
  const unique=[...new Map(combined.map(x=>[articleKey(x),x])).values()];
  unique.sort((a,b)=>(b.importance||0)-(a.importance||0));
  return {fi:unique.filter(x=>x.region==="fi").slice(0,5),
    world:unique.filter(x=>x.region==="world").slice(0,5),
    top:unique.slice(0,3)};
}
function setupFeedEditor(){
  renderCustomFeeds();
  $("feed-form").addEventListener("submit",e=>{
    e.preventDefault();
    const source=$("feed-name").value.trim(),url=$("feed-url").value.trim(),
      region=$("feed-region").value,city=$("feed-location").value;
    const message=$("feed-message"),existing=customFeeds(),coords=cityLocations[city];
    if(existing.length>=5){message.textContent="Enintään viisi omaa syötettä.";return;}
    if(!/^https:\/\/[^\s]+$/i.test(url)){message.textContent="Anna julkinen HTTPS-osoite.";return;}
    if(existing.some(f=>f.url===url)){message.textContent="Syöte on jo lisätty.";return;}
    existing.push({source,url,region,language:region==="fi"?"fi":"en",location:{name:city,lat:coords[0],lon:coords[1]}});
    try{saveFeeds(existing);$("feed-form").reset();message.textContent="Syöte lisätty tähän selaimeen. Haetaan uutisia…";load();}
    catch{message.textContent="Selaimen tallennustila ei ole käytettävissä.";}
  });
  $("custom-feed-list").addEventListener("change",e=>{
    const input=e.target.closest("[data-custom-toggle]");if(!input)return;
    const feed=customFeeds()[Number(input.dataset.customToggle)];if(!feed)return;
    setSourceActive(feed.url,input.checked);load();
  });
  $("source-list").addEventListener("change",e=>{
    const input=e.target.closest("[data-source-toggle]");if(!input)return;
    const feed=availableSources[Number(input.dataset.sourceToggle)];if(!feed)return;
    setSourceActive(feed.url,input.checked);load();
  });
  $("custom-feed-list").addEventListener("click",e=>{
    const button=e.target.closest("[data-remove-feed]");if(!button)return;
    const feeds=customFeeds();const removed=feeds.splice(Number(button.dataset.removeFeed),1)[0];
    if(removed)setSourceActive(removed.url,true);
    saveFeeds(feeds);$("feed-message").textContent="Syöte poistettu.";load();
  });
}

const articleKey=item=>String(item.url||item.title);
const markerKey=(item,p)=>JSON.stringify([articleKey(item),placeKey(p)]);
const articleColor=item=>articleColors.get(articleKey(item))||"#475569";
function card(item,index,plainNumber=false){return `<article class="news-item"><div class="number">${plainNumber?index+1:String(index+1).padStart(2,"0")}</div><div><h3 class="news-title"><span class="article-dot" style="background:${articleColor(item)}" aria-hidden="true"></span> ${esc(item.title)}</h3><p class="summary">${esc(item.summary||item.description||"Avaa alkuperäinen uutinen lisätietoja varten.")}</p><div class="meta"><span class="source">${esc(item.source)}</span><span>·</span><time>${age(item.date)}</time><span>·</span><a class="read" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></div><div class="meta">${(item.places||[]).map(p=>`<button class="place-link" data-place="${esc(markerKey(item,p))}">${esc(p.name)} ↗</button>`).join("")}</div></div></article>`;}
function renderList(id,items){$(id).innerHTML=items?.length?items.map(card).join(""):'<div class="empty">Tähän osioon ei löytynyt riittävästi viimeisen 24 tunnin uutisia.</div>';}
let newsMap;
let allNewsForMap=[];
let activeCategory="all";
const categories=[
  {id:"politics",label:"Politiikka",re:/politic|election|government|parliament|minister|president|hallitus|eduskunta|vaalit|presidentti|ministeri/},
  {id:"security",label:"Turvallisuus",re:/war|military|attack|conflict|defen[cs]e|nato|ukraine|russia|sota|hyökkäys|puolustus|turvallisuus|asevoim/},
  {id:"economy",label:"Talous",re:/econom|business|market|finance|inflation|interest rate|trade|talous|yritys|pörssi|inflaatio|korko|kauppa/},
  {id:"technology",label:"Teknologia",re:/technolog|artificial intelligence|\bai\b|cyber|digital|technology|tekoäly|teknologia|digitaal|kyber/},
  {id:"environment",label:"Ympäristö",re:/climate|environment|weather|energy|nature|ilmasto|ympäristö|sää|energia|luonto/}
];
function categoryOf(item){
  if(item.category && categories.some(c=>c.id===item.category)) return item.category;
  const text=`${item.title||""} ${item.summary||""} ${item.description||""}`.toLowerCase();
  return (categories.find(c=>c.re.test(text))||{id:"other"}).id;
}
function categoryLabel(id){return categories.find(c=>c.id===id)?.label||"Muut";}
function visibleNews(){return activeCategory==="all"?allNewsForMap:allNewsForMap.filter(x=>categoryOf(x)===activeCategory);}
let mapLayers, markers = new Map();
const placeKey=p=>`${p.lat},${p.lon}`;
function renderMap(items){
  allNewsForMap=items||[];
  if(!window.L){$("map-note").textContent="Karttakirjastoa ei saatu ladattua.";return;}
  if(!newsMap){newsMap=L.map("news-map",{scrollWheelZoom:false}).setView([25,10],2);L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(newsMap);mapLayers=L.layerGroup().addTo(newsMap);}
  mapLayers.clearLayers();markers.clear();const groups=new Map(),sourceOccurrences=new Map();
  for(const item of visibleNews()){

    if(item.sourceLocation && Number.isFinite(item.sourceLocation.lat) && Number.isFinite(item.sourceLocation.lon)){
      const p=item.sourceLocation;
      const sk=`${p.lat},${p.lon}`,si=sourceOccurrences.get(sk)||0;
      sourceOccurrences.set(sk,si+1);
      const angle=si*2.39996323,dx=si===0?0:Math.round((13+Math.floor(si/8)*9)*Math.cos(angle)),dy=si===0?0:Math.round((13+Math.floor(si/8)*9)*Math.sin(angle));
      const pin=L.divIcon({
        className:"",html:`<span class="news-pin source-pin" style="border-color:${articleColor(item)}"></span>`,
        iconSize:[22,22],iconAnchor:[11-dx,11-dy]
      });
      const marker=L.marker([p.lat,p.lon],{icon:pin,title:`Uutismedia: ${item.source} (${p.name})`}).addTo(mapLayers);
      marker.bindPopup(`<div class="map-popup"><strong>Uutismedia: ${esc(item.source)}</strong><p>Sijainti: ${esc(p.name)}</p><article><strong>${esc(item.title)}</strong><p>${esc(item.summary||item.description||"")}</p><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></article></div>`);
    }
    for(const p of item.places||[]){
      const key=placeKey(p);if(!groups.has(key))groups.set(key,{p,items:new Map()});groups.get(key).items.set(articleKey(item),item);
    }
  }
  for(const {p,items} of groups.values()){
    const entries=[...items.values()];
    entries.forEach((item,i)=>{
      const angle=2*Math.PI*i/entries.length;
      const radius=entries.length===1?0:Math.max(13,entries.length*3.5);
      const dx=Math.round(radius*Math.cos(angle)),dy=Math.round(radius*Math.sin(angle));
      const icon=L.divIcon({className:"",html:`<span class="news-pin" style="background:${articleColor(item)}"></span>`,iconSize:[18,18],iconAnchor:[9-dx,9-dy]});
      const marker=L.marker([p.lat,p.lon],{icon,title:`${p.name}: ${item.title}`}).addTo(mapLayers);
      marker.bindPopup(`<div class="map-popup"><strong>${esc(p.name)} · ${esc(p.country)}</strong><article><strong>${esc(item.title)}</strong><p>${esc(item.summary||item.description||"")}</p><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></article></div>`,{maxHeight:280});
      markers.set(markerKey(item,p),marker);
    });
  }
  const mapPositions=[...groups.values()].map(({p})=>[p.lat,p.lon]);
  for(const item of visibleNews())if(item.sourceLocation)mapPositions.push([item.sourceLocation.lat,item.sourceLocation.lon]);
  if(mapPositions.length)newsMap.fitBounds(L.latLngBounds(mapPositions).pad(.18),{maxZoom:5});else newsMap.setView([25,10],2);
  $("map-note").textContent=`${groups.size} uutispaikkaa · ${visibleNews().filter(x=>x.sourceLocation).length} mediapistettä. Täytetty = uutispaikka, rengas = uutismedia.`;

}
function setCategory(category){
  activeCategory=category;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
  renderMap(allNewsForMap);
}
async function load(){
  $("status").textContent="Päivitetään";
  try{
    const [r,custom]=await Promise.all([fetch("/api/news",{cache:"no-store"}),loadPersonalNews()]);
    if(!r.ok)throw Error("Uutisten haku epäonnistui");
    const d=await r.json();availableSources=d.sources||[];
    const selected=normalizeNews(d,custom);
    articleColors=new Map([...new Set([...selected.fi,...selected.world].map(articleKey))].map((key,i)=>[key,palette[i%palette.length]]));
    $("top").innerHTML=selected.top.length?selected.top.map((item,i)=>card(item,i,true)).join(""):'<div class="empty">Tilannekuvaa ei saatu muodostettua.</div>';
    renderList("fi",selected.fi);renderList("world",selected.world);
    renderMap([...selected.fi,...selected.world]);
    renderSourceCatalog(d.sources,d.pendingSources);
    $("updated").textContent=d.updatedAt?"Viimeksi päivitetty "+fmt(d.updatedAt):"Päivitysaika ei saatavilla";
    $("status").textContent=d.error||custom.errors?.length?"Osa syötteistä ei vastannut":"Uutiskatsaus valmis";
    $("status").title=[d.error,...(custom.errors||[])].filter(Boolean).join(" | ");
    const msg=$("feed-message");
    if(custom.errors?.length)msg.textContent="Oman syötteen haku: "+custom.errors.join("; ");
    else if(customFeeds().length)msg.textContent="Omat RSS-syötteet haettu.";
  }catch(e){
    $("status").textContent="Yhteysvirhe";
    $("top").innerHTML='<div class="empty">Uutisia ei voitu hakea. Varmista, että palvelin on käynnissä.</div>';
  }
}
$("filters").addEventListener("click",event=>{const button=event.target.closest("[data-category]");if(button)setCategory(button.dataset.category);});
$("refresh").addEventListener("click",async()=>{const b=$("refresh");b.disabled=true;b.textContent="Päivitetään…";try{await fetch("/api/refresh",{method:"POST"});}finally{await load();b.disabled=false;b.textContent="Päivitä nyt ↻";}});
setupFeedEditor();load();setInterval(load,5*60*1000);
document.addEventListener("click",e=>{const b=e.target.closest("[data-place]");if(!b)return;if(activeCategory!=="all")setCategory("all");const m=markers.get(b.dataset.place);if(m){$("news-map").scrollIntoView({behavior:"smooth",block:"center"});newsMap.setView(m.getLatLng(),5);m.openPopup();}});
