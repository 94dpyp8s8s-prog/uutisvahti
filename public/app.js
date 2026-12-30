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
const SORT_KEY="uutisvahti-sort-order-v1";
let sortMode=(()=>{try{return localStorage.getItem(SORT_KEY)==="latest"?"latest":"important";}catch{return "important";}})();

const EXPERIENCE=window.UutisvahtiExperience;
const LAST_VISIT_KEY="uutisvahti-previous-visit-v1";
const INTEREST_KEY="uutisvahti-interest-topics-v1";
const DENSITY_KEY="uutisvahti-reader-density-v1";
const previousVisit=(()=>{
  try{const timestamp=Number(localStorage.getItem(LAST_VISIT_KEY));return Number.isFinite(timestamp)&&timestamp>0?timestamp:0;}
  catch{return 0;}
})();
let activeSearch="",selectedTopic="all",selectedCountry="all",selectedSource="all";
let interestTopics=(()=>{
  try{const value=JSON.parse(localStorage.getItem(INTEREST_KEY)||"[]");
    return Array.isArray(value)?value.filter(id=>EXPERIENCE.TOPICS.some(t=>t.id===id)):[];}
  catch{return [];}
})();
let readerDensity=(()=>{
  try{return localStorage.getItem(DENSITY_KEY)==="compact"?"compact":"comfortable";}
  catch{return "comfortable";}
})();
function applyReaderDensity(){
  document.documentElement.dataset.readerDensity=readerDensity;
  const control=$("news-density");if(control)control.value=readerDensity;
}
function persistInterests(){try{localStorage.setItem(INTEREST_KEY,JSON.stringify(interestTopics));}catch{}}
function renderInterestChoices(){
  const target=$("interest-choices");if(!target)return;
  target.innerHTML=EXPERIENCE.TOPICS.map(topic=>
    '<label><input type="checkbox" data-interest="'+topic.id+'" '+
    (interestTopics.includes(topic.id)?"checked":"")+'><span>'+topic.name+'</span></label>').join("");
}
function filterArticles(items){
  const filtered=(items||[]).filter(item=>EXPERIENCE.matchesStory(item,{
    query:activeSearch,topic:selectedTopic,country:selectedCountry,source:selectedSource
  },categoryOf));
  return EXPERIENCE.sortForInterests(filtered,interestTopics,categoryOf,compareNews);
}
function hasActiveNewsFilter(){
  return Boolean(activeSearch||selectedTopic!=="all"||selectedCountry!=="all"||selectedSource!=="all");
}
function syncQuickTopics(){
  document.querySelectorAll("[data-quick-topic]").forEach(button=>{
    const active=button.dataset.quickTopic===selectedTopic;
    button.classList.toggle("is-active",active);
    button.setAttribute("aria-pressed",String(active));
  });
}
function syncNewsFilters(){
  if(!$("news-search"))return;
  const all=currentData?[...currentData.fi,...currentData.world]:[];
  const publishers=[...new Set(all.map(x=>String(x.source||"")).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,"fi"));
  const source=$("news-source"),previous=selectedSource;
  source.innerHTML='<option value="all">Kaikki lähteet</option>'+
    publishers.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join("");
  if(previous!=="all"&&publishers.includes(previous))source.value=previous;
  else{source.value="all";selectedSource="all";}
  $("news-filter-clear").hidden=!hasActiveNewsFilter();
  const indicator=$("header-filter-indicator");
  if(indicator)indicator.textContent=[selectedTopic,selectedCountry,selectedSource].filter(x=>x!=="all").length?"●":"";
  const total=all.filter(x=>EXPERIENCE.matchesStory(x,{
    query:activeSearch,topic:selectedTopic,country:selectedCountry,source:selectedSource
  },categoryOf)).length;
  syncQuickTopics();
  $("news-filter-count").textContent=hasActiveNewsFilter()
    ?total+" uutista vastaa hakua · Suodatus ei muuta yhteistä tärkeimpien tapahtumien tilannekuvaa":"";
}
function initNewsExperience(){
  applyReaderDensity();renderInterestChoices();
  $("news-density").addEventListener("change",event=>{
    readerDensity=event.target.value==="compact"?"compact":"comfortable";
    try{localStorage.setItem(DENSITY_KEY,readerDensity);}catch{}
    applyReaderDensity();
  });
  $("interest-choices").addEventListener("change",event=>{
    const input=event.target.closest("[data-interest]");if(!input)return;
    const topic=input.dataset.interest;
    if(input.checked&&!interestTopics.includes(topic))interestTopics.push(topic);
    if(!input.checked)interestTopics=interestTopics.filter(t=>t!==topic);
    persistInterests();renderCurrent();
  });
  $("quick-topics").addEventListener("click",event=>{
    const button=event.target.closest("[data-quick-topic]");
    if(!button)return;
    const topic=button.dataset.quickTopic;
    selectedTopic=topic;
    $("news-topic").value=topic;
    syncNewsFilters();renderCurrent();
  });
  const filterPanel=$("header-filters");
  const closeFilters=()=>{
    filterPanel.open=false;
    filterPanel.querySelector("summary")?.focus();
  };
  filterPanel.addEventListener("toggle",()=>{
    document.querySelector(".header")?.classList.toggle("filters-open",filterPanel.open);
  });
  $("header-filter-close").addEventListener("click",closeFilters);
  $("header-filter-done").addEventListener("click",closeFilters);
  filterPanel.querySelector(".header-filter-backdrop").addEventListener("click",closeFilters);
  document.addEventListener("pointerdown",event=>{
    if(filterPanel.open&&!filterPanel.contains(event.target))filterPanel.open=false;
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&filterPanel.open){
      filterPanel.open=false;
      filterPanel.querySelector("summary")?.focus();
    }
  });
  const rerender=()=>{syncNewsFilters();renderCurrent();};
  $("news-search").addEventListener("input",event=>{activeSearch=event.target.value.trim();rerender();});
  $("news-topic").addEventListener("change",event=>{selectedTopic=event.target.value;rerender();});
  $("news-country").addEventListener("change",event=>{selectedCountry=event.target.value;rerender();});
  $("news-source").addEventListener("change",event=>{selectedSource=event.target.value;rerender();});
  $("news-filter-clear").addEventListener("click",()=>{
    activeSearch="";selectedTopic="all";selectedCountry="all";selectedSource="all";
    $("news-search").value="";$("news-topic").value="all";$("news-country").value="all";
    rerender();
  });
  const syncOffline=()=>{
    const label=$("offline-status");
    if(label)label.textContent=navigator.onLine
      ?"Tallennetut uutiset ja tiivistelmät ovat käytettävissä offline-tilassa."
      :"Olet offline-tilassa. Tallennetut uutiset ovat edelleen luettavissa.";
  };
  window.addEventListener("online",syncOffline);
  window.addEventListener("offline",syncOffline);
  syncOffline();
}
const PAGE_SIZE=5;
const visibleCounts={fi:PAGE_SIZE,world:PAGE_SIZE};
let currentData=null;
let currentBriefing=[];
let currentDigest=null,currentYearReview=null,briefingStatus=null,digestPolls=0,digestTimer=null;
let yearReviewPolls=0,yearReviewTimer=null,yearTimelineExpanded=false;
const newsTimestamp=item=>Date.parse(item.date)||0;
const seenTimestamp=item=>Date.parse(item.firstSeenAt||item.date)||0;
function compareNews(a,b){
  return sortMode==="latest"
    ? seenTimestamp(b)-seenTimestamp(a)||newsTimestamp(b)-newsTimestamp(a)
    : (b.importance||0)-(a.importance||0)||newsTimestamp(b)-newsTimestamp(a);
}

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
const feedCategories={
  auto:"Automaattinen",politics:"Politiikka",economy:"Talous",
  security:"Turvallisuus",technology:"Teknologia",environment:"Ympäristö",
  health:"Terveys",sports:"Urheilu",culture:"Kulttuuri",other:"Muu"
};
const feedCategoryOptions=selected=>Object.entries(feedCategories).map(([id,label])=>
  '<option value="'+id+'" '+(id===selected?'selected':'')+'>'+label+'</option>').join("");
