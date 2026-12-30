const $ = id => document.getElementById(id);
const fmt = value => value ? new Intl.DateTimeFormat("fi-FI",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)) : "Ei saatavilla";
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function age(date){const h=Math.max(0,Math.floor((Date.now()-new Date(date))/3600000));return h<1?"alle tunti sitten":`${h} h sitten`;}
const palette=["#2563eb","#dc2626","#16803d","#9333ea","#d97706","#0891b2","#be185d","#665020","#475569","#111827"];
let articleColors=new Map();
const articleKey=item=>String(item.url||item.title);
const markerKey=(item,p)=>JSON.stringify([articleKey(item),placeKey(p)]);
const articleColor=item=>articleColors.get(articleKey(item))||"#475569";
function card(item,index){return `<article class="news-item"><div class="number">${String(index+1).padStart(2,"0")}</div><div><h3 class="news-title"><span class="article-dot" style="background:${articleColor(item)}" aria-hidden="true"></span> ${esc(item.title)}</h3><p class="summary">${esc(item.summary||item.description||"Avaa alkuperäinen uutinen lisätietoja varten.")}</p><div class="meta"><span class="source">${esc(item.source)}</span><span>·</span><time>${age(item.date)}</time><span>·</span><a class="read" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></div><div class="meta">${(item.places||[]).map(p=>`<button class="place-link" data-place="${esc(markerKey(item,p))}">${esc(p.name)} ↗</button>`).join("")}</div></div></article>`;}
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
  mapLayers.clearLayers();markers.clear();const groups=new Map();
  for(const item of visibleNews()){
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
  if(groups.size)newsMap.fitBounds(L.latLngBounds([...groups.values()].map(({p})=>[p.lat,p.lon])).pad(.18),{maxZoom:5});else newsMap.setView([25,10],2);
  $("map-note").textContent=`${groups.size} tunnistettua paikkaa · ${markers.size} uutismainintaa. Sama väri tarkoittaa samaa uutista.`;

}
function setCategory(category){
  activeCategory=category;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
  renderMap(allNewsForMap);
}
async function load(){ $("status").textContent="Päivitetään"; try{const r=await fetch("/api/news");if(!r.ok)throw Error("Uutisten haku epäonnistui");const d=await r.json();articleColors=new Map([...new Set([...(d.fi||[]),...(d.world||[])].map(articleKey))].map((key,i)=>[key,palette[i%palette.length]]));$("top").innerHTML=d.top?.length?d.top.map(card).join(""):'<div class="empty">Tilannekuvaa ei saatu muodostettua.</div>';renderList("fi",d.fi);renderList("world",d.world);renderMap([...(d.fi||[]),...(d.world||[])]);$("updated").textContent=d.updatedAt?"Viimeksi päivitetty "+fmt(d.updatedAt):"Päivitysaika ei saatavilla";$("status").textContent=d.error?"Osa lähteistä ei vastannut":"Uutiskatsaus valmis";if(d.error)$("status").title=d.error;}catch(e){$("status").textContent="Yhteysvirhe";$("top").innerHTML='<div class="empty">Uutisia ei voitu hakea. Varmista, että palvelin on käynnissä.</div>';}}
$("filters").addEventListener("click",event=>{const button=event.target.closest("[data-category]");if(button)setCategory(button.dataset.category);});
$("refresh").addEventListener("click",async()=>{const b=$("refresh");b.disabled=true;b.textContent="Päivitetään…";try{await fetch("/api/refresh",{method:"POST"});}finally{await load();b.disabled=false;b.textContent="Päivitä nyt ↻";}});
load();setInterval(load,5*60*1000);
document.addEventListener("click",e=>{const b=e.target.closest("[data-place]");if(!b)return;if(activeCategory!=="all")setCategory("all");const m=markers.get(b.dataset.place);if(m){$("news-map").scrollIntoView({behavior:"smooth",block:"center"});newsMap.setView(m.getLatLng(),5);m.openPopup();}});
