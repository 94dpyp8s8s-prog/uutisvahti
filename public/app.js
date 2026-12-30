const $ = id => document.getElementById(id);
const fmt = value => value ? new Intl.DateTimeFormat("fi-FI",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)) : "Ei saatavilla";
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function age(date){const h=Math.max(0,Math.floor((Date.now()-new Date(date))/3600000));return h<1?"alle tunti sitten":`${h} h sitten`;}
function card(item,index){return `<article class="news-item"><div class="number">${String(index+1).padStart(2,"0")}</div><div><h3 class="news-title">${esc(item.title)}</h3><p class="summary">${esc(item.summary||item.description||"Avaa alkuperäinen uutinen lisätietoja varten.")}</p><div class="meta"><span class="source">${esc(item.source)}</span><span>·</span><time>${age(item.date)}</time><span>·</span><a class="read" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></div></div></article>`;}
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
function renderMap(items){
  allNewsForMap=items||[];
  const located=visibleNews().filter(x=>Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon)));
  if(!window.L){$("map-note").textContent="Karttakirjastoa ei saatu ladattua. Tarkista verkkoyhteys.";return;}
  if(!newsMap){newsMap=L.map("news-map",{scrollWheelZoom:false}).setView([25,10],2);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(newsMap);}
  newsMap.eachLayer(layer=>{if(layer instanceof L.Marker)newsMap.removeLayer(layer);});
  located.forEach(item=>{
    const regionClass=item.region==="fi"?"fin":"world";
    const icon=L.divIcon({className:"",html:`<span class="news-pin ${regionClass}"></span>`,iconSize:[15,15],iconAnchor:[7,7]});
    const marker=L.marker([Number(item.lat),Number(item.lon)],{icon}).addTo(newsMap);
    marker.bindPopup(`<div class="map-popup"><strong>${esc(item.title)}</strong><p>${esc(item.summary||item.description||"")}</p><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Avaa alkuperäinen uutinen ↗</a></div>`);
  });
  if(located.length){const bounds=L.latLngBounds(located.map(x=>[Number(x.lat),Number(x.lon)]));newsMap.fitBounds(bounds.pad(.18),{maxZoom:5});$("map-note").textContent=`Kartalla ${located.length} sijaintia${activeCategory==="all"?"": " · "+categoryLabel(activeCategory)}. Valitse piste avataksesi uutisen.`;}
  else {$("map-note").textContent=activeCategory==="all"?"Kartalle ei löytynyt vielä uutisia, joiden tapahtumapaikka voidaan tunnistaa luotettavasti.":"Valitusta aiheesta ei löytynyt kartalle sijoitettavia uutisia.";}
  $("map-results").innerHTML=located.length?located.map((item,i)=>`<button class="map-result" type="button" data-index="${allNewsForMap.indexOf(item)}"><span class="result-dot ${item.region==="fi"?"fin":"world"}"></span><span>${esc(item.title)}</span><small>${esc(item.source||"")}</small></button>`).join(""):"";
  $("map-results").querySelectorAll(".map-result").forEach(button=>button.addEventListener("click",()=>{const item=allNewsForMap[Number(button.dataset.index)];if(item&&item.lat!=null&&item.lon!=null){newsMap.setView([Number(item.lat),Number(item.lon)],Math.max(newsMap.getZoom(),5));newsMap.eachLayer(layer=>{if(layer instanceof L.Marker&&layer.getLatLng().lat===Number(item.lat)&&layer.getLatLng().lng===Number(item.lon))layer.openPopup();});}}));
  setTimeout(()=>newsMap.invalidateSize(),100);
}
function setCategory(category){
  activeCategory=category;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
  renderMap(allNewsForMap);
}
async function load(){ $("status").textContent="Päivitetään"; try{const r=await fetch("/api/news");if(!r.ok)throw Error("Uutisten haku epäonnistui");const d=await r.json();$("top").innerHTML=d.top?.length?d.top.map(card).join(""):'<div class="empty">Tilannekuvaa ei saatu muodostettua.</div>';renderList("fi",d.fi);renderList("world",d.world);renderMap([...(d.fi||[]),...(d.world||[])]);$("updated").textContent=d.updatedAt?"Viimeksi päivitetty "+fmt(d.updatedAt):"Päivitysaika ei saatavilla";$("status").textContent=d.error?"Osa lähteistä ei vastannut":"Uutiskatsaus valmis";if(d.error)$("status").title=d.error;}catch(e){$("status").textContent="Yhteysvirhe";$("top").innerHTML='<div class="empty">Uutisia ei voitu hakea. Varmista, että palvelin on käynnissä.</div>';}}
$("filters").addEventListener("click",event=>{const button=event.target.closest("[data-category]");if(button)setCategory(button.dataset.category);});
$("refresh").addEventListener("click",async()=>{const b=$("refresh");b.disabled=true;b.textContent="Päivitetään…";try{await fetch("/api/refresh",{method:"POST"});}finally{await load();b.disabled=false;b.textContent="Päivitä nyt ↻";}});
load();setInterval(load,5*60*1000);