function renderCustomFeeds(){
  const target=$("custom-feed-list");if(!target)return;
  const feeds=customFeeds();
  target.innerHTML=feeds.length?feeds.map((feed,i)=>'<div class="custom-feed-row custom-feed-editor">'+
    '<label class="source-choice"><input type="checkbox" data-custom-toggle="'+i+'" '+
    (sourceActive(feed.url)?"checked":"")+' aria-label="Käytä lähdettä '+esc(feed.source)+'">'+
    '<span><strong>'+esc(feed.source)+'</strong><small>'+esc(feed.location?.name||"")+' · '+esc(feed.url)+'</small></span></label>'+
    '<button type="button" class="feed-edit" data-edit-feed="'+i+'" aria-label="Muokkaa RSS-lähdettä '+esc(feed.source)+'">Muokkaa</button>'+
    '<button type="button" class="feed-remove" data-remove-feed="'+i+'">Poista</button>'+
    '<form class="custom-feed-edit-form" data-feed-edit-form="'+i+'" hidden>'+
      '<label>Uusi nimi<input name="name" maxlength="80" required value="'+esc(feed.source)+'"></label>'+
      '<label>Osasto<select name="category">'+feedCategoryOptions(feed.category||"auto")+'</select></label>'+
      '<button type="submit">Tallenna</button>'+
      '<button type="button" data-cancel-feed="'+i+'">Peruuta</button>'+
    '</form></div>').join(""):"<p class='map-note'>Ei omia syötteitä.</p>";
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
  const combined=[...(d.fi||[]),...(d.world||[]),...(custom.items||[])]
    .filter(item=>sourceActive(item.sourceUrl || (availableSources.find(s=>s.source===item.source)||customFeeds().find(s=>s.source===item.source))?.url || ""));
  const unique=[...new Map(combined.map(x=>[articleKey(x),x])).values()];
  unique.sort(compareNews);
  const recent=unique.filter(item=>Date.now()-newsTimestamp(item)<=24*3600*1000 && newsTimestamp(item)<=Date.now()+3600*1000);
  return {
    fi:unique.filter(x=>x.region==="fi"),
    world:unique.filter(x=>x.region==="world"),
    top:recent.slice(0,3)
  };
}

// Remove generic source-introductions from already cached AI summaries.
// Keep the news claim and any attribution that affects its certainty.
function directNewsText(value){
  const original=String(value||"").trim();
  const cleaned=original.replace(
    /^(?:(?:käytettävissä olevien|saatavilla olevien)\s+)?(?:rss[- ](?:uutis)?lähteiden|uutislähteiden|uutisaineiston|lähteiden)\s+(?:mukaan|perusteella)\s*(?:on\s+(?:havaittavissa|nähtävissä|todettavissa),?\s*että\s*)?[,:\s]*/iu,""
  ).replace(/^(?:uutisista|aineistosta)\s+(?:käy\s+ilmi|ilmenee|on\s+havaittavissa),?\s*että\s*/iu,"");
  return cleaned.replace(/^\p{Ll}/u,letter=>letter.toLocaleUpperCase("fi"));
}

function showDailyDigest(){
  const target=$("daily-digest-text"),meta=$("daily-digest-meta");
  if(!target||!meta)return;
  const d=currentDigest||{};
  target.replaceChildren();
  const available=Array.isArray(d.highlights)?d.highlights:[];
  if(available.length){
    const list=document.createElement("ol");
    list.className="weekly-digest-highlights";
    for(const entry of available.slice(0,9)){
      if(!entry||!entry.title)continue;
      const li=document.createElement("li"),link=document.createElement("a");
      link.textContent=String(entry.title);
      const url=String(entry.url||"");
      if(/^https?:\/\//i.test(url)){link.href=url;link.target="_blank";link.rel="noopener noreferrer";}
      const date=Date.parse(entry.date),small=document.createElement("small");
      small.textContent=[Number.isFinite(date)?new Date(date).toLocaleDateString("fi-FI"):"",entry.source]
        .filter(Boolean).join(" · ");
      li.append(link,small);list.appendChild(li);
    }
    target.appendChild(list);
  }else{
    const status=document.createElement("p");status.className="weekly-digest-note";
    status.textContent=d.status==="error"
      ?"Viikon uutiskatsausta ei saatu haettua. Uutisten latausta yritetään uudelleen."
      :"Viimeisten 7 päivän uutisia haetaan…";
    target.appendChild(status);
  }
  if(d.status==="ready"&&typeof d.summary==="string"){
    const details=document.createElement("details");
    details.className="weekly-digest-details";
    const summary=document.createElement("summary");
    summary.textContent="Lue viikon yhteenveto";
    const paragraph=document.createElement("p");
    paragraph.textContent=directNewsText(d.summary);
    details.append(summary,paragraph);
    target.appendChild(details);
  }
  meta.textContent=available.length+" uutista · Viimeiset 7 päivää"+
    (d.generatedAt?" · Päivitetty "+fmt(d.generatedAt):"");
}

// An excerpt, never a fabricated or reworded headline. Full title remains available.
function yearTimelineShortTitle(title,maxWords=9){
  const words=String(title||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);
  if(words.length<=maxWords)return words.join(" ");
  return words.slice(0,maxWords).join(" ").replace(/[,:;–—-]+$/,"")+"…";
}

function showYearTimeline(){
  const target=$("year-timeline"),count=$("year-timeline-count");
  if(!target||!count)return;
  // Latest events appear first, with one continuous vertical axis.
  const now=Date.now();
  const earliest=now-365*24*3600000;
  const events=(Array.isArray(currentYearReview?.timelineEvents)
    ?currentYearReview.timelineEvents:[])
    .filter(item=>item&&item.title&&Number.isFinite(Date.parse(item.date))&&
      Date.parse(item.date)>earliest&&Date.parse(item.date)<=now+3600000)
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  target.replaceChildren();
  count.textContent=events.length+" tapahtumaa"+(events.length<30?" · lähdeaineistoa on alle 30":"");
  const expand=$("year-timeline-expand"),retry=$("year-timeline-retry");
  expand.hidden=events.length<=5;
  expand.setAttribute("aria-expanded",String(yearTimelineExpanded));
  expand.textContent=yearTimelineExpanded?"Näytä vähemmän":"Näytä koko aikajana ("+events.length+")";
  retry.hidden=events.length>=30;
  if(!events.length){
    const empty=document.createElement("p");
    empty.className="year-timeline-note";
    empty.textContent=currentYearReview?.sourceErrors?.length
      ?"12 kuukauden historia-aineiston haku epäonnistui. Uusi yritys tehdään automaattisesti; RSS-arkistossa ei ole vielä päivättyjä tapahtumia."
      :"Aikajanan tapahtumia ei ole vielä saatu lähteistä. Näkymä täydentyy, kun historiallisen aineiston haku onnistuu.";
    target.appendChild(empty);
    return;
  }
  const track=document.createElement("div");
  track.className="year-timeline-track";
  let lastMonth="";
  for(const entry of events.slice(0,yearTimelineExpanded?events.length:5)){
    const date=new Date(entry.date);
    const monthKey=entry.date.slice(0,7);
    if(monthKey!==lastMonth){
      lastMonth=monthKey;
      const heading=document.createElement("h4");
      heading.className="year-timeline-month-heading";
      heading.textContent=date.toLocaleDateString("fi-FI",{
        month:"long",year:"numeric",timeZone:"UTC"
      });
      track.appendChild(heading);
    }
    const card=document.createElement("article");
    card.className="year-timeline-event";
    const dot=document.createElement("span");
    dot.className="year-timeline-event-dot";
    dot.setAttribute("aria-hidden","true");
    const content=document.createElement("div");
    content.className="year-timeline-event-content";
    const time=document.createElement("time");
    time.dateTime=entry.date;
    time.textContent=date.toLocaleDateString("fi-FI",{
      day:"numeric",month:"numeric",year:"numeric",timeZone:"UTC"
    });
    let link=document.createElement("a");
    link.className="year-timeline-link";
    link.textContent=yearTimelineShortTitle(entry.title);
    link.title=String(entry.title);
    link.setAttribute("aria-label",String(entry.title));
    const url=String(entry.url||"");
    if(/^https?:\/\//i.test(url)){
      link.href=url;link.target="_blank";link.rel="noopener noreferrer";
    }else{
      const title=document.createElement("strong");
      title.className="year-timeline-link";
      title.textContent=link.textContent;
      title.title=String(entry.title);
      title.setAttribute("aria-label",String(entry.title));
      link=title;
    }
    const source=document.createElement("span");
    source.className="year-timeline-source";
    source.textContent=String(entry.source||"Lähde");
    content.append(time,link,source);
    card.append(dot,content);
    track.appendChild(card);
  }
  target.appendChild(track);
}

function showYearReview(){
  const meta=$("year-review-meta");
  if(!meta)return;
  showYearTimeline();
  const d=currentYearReview||{},months=Number(d.monthsCovered)||0;
  let label=months+" kuukauden aineisto.";
  if(d.partial)label+=" Kattavuus on osittainen.";
  if(d.sourceErrors?.length)label+=" Ulkoisen vuosilähteen haku epäonnistui; näytetään saatavilla oleva aineisto.";
  meta.textContent=label+" Lähteet: ";
  const sources=Array.isArray(d.externalSources)?d.externalSources:[];
  let shown=0;
  for(const url of sources){
    if(!/^https:\/\/en\.wikipedia\.org\/wiki\/20\d\d$/.test(url))continue;
    if(shown++)meta.append(" · ");
    const a=document.createElement("a");
    a.href=url;a.textContent="Wikipedia "+url.slice(-4);
    a.target="_blank";a.rel="noopener noreferrer";
    meta.appendChild(a);
  }
  if(shown){
    meta.append(" (");
    const license=document.createElement("a");
    license.href="https://creativecommons.org/licenses/by-sa/4.0/";
    license.textContent="CC BY-SA 4.0";license.target="_blank";license.rel="noopener noreferrer";
    meta.appendChild(license);meta.append(").");
  }else if(d.sourceErrors?.length)meta.append("Historiatiedot osittain saatavilla.");
}

function refreshYearReviewWhenReady(){
  if(yearReviewTimer){clearTimeout(yearReviewTimer);yearReviewTimer=null;}
  if((currentYearReview?.timelineEvents?.length>=30&&currentYearReview?.externalFetchedAt)||yearReviewPolls>=30)return;
  yearReviewTimer=setTimeout(async()=>{
    yearReviewTimer=null;yearReviewPolls++;
    try{
      const response=await fetch("/api/news",{cache:"no-store"});
      if(response.ok){
        const d=await response.json();
        currentYearReview=d.yearReview||null;showYearReview();
      }
    }catch(error){console.warn("Vuosikatsauksen tilan tarkistus epäonnistui:",error.message);}
    refreshYearReviewWhenReady();
  },12000);
}
function refreshDigestWhenReady(){
  if(digestTimer){clearTimeout(digestTimer);digestTimer=null;}
  if(["ready","no_api_key","error"].includes(currentDigest?.status)||digestPolls>=5)return;
  digestTimer=setTimeout(async()=>{
    digestTimer=null;digestPolls++;
    try{
      const response=await fetch("/api/news",{cache:"no-store"});
      if(!response.ok)return;
      const data=await response.json();
      currentDigest=data.dailyDigest||null;
      briefingStatus=data.briefingStatus||briefingStatus;
      showDailyDigest();
      if(Array.isArray(data.briefing?.entries)&&data.briefing.entries.length){
        currentBriefing=data.briefing.entries;renderCurrent();
      }
    }catch(error){console.warn("AI-katsauksen tilan tarkistus epäonnistui:",error.message);}
    refreshDigestWhenReady();
  },12000);
}

function renderCurrent(){
  if(!currentData)return;
  const {fi,world,top}=currentData;
  const filteredFi=filterArticles(fi),filteredWorld=filterArticles(world);
  const visibleFi=filteredFi.slice(0,visibleCounts.fi);
  const visibleWorld=filteredWorld.slice(0,visibleCounts.world);
  // The map and its viewport results include all fetched active stories, not
  // only the five headlines currently expanded in the news columns.
  const mapNews=[...new Map([...top,...fi,...world].map(item=>[articleKey(item),item])).values()];
  articleColors=new Map(mapNews.map((item,i)=>[articleKey(item),palette[i%palette.length]]));
  const briefing=activeBriefingEntries(currentBriefing,Date.now());
  const label=$("briefing-count");
  if(label)label.textContent=briefing.length+(briefing.some(x=>x.provisional)?" NOSTOA":" TAPAHTUMAA");
  $("top").innerHTML=briefing.length?briefing.map((entry,i)=>{
    const item=entry.article;
    const sourceCount=Number(entry.sourceCount)||1;
    const ttl=briefingTimestamp(entry.expiresAt)-Date.now();
    const hours=Math.max(1,Math.ceil(ttl/3600000));
    const older=entry.older===true;
    const provisional=entry.provisional===true;
    const aiReady=typeof entry.aiSummary==="string"&&entry.aiSummary.trim().length>0;
    // A prepared RSS event brief is shown here as a preview. Do not store it
    // in the article-expansion summary cache: opening the headline must fetch
    // and summarize the original publisher article when available.
    const teaser=aiReady?directNewsText(entry.aiSummary):String(item.description||item.summary||"").slice(0,320);
    const summaryLabel=aiReady?"Yhteenveto":"Kuvaus";
    return '<div class="briefing-entry"><div class="briefing-meta">'+
      '<span>'+String(i+1).padStart(2,"0")+(older?" · Vanhempi uutinen":provisional?" · Tilapäinen":"")+'</span>'+
      '<span>'+(provisional?"Julkaistu "+fmt(item.date):"Esillä vielä enintään "+hours+" h")+'</span></div>'+
      card(item,i,true)+
      (teaser?'<div class="briefing-summary"><span class="briefing-summary-label">'+esc(summaryLabel)+
        '</span><p>'+esc(teaser)+'</p></div>':"")+
      (sourceCount>1&&!provisional?'<p class="briefing-stability">'+sourceCount+' uutislähdettä</p>':"")+
      '</div>';
  }).join("")
    :'<div class="empty">'+(briefingStatus?.state==="feed_error"?"RSS-uutisten haku ei onnistunut. Päivitä sivu hetken kuluttua.":briefingStatus?.recent24h===0?"Viimeisen 24 tunnin uutisia ei ole saatavilla käytetyistä lähteistä.":"Tilannekuvan muodostus on kesken.")+'</div>';
  renderList("fi",visibleFi);
  renderList("world",visibleWorld);
  const fiButton=$("more-fi"),worldButton=$("more-world");
  fiButton.hidden=filteredFi.length<=visibleCounts.fi;
  worldButton.hidden=filteredWorld.length<=visibleCounts.world;
  fiButton.textContent=`Näytä lisää (${Math.min(PAGE_SIZE,filteredFi.length-visibleCounts.fi)} uutista) ↓`;
  worldButton.textContent=`Näytä lisää (${Math.min(PAGE_SIZE,filteredWorld.length-visibleCounts.world)} uutista) ↓`;
  $("fi-count").textContent=`${visibleFi.length} / ${filteredFi.length} UUTISTA`;
  $("world-count").textContent=`${visibleWorld.length} / ${filteredWorld.length} UUTISTA`;
  $("snapshot-title").textContent="Juuri nyt tärkeintä";
  $("sort-order").value=sortMode;
  // Update marker data even when the map tab is hidden.
  allNewsForMap=mapNews;
  if(!$("view-map").hidden)renderMap(mapNews);
  refreshSaved();
}

function setupFeedEditor(){
  renderCustomFeeds();
  $("feed-form").addEventListener("submit",e=>{
    e.preventDefault();
    const source=$("feed-name").value.trim(),url=$("feed-url").value.trim(),
      region=$("feed-region").value,city=$("feed-location").value,
      category=$("feed-category").value;
    const message=$("feed-message"),existing=customFeeds(),coords=cityLocations[city];
    if(existing.length>=5){message.textContent="Enintään viisi omaa syötettä.";return;}
    if(!/^https:\/\/[^\s]+$/i.test(url)){message.textContent="Anna julkinen HTTPS-osoite.";return;}
    if(existing.some(f=>f.url===url)){message.textContent="Syöte on jo lisätty.";return;}
    existing.push({source,url,region,category,language:region==="fi"?"fi":"en",location:{name:city,lat:coords[0],lon:coords[1]}});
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
    const edit=e.target.closest("[data-edit-feed]");
    const cancel=e.target.closest("[data-cancel-feed]");
    const button=edit||cancel;if(!button)return;
    const index=Number(edit?edit.dataset.editFeed:cancel.dataset.cancelFeed);
    const form=$("custom-feed-list").querySelector('[data-feed-edit-form="'+index+'"]');
    if(form)form.hidden=!edit;
  });
  $("custom-feed-list").addEventListener("submit",e=>{
    const form=e.target.closest("[data-feed-edit-form]");
    if(!form)return;
    e.preventDefault();
    const index=Number(form.dataset.feedEditForm),feeds=customFeeds();
    const item=feeds[index];if(!item)return;
    const name=String(form.elements.namedItem("name")?.value||"").trim().slice(0,80);
    const category=String(form.elements.namedItem("category")?.value||"auto");
    if(!name||!Object.hasOwn(feedCategories,category))return;
    feeds[index]={...item,source:name,category};
    try{
      saveFeeds(feeds);
      $("feed-message").textContent="Lähteen nimi ja osasto tallennettu.";
      load();
    }catch(error){$("feed-message").textContent="RSS-lähteen muokkaus ei tallentunut.";}
  });
  $("custom-feed-list").addEventListener("click",e=>{
    const button=e.target.closest("[data-remove-feed]");if(!button)return;
    const feeds=customFeeds();const removed=feeds.splice(Number(button.dataset.removeFeed),1)[0];
    if(removed)setSourceActive(removed.url,true);
    saveFeeds(feeds);$("feed-message").textContent="Syöte poistettu.";load();
  });
}

const articleKey=item=>String(item.url||item.title);
const BOOKMARK_KEY="uutisvahti-bookmarks-v1",READ_KEY="uutisvahti-read-news-v1";
function loadStoredArray(key){
  try{const items=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(items)?items:[];}catch{return [];}
}
// A bounded snapshot makes bookmarked stories available after an RSS feed rotates.
const bookmarks=new Map(loadStoredArray(BOOKMARK_KEY).filter(x=>x&&typeof x.url==="string"&&x.url.startsWith("http")).slice(0,100).map(x=>[x.url,x]));
const readNews=new Set(loadStoredArray(READ_KEY).filter(x=>typeof x==="string").slice(-1200));
function storeBookmarks(){try{localStorage.setItem(BOOKMARK_KEY,JSON.stringify([...bookmarks.values()].slice(-100)));}catch{}}
function storeRead(){try{localStorage.setItem(READ_KEY,JSON.stringify([...readNews].slice(-1200)));}catch{}}
function findArticle(url){
  if(currentData){
    const article=[...currentData.top,...currentData.fi,...currentData.world].find(x=>articleKey(x)===url);
    if(article)return article;
  }
  const pinned=currentBriefing.find(entry=>articleKey(entry.article||{})===url)?.article;
  return pinned||bookmarks.get(url);
}
function refreshSaved(){
  const target=$("saved-news");if(!target)return;
  const items=[...bookmarks.values()].reverse();
  $("saved-count").textContent=items.length+" UUTISTA";
  target.innerHTML=items.length?items.map((item,index)=>card(item,index)).join("")
    :'<div class="empty">Ei vielä tallennettuja uutisia. Napauta uutisen vieressä olevaa kirjanmerkkiä.</div>';
}
function setBookmarked(url){
  if(bookmarks.has(url))bookmarks.delete(url);
  else{
    const article=findArticle(url);if(!article)return;
    const {url:link,title,description,summary,date,source,region,places,sourceLocation,importance}=article;
    const offlineSummary=aiSummaries.get(url)?.summary||article.offlineSummary||summary||description||"";
    bookmarks.set(url,{url:link,title,description,summary,date,source,region,places,sourceLocation,importance,offlineSummary:String(offlineSummary).slice(0,3500)});
  }
  while(bookmarks.size>100)bookmarks.delete(bookmarks.keys().next().value);
  storeBookmarks();refreshSaved();
  for(const button of document.querySelectorAll("[data-bookmark]")){
    if(button.dataset.bookmark!==url)continue;
    const saved=bookmarks.has(url);
    button.classList.toggle("saved",saved);
    button.setAttribute("aria-pressed",String(saved));
    button.setAttribute("aria-label",saved?"Poista uutinen tallennetuista":"Tallenna uutinen");
    button.textContent=saved?"★":"☆";
  }
}
function markRead(url){
  readNews.delete(url);readNews.add(url);
  while(readNews.size>1200)readNews.delete(readNews.values().next().value);
  storeRead();
  for(const node of document.querySelectorAll(".news-item")){
    if(node.querySelector("details[data-article-key]")?.dataset.articleKey===url)
      {node.classList.add("is-read");node.classList.remove("has-new");}
  }
}
function showView(name){
  if(!["news","map"].includes(name))name="news";
  for(const panel of document.querySelectorAll(".view-panel")){
    panel.hidden=panel.id!=="view-"+name;
  }
  for(const button of document.querySelectorAll(".app-tab")){
    const selected=button.dataset.tab===name;
    button.classList.toggle("active",selected);
    if(selected)button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }

  if(name==="map"){
    if(newsMap)setTimeout(()=>{newsMap.invalidateSize();renderMap(allNewsForMap);},70);
    else if(allNewsForMap.length)renderMap(allNewsForMap);
  }
  window.scrollTo({top:0,behavior:"auto"});
}
document.querySelector(".app-tabs")?.addEventListener("click",event=>{
  const button=event.target.closest("[data-tab]");
  if(button)showView(button.dataset.tab);
});
document.addEventListener("click",event=>{
  const bookmark=event.target.closest("[data-bookmark]");
  if(bookmark){event.preventDefault();event.stopPropagation();setBookmarked(bookmark.dataset.bookmark);}
});

function openNewsReader(key){
  const item=findArticle(key);if(!item)return;
  const dialog=$("reader-dialog"),content=$("reader-content");
  if(!dialog||!content)return;
  const response=aiSummaries.get(key);
  const summary=directNewsText(response?.summary||item.offlineSummary||item.summary||item.description)||
    "Tiivistelmää ei ole saatavilla. Lue alkuperäinen uutinen.";
  const provenance=response?.ai?
    (response.scope==="Alkuperäinen artikkeli"?"AI-tiivistelmä alkuperäisestä artikkelista":"AI-tiivistelmä RSS-kuvauksesta")
    :item.offlineSummary?"Tallennettu tiivistelmä":"Kuvaus";
  const related=EXPERIENCE.eventTimeline(currentData?
    [...currentData.fi,...currentData.world,...currentData.top]:[item],item)
    .filter(x=>articleKey(x)!==key);
  const timeline=related.length?
    '<details class="event-timeline"><summary>Tapahtuman aikajana ('+(related.length+1)+' uutista)</summary><ol>'+
    [...related,item].sort((a,b)=>newsTimestamp(a)-newsTimestamp(b))
    .map(x=>'<li><time datetime="'+esc(x.date||"")+'">'+esc(fmt(x.date))+
       '</time> · <a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(x.title)+'</a></li>').join("")+
    '</ol></details>':"";
  content.dataset.articleKey=key;
  content.innerHTML='<div class="reader-kicker">'+esc(provenance)+'</div>'+
    '<h2>'+esc(item.title)+'</h2>'+
    '<div class="reader-metadata">'+esc(item.source||"Uutislähde")+' · '+esc(fmt(item.date))+'</div>'+
    '<p class="reader-body">'+esc(summary)+'</p>'+
    timeline+
    '<a class="reader-original" href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">Avaa alkuperäinen uutinen ↗</a>';
  if(!dialog.open)dialog.showModal();
}
document.addEventListener("click",event=>{
  const button=event.target.closest?.("[data-reader]");
  if(button){event.preventDefault();openNewsReader(button.dataset.reader);}
});

// Summary requests are triggered only when a reader expands a headline.
const aiSummaries=new Map(),summaryRequests=new Map();
function paintSummary(key,result){
  for(const details of document.querySelectorAll("details.news-details")){
    if(details.dataset.articleKey!==key)continue;
    const label=details.querySelector(".summary-label"),text=details.querySelector(".summary");
    if(text&&typeof result.summary==="string")text.textContent=directNewsText(result.summary);
    const reader=$("reader-content");
    if(reader?.dataset.articleKey===key&&typeof result.summary==="string"){
      const body=reader.querySelector(".reader-body");
      if(body)body.textContent=directNewsText(result.summary);
    }
    if(label)label.textContent=result.ai
      ?result.scope==="Alkuperäinen artikkeli"
        ?"AI-tiivistelmä alkuperäisestä uutisartikkelista"
        :"AI-tiivistelmä RSS-kuvauksesta · alkuperäistä artikkelia ei saatu luettua"
      :"RSS-kuvaus · AI ei käytössä";
    const note=details.querySelector(".summary-error");
    if(note){
      note.textContent=result.articleUnavailable
        ?"Alkuperäisen artikkelin lukeminen ei onnistunut ("+String(result.reason||"julkaisijan rajoitus").slice(0,160)+"). Tiivistelmä perustuu RSS-kuvaukseen."
        :result.ai?"":result.reason||"Tekoälytiivistystä ei ollut saatavilla.";
      note.hidden=Boolean(result.ai&&!result.articleUnavailable);
    }
  }
}
async function loadSummary(key){
  if(aiSummaries.has(key)){paintSummary(key,aiSummaries.get(key));return;}
  if(!navigator.onLine){
    const saved=bookmarks.get(key);
    if(saved?.offlineSummary)paintSummary(key,{ai:false,summary:saved.offlineSummary,
      reason:"Tallennettu tiivistelmä, käytettävissä offline-tilassa."});
    return;
  }
  if(summaryRequests.has(key))return summaryRequests.get(key);
  for(const details of document.querySelectorAll("details.news-details")){
    if(details.dataset.articleKey===key&&details.open){
      const label=details.querySelector(".summary-label");
      if(label)label.textContent="Luetaan alkuperäistä uutista ja laaditaan AI-tiivistelmää…";
    }
  }
  const task=(async()=>{
    try{
      const response=await fetch("/api/summary?url="+encodeURIComponent(key),{cache:"no-store"});
      if(!response.ok)throw Error("Tiivistelmän haku epäonnistui");
      const data=await response.json();
      if(typeof data.summary==="string"&&data.summary.trim()){
        if(data.ai)aiSummaries.set(key,data);
        // Keep only brief summary text in the local bookmark, never store full
        // publisher articles, and avoid spending AI credits while offline.
        if(bookmarks.has(key)){
          bookmarks.set(key,{...bookmarks.get(key),offlineSummary:data.summary.slice(0,3500)});
          storeBookmarks();refreshSaved();
        }
        paintSummary(key,data);
      }
    }catch(error){
      // Keep RSS fallback visible and explain what failed, rather than silently reverting.
      for(const details of document.querySelectorAll("details.news-details")){
        if(details.dataset.articleKey===key){
          const label=details.querySelector(".summary-label");
          if(label)label.textContent="RSS-kuvaus · AI ei käytössä";
          const note=details.querySelector(".summary-error");
          if(note){note.textContent="Tiivistelmän hakuyhteys ei vastannut. Tarkista palvelimen tila tai yritä myöhemmin.";note.hidden=false;}
        }
      }
    }finally{summaryRequests.delete(key);}
  })();
  summaryRequests.set(key,task);return task;
}
document.addEventListener("toggle",event=>{
  const details=event.target;
  if(details?.matches?.("details.news-details")&&details.open){
    markRead(details.dataset.articleKey);
    loadSummary(details.dataset.articleKey);
  }
},true);

document.addEventListener("click",event=>{
  const summary=event.target.closest?.("summary.news-toggle");
  if(!summary)return;
  const details=summary.closest("details.news-details");
  if(!details)return;
  // Browser toggles details after the click, so remember the next state.
  const key=details.dataset.articleKey;
  if(details.open)expandedArticleKeys.delete(key);
  else expandedArticleKeys.add(key);
});

const markerKey=(item,p)=>JSON.stringify([articleKey(item),placeKey(p)]);
const articleColor=item=>articleColors.get(articleKey(item))||"#475569";
// Native details/summary works with touch, keyboard and screen readers.
let expandedArticleKeys=new Set();
function card(item,index,plainNumber=false){
  const key=articleKey(item),expanded=expandedArticleKeys.has(key)?" open":"";
  const saved=bookmarks.has(key),read=readNews.has(key);
  const cachedSummary=aiSummaries.get(key);
  const summary=directNewsText(cachedSummary?.summary||item.offlineSummary||item.summary||item.description)||
    "Avaa alkuperäinen uutinen lisätietoja varten.";
  const summaryLabel=cachedSummary?.ai
    ?(cachedSummary.scope==="Alkuperäinen artikkeli"?"AI-tiivistelmä alkuperäisestä uutisartikkelista":"AI-tiivistelmä RSS-kuvauksesta")
    :"Kuvaus";
  const places=(item.places||[]).map(p=>`<button class="place-link" type="button" data-place="${esc(markerKey(item,p))}">${esc(p.name)} ↗</button>`).join("");
  const isNew=!read&&EXPERIENCE.isNewSince(item,previousVisit);
  const related=EXPERIENCE.eventTimeline(currentData?
    [...currentData.fi,...currentData.world,...currentData.top]:[item],item)
    .filter(x=>articleKey(x)!==key);
  const timeline=related.length?
    '<details class="event-timeline"><summary>Tapahtuman aikajana ('+(related.length+1)+' uutista)</summary><ol>'+
    [...related,item].sort((a,b)=>newsTimestamp(a)-newsTimestamp(b))
    .map(x=>'<li><time datetime="'+esc(x.date||"")+'">'+esc(fmt(x.date))+
       '</time> · <a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(x.title)+'</a></li>').join("")+
    '</ol></details>':"";
  return `<article class="news-item${read?" is-read":""}${isNew?" has-new":""}">
    <div class="number">${plainNumber?index+1:String(index+1).padStart(2,"0")}</div>
    <details class="news-details" data-article-key="${esc(key)}"${expanded}>
      <summary class="news-toggle">
        <span class="news-title"><span class="article-dot" style="background:${articleColor(item)}" aria-hidden="true"></span> ${esc(item.title)}</span>
        <span class="news-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div class="news-expanded">
        <div class="summary-label">${summaryLabel}</div>
        <p class="summary">${esc(summary)}</p>
        <p class="summary-error" role="status" hidden></p>
        <div class="meta"><span class="source">${esc(item.source)}</span><span>·</span><time datetime="${esc(item.date||"")}">${age(item.date)}</time><span>·</span><a class="read" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Alkuperäinen uutinen ↗</a></div>
        ${places?`<div class="meta">${places}</div>`:""}
        <button type="button" class="reader-launch" data-reader="${esc(key)}">Avaa lukutila</button>
        ${timeline}
      </div>
    </details>
    <button class="bookmark-toggle${saved?" saved":""}" type="button" data-bookmark="${esc(key)}"
      aria-label="${saved?"Poista uutinen tallennetuista":"Tallenna uutinen"}" aria-pressed="${saved}">${saved?"★":"☆"}</button>
  </article>`;
}
function renderList(id,items){$(id).innerHTML=items?.length?items.map(card).join(""):'<div class="empty">Valituista lähteistä ei löytynyt uutisia viimeisen seitsemän vuorokauden ajalta.</div>';}
let newsMap;
let allNewsForMap=[];
let activeCategory="all";
const categories=[
  {id:"politics",label:"Politiikka",re:/politic|election|government|parliament|minister|president|hallitus|eduskunta|vaalit|presidentti|ministeri/},
  {id:"security",label:"Turvallisuus",re:/war|military|attack|conflict|defen[cs]e|nato|ukraine|russia|sota|hyökkäys|puolustus|turvallisuus|asevoim/},
  {id:"economy",label:"Talous",re:/econom|business|market|finance|inflation|interest rate|trade|talous|yritys|pörssi|inflaatio|korko|kauppa/},
  {id:"technology",label:"Teknologia",re:/technolog|artificial intelligence|\bai\b|cyber|digital|technology|tekoäly|teknologia|digitaal|kyber/},
  {id:"environment",label:"Ympäristö",re:/climate|environment|weather|energy|nature|ilmasto|ympäristö|sää|energia|luonto/},
  {id:"health",label:"Terveys",re:/health|sairau|tervey|terveys|medical|lääke|hospital/},
  {id:"sports",label:"Urheilu",re:/sport|urheil|football|jääkiekko|olympic|olympia|kilpailu/},
  {id:"culture",label:"Kulttuuri",re:/culture|kulttuur|elokuva|musiikki|taide|kirja|festival/}
];
function categoryOf(item){
  if(item.category && (categories.some(c=>c.id===item.category)||["health","sports","culture","other"].includes(item.category))) return item.category;
  const text=`${item.title||""} ${item.summary||""} ${item.description||""}`.toLowerCase();
  return (categories.find(c=>c.re.test(text))||{id:"other"}).id;
}
function categoryLabel(id){return categories.find(c=>c.id===id)?.label||"Muut";}
function visibleNews(){return activeCategory==="all"?allNewsForMap:allNewsForMap.filter(x=>categoryOf(x)===activeCategory);}
let mapLayers, baseLayer, markers = new Map();
const MAP_STYLE_KEY="uutisvahti-map-style-v1",MAP_PINS_KEY="uutisvahti-map-pins-v1";
function mapPref(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
let mapStyle=mapPref(MAP_STYLE_KEY,"road");
if(!["road","terrain","satellite"].includes(mapStyle))mapStyle="road";
let pinsVisible=mapPref(MAP_PINS_KEY,"yes")!=="no";
const mapStyles={
  road:{url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    options:{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}},
  terrain:{url:"https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    options:{subdomains:"abc",maxNativeZoom:17,maxZoom:19,
      attribution:'&copy; <a href="https://opentopomap.org/">OpenTopoMap</a> · &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · SRTM'}},
  satellite:{url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    options:{maxNativeZoom:19,maxZoom:19,
      attribution:'Imagery &copy; <a href="https://www.esri.com/">Esri</a> and imagery providers'}}
};
const placeKey=p=>`${p.lat},${p.lon}`;
function updateBaseLayer(){
  if(!newsMap)return;
  if(baseLayer)newsMap.removeLayer(baseLayer);
  const style=mapStyles[mapStyle]||mapStyles.road;
  baseLayer=L.tileLayer(style.url,style.options).addTo(newsMap);
}
// In city mode the list displays all matched stories for one exact location.
// In area mode it follows the map viewport, zoom level and category filters.
let selectedCityKey=null;
function renderViewportNews(){
  const target=$("map-results"),counter=$("map-results-count"),heading=$("map-results-heading"),hint=$("map-results-hint");
  if(!target||!counter||!newsMap)return;
  const bounds=newsMap.getBounds(),matched=[];
  let cityName="";
  for(const item of visibleNews()){
    // An event location is different from the publisher's headquarters.
    const places=(item.places||[]).filter(p=>
      Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&
      (selectedCityKey?placeKey(p)===selectedCityKey:bounds.contains([p.lat,p.lon])));
    if(places.length){matched.push({item,places});if(selectedCityKey&&!cityName)cityName=places[0].name;}
  }
  matched.sort((a,b)=>compareNews(a.item,b.item));
  if(selectedCityKey&&!cityName)selectedCityKey=null;
  if(heading)heading.textContent=selectedCityKey?cityName+" – uutiset":"Alueen uutiset";
  counter.textContent=matched.length+" uutista"+(selectedCityKey?"":" · zoom "+newsMap.getZoom());
  target.scrollTop=0;
  if(!matched.length){
    target.innerHTML='<p class="empty">Tällä kartta-alueella ei ole paikannettuja uutisia. Loitonna tai siirrä karttaa.</p>';
    if(hint)hint.hidden=true;
    return;
  }
  // Do not truncate city results; the compact scroll area displays about five rows.
  const LIMIT=selectedCityKey?matched.length:Math.min(50,matched.length);
  target.innerHTML=matched.slice(0,LIMIT).map(({item,places})=>
    `<article class="map-area-item">
      <span class="article-dot" style="background:${articleColor(item)}" aria-hidden="true"></span>
      <div class="map-area-copy">
        <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="map-area-link">${esc(item.title)}</a>
        <div class="map-area-meta">${esc(item.source)} · ${esc(places.map(p=>p.name).join(", "))} · ${age(item.date)}</div>
      </div>
    </article>`).join("")+
    (matched.length>LIMIT?`<p class="map-area-more">Näytetään ensimmäiset ${LIMIT} uutista. Lähennä karttaa rajataksesi aluetta.</p>`:"");
  if(hint){
    hint.hidden=matched.length<=5;
    hint.textContent="Näytetään noin viisi uutista kerrallaan. Vieritä listaa nähdäksesi loput ("+matched.length+" uutista).";
  }
}
function selectCityNews(cityKey){
  selectedCityKey=cityKey;
  renderViewportNews();
  // On a phone the list is below a tall map; bring the selected city news into view.
  $("map-results-heading")?.scrollIntoView({behavior:"smooth",block:"start"});
}
function renderMap(items){
  allNewsForMap=items||[];
  if(!window.L){$("map-note").textContent="Karttakirjastoa ei saatu ladattua.";return;}
  const firstRender=!newsMap;
  if(firstRender){
    newsMap=L.map("news-map",{scrollWheelZoom:true}).setView([25,10],2);
    updateBaseLayer();
    mapLayers=L.layerGroup().addTo(newsMap);
    // One event covers both dragging and most zoom operations.
    newsMap.on("movestart",()=>{selectedCityKey=null;});
    newsMap.on("moveend",renderViewportNews);
  }
  mapLayers.clearLayers();markers.clear();
  // One pin per geographic place, regardless of how many articles mention it.
  // Source headquarters are deliberately excluded from event markers.
  const groups=new Map();
  for(const item of visibleNews()){
    for(const place of item.places||[]){
      if(!place||!Number.isFinite(place.lat)||!Number.isFinite(place.lon))continue;
      const key=placeKey(place);
      if(!groups.has(key))groups.set(key,{place,items:new Map()});
      groups.get(key).items.set(articleKey(item),item);
    }
  }
  if(pinsVisible){
    for(const [key,group] of groups){
      const {place,items:articles}=group,count=articles.size;
      const circle=`<span class="city-news-pin" aria-hidden="true">${count>1?Math.min(count,999):""}</span>`;
      const icon=L.divIcon({
        className:"city-news-pin-container",html:circle,
        iconSize:[32,32],iconAnchor:[16,16]
      });
      const marker=L.marker([place.lat,place.lon],{
        icon,title:place.name+" – "+count+" uutista"
      }).addTo(mapLayers);
      marker.bindTooltip(esc(place.name)+" · "+count+" uutista",{
        direction:"top",offset:[0,-14]
      });
      marker.on("click",()=>selectCityNews(key));
      for(const item of articles.values())markers.set(markerKey(item,place),marker);
    }
  }
  if(firstRender){
    if(groups.size){
      const bounds=L.latLngBounds([...groups.values()].map(({p})=>[p.lat,p.lon]));
      newsMap.fitBounds(bounds.pad(.2),{maxZoom:5,padding:[75,65]});
    }else newsMap.setView([25,10],2);
  }
  renderViewportNews();
  $("map-note").hidden=true;
  $("map-note").textContent="";
}
function setCategory(category){
  activeCategory=category;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
  if(!$("view-map").hidden)renderMap(allNewsForMap);
}
function formatLastRefresh(value,now=Date.now()){
  const timestamp=Date.parse(value||"");
  if(!Number.isFinite(timestamp))return "Ei päivitysaikaa";
  const updated=new Date(timestamp);
  const localToday=new Date(now);
  const sameDay=updated.getFullYear()===localToday.getFullYear() &&
    updated.getMonth()===localToday.getMonth() &&
    updated.getDate()===localToday.getDate();
  const clock=new Intl.DateTimeFormat("fi-FI",{hour:"2-digit",minute:"2-digit"}).format(updated);
  return sameDay?"Päivitetty klo "+clock:
    "Päivitetty "+new Intl.DateTimeFormat("fi-FI",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"}).format(updated);
}
function setRefreshLoading(isLoading){
  const button=$("refresh");
  if(!button)return;
  button.disabled=Boolean(isLoading);
  button.classList.toggle("is-loading",Boolean(isLoading));
  button.setAttribute("aria-busy",String(Boolean(isLoading)));
  button.setAttribute("aria-label",isLoading?"Uutisia päivitetään":"Päivitä uutiset");
}
function syncStickyNavPosition(){
  const header=document.querySelector(".header");
  if(!header)return;
  document.documentElement.style.setProperty("--uutisvahti-header-height",Math.ceil(header.getBoundingClientRect().height)+"px");
}

async function load(){
  $("status").textContent="Päivitetään";
  try{
    const [r,custom]=await Promise.all([fetch("/api/news",{cache:"no-store"}),loadPersonalNews()]);
    if(!r.ok)throw Error("Uutisten haku epäonnistui");
    const d=await r.json();availableSources=d.sources||[];
    // Personal feeds are fetched on demand. A first-seen timestamp is recorded
    // locally to give the "latest added" choice a stable order within this browser.
    const key="uutisvahti-personal-seen-v1";
    let seen={};try{seen=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
    const now=new Date().toISOString();
    for(const item of custom.items||[]){
      const id=item.url;
      if(!seen[id])seen[id]=now;
      item.firstSeenAt=seen[id];
    }
    try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(seen).slice(-600))));}catch{}
    currentData=normalizeNews(d,custom);
    syncNewsFilters();
    try{localStorage.setItem(LAST_VISIT_KEY,String(Date.now()));}catch{}
    currentBriefing=Array.isArray(d.briefing?.entries)?d.briefing.entries:[];
    briefingStatus=d.briefingStatus||null;
    currentDigest=d.dailyDigest||null;
    currentYearReview=d.yearReview||null;
    showDailyDigest();showYearReview();
    yearReviewPolls=0;refreshYearReviewWhenReady();
    digestPolls=0;
    refreshDigestWhenReady();
    if(!currentBriefing.length && currentData.top.length){
      // Graceful short-lived placeholder if the server is warming up or its
      // stored briefing was lost after a Render restart. Never claim these
      // provisional headlines are the server's 24-hour pinned events.
      const now=Date.now();
      currentBriefing=currentData.top.map((article,i)=>({
        id:"provisional-"+i,article,sourceCount:1,
        expiresAt:new Date(Math.min(now+15*60*1000,(Date.parse(article.date)||now)+24*3600*1000)).toISOString(),
        provisional:true
      }));
    }
    renderCurrent();
    renderSourceCatalog(d.sources,d.pendingSources);
    $("updated").textContent=formatLastRefresh(d.updatedAt);
    $("updated").title=d.updatedAt?"Palvelimen uutistiedot päivitetty: "+fmt(d.updatedAt):"Palvelimen päivitysaika ei saatavilla";
    $("status").textContent=d.error||custom.errors?.length?"Osa syötteistä ei vastannut":"Uutiskatsaus valmis";
    $("status").title=[d.error,...(custom.errors||[])].filter(Boolean).join(" | ");
    const msg=$("feed-message");
    if(custom.errors?.length)msg.textContent="Oman syötteen haku: "+custom.errors.join("; ");
    else if(customFeeds().length)msg.textContent="Omat RSS-syötteet haettu.";
  }catch(e){
    console.error("Uutisten näkymän päivitys epäonnistui:",e);
    $("status").textContent="Yhteysvirhe";
    if($("daily-digest-text"))$("daily-digest-text").textContent="7 päivän katsausta ei voitu hakea. Päivitä sivu.";
    if(!currentData)$("top").innerHTML='<div class="empty">Uutisia ei voitu hakea. Varmista, että palvelin on käynnissä.</div>';
  }
}

/* Local preferences with the iPhone system appearance as default. */
const THEME_KEY="uutisvahti-theme-v1",NEWS_ORDER_KEY="uutisvahti-news-order-v1";
const systemTheme=window.matchMedia("(prefers-color-scheme: dark)");
const validThemes=["system","light","dark"];
let themePreference=(()=>{
  try{const t=localStorage.getItem(THEME_KEY);return validThemes.includes(t)?t:"system";}
  catch{return "system";}
})();
function applyTheme(){
  const mode=themePreference==="system"?(systemTheme.matches?"dark":"light"):themePreference;
  document.documentElement.dataset.theme=mode;
  document.documentElement.style.colorScheme=mode;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.content=mode==="dark"?"#000000":"#f7f8f6";
  const appleMeta=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if(appleMeta)appleMeta.content=mode==="dark"?"black":"default";
}
systemTheme.addEventListener?.("change",()=>{if(themePreference==="system")applyTheme();});
function setTheme(value){
  if(!validThemes.includes(value))return;
  themePreference=value;
  try{localStorage.setItem(THEME_KEY,value);}catch{}
  applyTheme();
  $("theme-choice").value=value;
}
const defaultNewsOrder=["top","fi","world","digest","year"];
const sectionNames={digest:"Viimeiset 7 päivää",year:"Viimeiset 12 kuukautta",top:"Juuri nyt tärkeintä",fi:"Suomen uutiset",world:"Ulkomaan uutiset"};
const NEWS_HIDDEN_KEY="uutisvahti-news-hidden-v1";
const NEWS_ORDER_WEEK_MIGRATION_KEY="uutisvahti-week-after-regions-v1";
function savedOrder(){
  // Apply the requested editorial position once to old browser preferences.
  // Subsequent reordering in Settings remains the user's choice.
  const legacy=["digest","year","top","fi","world"];
  let order=defaultNewsOrder.slice();
  try{
    const old=JSON.parse(localStorage.getItem(NEWS_ORDER_KEY)||"null");
    if(Array.isArray(old)&&new Set(old).size===old.length&&old.every(key=>defaultNewsOrder.includes(key))){
      if(old.length===5){
        order=old.every((key,i)=>key===legacy[i])?defaultNewsOrder.slice():old.slice();
      }else{
        order=[...old,...defaultNewsOrder.filter(key=>!old.includes(key))];
      }
    }
    if(localStorage.getItem(NEWS_ORDER_WEEK_MIGRATION_KEY)!=="1"){
      order=order.filter(key=>key!=="digest");
      const afterRegions=Math.max(order.indexOf("fi"),order.indexOf("world"));
      order.splice(afterRegions+1,0,"digest");
      localStorage.setItem(NEWS_ORDER_KEY,JSON.stringify(order));
      localStorage.setItem(NEWS_ORDER_WEEK_MIGRATION_KEY,"1");
    }
  }catch{}
  return order;
}
function savedHidden(){
  try{
    const values=JSON.parse(localStorage.getItem(NEWS_HIDDEN_KEY)||"[]");
    return new Set(Array.isArray(values)?values.filter(key=>defaultNewsOrder.includes(key)):[]);
  }catch{return new Set();}
}
let newsOrder=savedOrder(),hiddenNewsSections=savedHidden();
function persistNewsPreferences(){
  try{
    localStorage.setItem(NEWS_ORDER_KEY,JSON.stringify(newsOrder));
    localStorage.setItem(NEWS_HIDDEN_KEY,JSON.stringify([...hiddenNewsSections]));
  }catch{}
}
function applyNewsOrder(){
  newsOrder.forEach((key,i)=>{
    const el=document.querySelector('[data-news-section="'+key+'"]');
    if(el){
      el.style.order=String(i);
      el.hidden=hiddenNewsSections.has(key);
      el.classList.toggle("news-layout-first",i===0);
    }
  });
  const layout=$("news-layout");
  if(layout)layout.classList.toggle("news-layout-custom",newsOrder.some((key,i)=>key!==defaultNewsOrder[i]));
  const empty=$("news-empty");
  if(empty)empty.hidden=newsOrder.some(key=>!hiddenNewsSections.has(key));
  const list=$("settings-news-order");
  if(!list)return;
  list.innerHTML=newsOrder.map((key,i)=>{
    const label=sectionNames[key],visible=!hiddenNewsSections.has(key);
    return '<div class="settings-order-row">'+
      '<label class="settings-order-name"><input type="checkbox" data-section-visible="'+key+'" '+
      (visible?'checked ':'')+'aria-label="Näytä '+label+'"><span>'+label+'</span></label>'+
      '<div class="settings-order-controls">'+
      '<button type="button" data-move="'+key+'" data-direction="-1" aria-label="Siirrä '+label+' ylemmäs" '+(i===0?'disabled':'')+'>↑</button>'+
      '<button type="button" data-move="'+key+'" data-direction="1" aria-label="Siirrä '+label+' alemmas" '+(i===newsOrder.length-1?'disabled':'')+'>↓</button>'+
      '</div></div>';
  }).join("");
}
function updateNewsOrder(key,direction){
  const idx=newsOrder.indexOf(key),next=idx+direction;
  if(idx<0||next<0||next>=newsOrder.length)return;
  [newsOrder[idx],newsOrder[next]]=[newsOrder[next],newsOrder[idx]];
  persistNewsPreferences();
  applyNewsOrder();
}
function updateSectionVisibility(key,visible){
  if(!defaultNewsOrder.includes(key))return;
  if(visible)hiddenNewsSections.delete(key);
  else hiddenNewsSections.add(key);
  persistNewsPreferences();
  applyNewsOrder();
}
function updateSortMode(value){
  sortMode=value==="latest"?"latest":"important";
  try{localStorage.setItem(SORT_KEY,sortMode);}catch{}
  $("sort-order").value=sortMode;
  $("settings-sort").value=sortMode;
  visibleCounts.fi=PAGE_SIZE;visibleCounts.world=PAGE_SIZE;
  if(currentData){
    currentData.fi.sort(compareNews);currentData.world.sort(compareNews);
    const all=[...new Map([...currentData.fi,...currentData.world].map(x=>[articleKey(x),x])).values()];
    currentData.top=all.filter(x=>Date.now()-newsTimestamp(x)<=24*3600*1000 && newsTimestamp(x)<=Date.now()+3600*1000).sort(compareNews).slice(0,3);
  }
  renderCurrent();
}
function updateMapStyle(value){
  if(!mapStyles[value])return;
  mapStyle=value;
  try{localStorage.setItem(MAP_STYLE_KEY,value);}catch{}
  $("map-style").value=value;
  $("settings-map-style").value=value;
  updateBaseLayer();
}
function setSettingsOpen(open){
  $("settings-panel").hidden=!open;
  $("settings-overlay").hidden=!open;
  $("settings-open").setAttribute("aria-expanded",String(open));
  document.body.classList.toggle("settings-visible",open);
  if(open){refreshSaved();$("theme-choice").focus();}
  else $("settings-open").focus();
}
function initializeSettings(){
  applyTheme();
  applyNewsOrder();
  $("theme-choice").value=themePreference;
  $("settings-map-style").value=mapStyle;
  $("settings-sort").value=sortMode;
  $("settings-open").addEventListener("click",()=>setSettingsOpen($("settings-panel").hidden));
  $("news-empty-settings").addEventListener("click",()=>setSettingsOpen(true));
  $("settings-close").addEventListener("click",()=>setSettingsOpen(false));
  $("settings-overlay").addEventListener("click",()=>setSettingsOpen(false));
  document.addEventListener("keydown",event=>{
    if($("settings-panel").hidden)return;
    if(event.key==="Escape"){setSettingsOpen(false);return;}
    if(event.key!=="Tab")return;
    const items=[...$("settings-panel").querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled),a[href],summary')]
      .filter(el=>el.getClientRects().length>0);
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  $("theme-choice").addEventListener("change",e=>setTheme(e.target.value));
  $("settings-map-style").addEventListener("change",e=>updateMapStyle(e.target.value));
  $("settings-sort").addEventListener("change",e=>updateSortMode(e.target.value));
  $("settings-news-order").addEventListener("click",event=>{
    const button=event.target.closest("[data-move]");
    if(button)updateNewsOrder(button.dataset.move,Number(button.dataset.direction));
  });
  $("settings-news-order").addEventListener("change",event=>{
    const input=event.target.closest("[data-section-visible]");
    if(input)updateSectionVisibility(input.dataset.sectionVisible,input.checked);
  });
  $("settings-reset").addEventListener("click",()=>{
    setTheme("system");updateMapStyle("road");updateSortMode("important");
    readerDensity="comfortable";interestTopics=[];
    try{localStorage.removeItem(DENSITY_KEY);localStorage.removeItem(INTEREST_KEY);}catch{}
    applyReaderDensity();persistInterests();renderInterestChoices();
    newsOrder=defaultNewsOrder.slice();
    hiddenNewsSections.clear();
    try{localStorage.removeItem(NEWS_ORDER_KEY);localStorage.removeItem(NEWS_HIDDEN_KEY);}catch{}
    applyNewsOrder();
  });
}

$("map-style").value=mapStyle;
$("map-pins").checked=pinsVisible;
$("map-style").addEventListener("change",event=>updateMapStyle(event.target.value));
$("map-pins").addEventListener("change",event=>{
  pinsVisible=event.target.checked;
  try{localStorage.setItem(MAP_PINS_KEY,pinsVisible?"yes":"no");}catch{}
  if(newsMap)renderMap(allNewsForMap);
});
$("filters").addEventListener("click",event=>{const button=event.target.closest("[data-category]");if(button)setCategory(button.dataset.category);});
$("year-timeline-expand").addEventListener("click",()=>{
  yearTimelineExpanded=!yearTimelineExpanded;
  showYearTimeline();
});
$("year-timeline-retry").addEventListener("click",async()=>{
  const button=$("year-timeline-retry");
  button.disabled=true;button.textContent="Haetaan…";
  try{
    const response=await fetch("/api/year-review/refresh",{method:"POST",cache:"no-store"});
    if(!response.ok)throw Error("Historia-arkiston haku ei käynnistynyt");
    yearReviewPolls=0;
    refreshYearReviewWhenReady();
  }catch(error){
    const target=$("year-timeline");
    const note=document.createElement("p");note.className="year-timeline-note";
    note.textContent="Tapahtumien uudelleenhaku epäonnistui. Yritä uudelleen myöhemmin.";
    target.prepend(note);
  }finally{button.disabled=false;button.textContent="Päivitä aikajana";}
});
// Button and pull gesture always share one in-flight update. An automatic
// five-minute load is separate and does not issue the /api/refresh POST.
let manualRefreshPromise=null;
function refreshNow(){
  if(manualRefreshPromise)return manualRefreshPromise;
  setRefreshLoading(true);
  manualRefreshPromise=(async()=>{
    try{
      const response=await fetch("/api/refresh",{method:"POST"});
      if(!response.ok)throw Error("Uutisten päivitys ei onnistunut");
      await load();
    }catch(error){
      console.warn("Uutisten manuaalinen päivitys epäonnistui:",error);
      $("status").textContent="Päivitys epäonnistui";
    }finally{
      setRefreshLoading(false);
      manualRefreshPromise=null;
    }
  })();
  return manualRefreshPromise;
}
$("refresh").addEventListener("click",refreshNow);
if(window.UutisvahtiPullRefresh){
  window.UutisvahtiPullRefresh.installPullRefresh({
    onRefresh:refreshNow,
    indicator:$("pull-refresh-indicator")
  });
}
$("sort-order").value=sortMode;
$("sort-order").addEventListener("change",e=>updateSortMode(e.target.value));
for(const region of ["fi","world"]){
  $("more-"+region).addEventListener("click",()=>{
    visibleCounts[region]+=PAGE_SIZE;
    renderCurrent();
  });
}
syncStickyNavPosition();
if(typeof ResizeObserver!=="undefined"){
  new ResizeObserver(syncStickyNavPosition).observe(document.querySelector(".header"));
}else window.addEventListener("resize",syncStickyNavPosition);
window.addEventListener("orientationchange",syncStickyNavPosition);
initializeSettings();initNewsExperience();setupFeedEditor();load();setInterval(load,5*60*1000);
document.addEventListener("click",e=>{
  const button=e.target.closest("[data-place]");if(!button)return;
  if(activeCategory!=="all")setCategory("all");
  const key=button.dataset.place;
  showView("map");
  // Wait until Leaflet has resized/redrawn its newly opened tab.
  setTimeout(()=>{
    const marker=markers.get(key);
    if(!marker||!newsMap)return;
    $("news-map").scrollIntoView({behavior:"smooth",block:"center"});
    newsMap.setView(marker.getLatLng(),Math.max(newsMap.getZoom(),5));
    // Reuse the original location ID instead of reconstructing coordinates.
    selectCityNews(JSON.parse(key)[1]);
  },110);
});

/* iPhone PWA: no news API responses are cached by the service worker. */
function setupIphoneInstall(){
  const tip=document.getElementById("iphone-install");
  const dismiss=document.getElementById("install-dismiss");
  if(!tip||!dismiss)return;
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const standalone=window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone===true;
  let hidden=false;
  try{hidden=localStorage.getItem("uutisvahti-install-tip-dismissed")==="yes";}catch{}
  if(ios&&!standalone&&!hidden)tip.hidden=false;
  dismiss.addEventListener("click",()=>{
    tip.hidden=true;
    try{localStorage.setItem("uutisvahti-install-tip-dismissed","yes");}catch{}
  });
}
setupIphoneInstall();
if("serviceWorker" in navigator && location.protocol==="https:"){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("/sw.js",{scope:"/"})
      .catch(error=>console.warn("Uutisvahdin offline-tuki ei käynnistynyt",error));
  });
}
