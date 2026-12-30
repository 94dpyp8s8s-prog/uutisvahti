const express = require("express");
const path = require("path");
const fs = require("fs");
const Parser = require("rss-parser");
const {allPlacesWithCapitals,normalizeCapitalName} = require("./capital-places");
const {readCustomFeed,validateUrl} = require("./custom-feeds");
const {summarize, status: aiStatus} = require("./ai-summaries");
const {installAdmin} = require("./admin");
const {StableBriefing}=require("./stable-briefing");
const {DailyDigest}=require("./daily-digest");
const {YearReview}=require("./year-review");
const {loadWikipediaYearEvents,SOURCE_TTL}=require("./wikipedia-year-source");
const {classifyNewsRegion}=require("./public/news-region");
const {categoryForFeed}=require("./feed-categories");
const {briefingForNews}=require("./briefing-response");
// Generate versioned PNG app icons from the approved black-and-white U logo.
try{require("./generate-icons").ensureAppIcons();}
catch(error){console.error("Sovelluskuvakkeiden generointi epäonnistui:",error.message);}

const app = express();
const parser = new Parser({ timeout: 12000, headers: { "User-Agent": "Uutisvahti/1.0" } });
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const indexFile = path.join(publicDir, "index.html");
if (!fs.existsSync(indexFile)) {
  console.error("Virhe: public/index.html puuttuu. Tarkista GitHubin kansiorakenne.");
  process.exit(1);
}
// Separate ephemeral page-load count: not unique visitors and resets on Render restart.
const stats={since:Date.now(),views:0};
installAdmin(app,()=>({since:stats.since,views:stats.views,articles:cache.items.length}));
const serveHome=(_req,res)=>{
  stats.views++;
  res.setHeader("Cache-Control","no-store");
  res.sendFile(indexFile);
};
app.get(["/","/index.html"],serveHome);
app.use(express.static(publicDir,{index:false,setHeaders:(res,file)=>{
  if(/\.(?:html|js|css)$/.test(file))res.setHeader("Cache-Control","no-store");
}}));

const FEEDS = [
  { region: "fi", source: "Yle", url: "https://yle.fi/rss/uutiset/paauutiset", location: {name:"Helsinki",lat:60.1699,lon:24.9384}, language:"fi" },
  { region: "fi", source: "Helsingin Sanomat", url: "https://www.hs.fi/rss/tuoreimmat.xml", location: {name:"Helsinki",lat:60.1699,lon:24.9384}, language:"fi" },
  { region: "fi", source: "MTV Uutiset", url: "https://www.mtvuutiset.fi/api/feed/rss/uutiset_uusimmat", location: {name:"Helsinki",lat:60.1699,lon:24.9384}, language:"fi" },
  { region: "fi", source: "Ilta-Sanomat", url: "https://www.is.fi/rss/tuoreimmat.xml", location: {name:"Helsinki",lat:60.1699,lon:24.9384}, language:"fi" },
  { region: "world", source: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", location: {name:"Lontoo",lat:51.5072,lon:-0.1276}, language:"en" },
  { region: "world", source: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml", location: {name:"Lontoo",lat:51.5072,lon:-0.1276}, language:"en" },
  { region: "world", source: "The Guardian", url: "https://www.theguardian.com/world/rss", location: {name:"Lontoo",lat:51.5072,lon:-0.1276}, language:"en" },
  { region: "world", source: "Deutsche Welle", url: "https://rss.dw.com/xml/rss-en-world", location: {name:"Bonn",lat:50.7374,lon:7.0982}, language:"en" },
  { region: "world", source: "France 24", url: "https://www.france24.com/en/rss", location: {name:"Issy-les-Moulineaux",lat:48.8232,lon:2.2738}, language:"en" },
  { region: "world", source: "ERR", url: "https://news.err.ee/rss/news", location: {name:"Tallinna",lat:59.437,lon:24.7536}, language:"en" },
  { region: "world", source: "SVT", url: "https://www.svt.se/rss.xml", location: {name:"Tukholma",lat:59.3293,lon:18.0686}, language:"sv" }
];
// Lähteille, joille ei ole varmistettua avoimen RSS-syötteen osoitetta, ei keksitä syötettä.
const PENDING_SOURCES = [
  {source:"Reuters",region:"world",location:{name:"Lontoo",lat:51.5072,lon:-0.1276}},
  {source:"Associated Press",region:"world",location:{name:"New York",lat:40.7128,lon:-74.006}},
  {source:"Al Jazeera",region:"world",location:{name:"Doha",lat:25.2854,lon:51.531}},
  {source:"NHK World",region:"world",location:{name:"Tokio",lat:35.6762,lon:139.6503}}
];

// RSS feeds typically expose recent entries only. Retain up to 7 days in memory
// while this server process is running. A restarted free-tier instance starts fresh.
const HISTORY_MS=7*24*3600*1000;
let cache = { updatedAt: null, items: [], error: null };
const briefing=new StableBriefing();
const dailyDigest=new DailyDigest();
const yearReview=new YearReview();
let yearSourcePromise=null;
function refreshYearSource(){
  if(yearSourcePromise)return yearSourcePromise;
  const now=Date.now(),last=Date.parse(yearReview.externalFetchedAt)||0;
  const historicalMonths=new Set(yearReview.archive.filter(item=>String(item.source||"").startsWith("Wikipedia")).map(item=>String(item.date).slice(0,7))).size;
  const minInterval=historicalMonths>=6?SOURCE_TTL:5*60000;
  if(now-last<minInterval)return Promise.resolve(yearReview.get());
  yearSourcePromise=(async()=>{
    try{
      const data=await loadWikipediaYearEvents(now);
      if(data.items.length)yearReview.ingest(data.items);
      yearReview.setExternalResult(data);
      if(data.items.length)await yearReview.update([],summarize);
      else console.warn("Wikipedian vuoden tapahtuma-arkisto ei ollut saatavilla:",data.errors.join("; "));
    }catch(error){
      yearReview.setExternalResult({errors:[String(error.message||error)]});
      console.warn("Wikipedian vuoden tapahtumien haku epäonnistui:",error.message);
    }
    return yearReview.get();
  })().finally(()=>{yearSourcePromise=null;});
  return yearSourcePromise;
}

let refreshTask = null;
const customArticleIndex=new Map(); // Publicly fetchable verified RSS entries, 24-hour TTL.
const clean = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

function score(item) {
  const text = `${item.title} ${item.description}`.toLowerCase();
  const terms = [
    [/president|government|parliament|election|minister|hallitus|eduskunta|presidentti|vaalit|pääministeri/, 4],
    [/war|attack|conflict|security|nato|ukraine|russia|sota|hyökkäys|turvallisuus|puolustus/, 5],
    [/economy|market|interest rate|inflation|talous|korot|inflaatio|työllisyys/, 3],
    [/climate|energy|health|technology|ilmasto|energia|terveys|teknologia/, 2]
  ];
  let value = 1;
  for (const [re, points] of terms) if (re.test(text)) value += points;
  const ageHours = Math.max(0, (Date.now() - new Date(item.date).getTime()) / 36e5);
  return value + Math.max(0, 3 - ageHours / 8);
}

async function fetchFeed(feed) {
  try {
    const parsed = await parser.parseURL(feed.url);
    return (parsed.items || []).map(x => ({
      title: clean(x.title),
      description: clean(x.contentSnippet || x.content || x.summary || ""),
      url: x.link,
      date: x.isoDate || x.pubDate || new Date().toISOString(),
      source: feed.source,
      sourceUrl: feed.url,
      region: feed.region,
      language: feed.language || (feed.region === "fi" ? "fi" : "en"),
      sourceLocation: feed.location
    })).filter(x => x.title && x.url &&
      Number.isFinite(new Date(x.date).getTime()) &&
      Date.now()-new Date(x.date).getTime()<=HISTORY_MS &&
      new Date(x.date).getTime()<=Date.now()+3600*1000);
  } catch (e) {
    console.warn(`Syötteen haku epäonnistui (${feed.source}): ${e.message}`);
    return [];
  }
}

function deduplicate(items) {
  const seen = new Set();
  return items.filter(x => {
    const key = x.title.toLowerCase().replace(/[^a-z0-9äöå]+/g, "").slice(0, 70);
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

// Maksuton, kevyt sijaintitunnistus. Tunnistetaan vain ennalta tunnettuja
// paikkoja uutisen otsikosta ja kuvauksesta; epävarmoja osumia ei näytetä kartalla.
const PLACES = [
  { names: ["Helsinki"], lat: 60.1699, lon: 24.9384, country: "Suomi" },
  { names: ["Espoo"], lat: 60.2055, lon: 24.6559, country: "Suomi" },
  { names: ["Tampere"], lat: 61.4978, lon: 23.7610, country: "Suomi" },
  { names: ["Turku"], lat: 60.4518, lon: 22.2666, country: "Suomi" },
  { names: ["Oulu"], lat: 65.0121, lon: 25.4651, country: "Suomi" },
  { names: ["Stockholm", "Tukholma"], lat: 59.3293, lon: 18.0686, country: "Ruotsi" },
  { names: ["Oslo"], lat: 59.9139, lon: 10.7522, country: "Norja" },
  { names: ["Copenhagen", "Kööpenhamina"], lat: 55.6761, lon: 12.5683, country: "Tanska" },
  { names: ["London"], lat: 51.5072, lon: -0.1276, country: "Britannia" },
  { names: ["Paris", "Pariisi"], lat: 48.8566, lon: 2.3522, country: "Ranska" },
  { names: ["Berlin", "Berliini"], lat: 52.5200, lon: 13.4050, country: "Saksa" },
  { names: ["Brussels", "Bryssel"], lat: 50.8503, lon: 4.3517, country: "Belgia" },
  { names: ["Kyiv", "Kiev", "Kiova"], lat: 50.4501, lon: 30.5234, country: "Ukraina" },
  { names: ["Moscow", "Moskova"], lat: 55.7558, lon: 37.6173, country: "Venäjä" },
  { names: ["Washington", "Washington D.C.", "Washington DC", "Washingtonin", "Washingtonissa", "Washingtonista", "Washingtoniin"], lat: 38.9072, lon: -77.0369, country: "Yhdysvallat" },
  { names: ["Cuba", "Cuban", "Kuuba", "Kuuban", "Kuubassa", "Kuubasta", "Kuubaan"], lat: 21.5218, lon: -77.7812, country: "Kuuba" },
  { names: ["Havana", "Havanna", "Havannan", "Havannassa", "Havannasta", "Havannaan"], lat: 23.1136, lon: -82.3666, country: "Kuuba" },
  { names: ["New York"], lat: 40.7128, lon: -74.0060, country: "Yhdysvallat" },
  { names: ["Beijing", "Peking"], lat: 39.9042, lon: 116.4074, country: "Kiina" },
  { names: ["Gaza"], lat: 31.5017, lon: 34.4668, country: "Palestiina" },
  { names: ["Jerusalem"], lat: 31.7683, lon: 35.2137, country: "Israel" },
  { names: ["Tehran", "Teheran"], lat: 35.6892, lon: 51.3890, country: "Iran" },
  { names: ["Tokyo"], lat: 35.6762, lon: 139.6503, country: "Japani" },
  { names: ["Delhi"], lat: 28.6139, lon: 77.2090, country: "Intia" }
];

// Combine established news locations with capitals of all countries.
// Existing city coordinates are preferred when a capital already has a place entry.
const ALL_PLACES=allPlacesWithCapitals(PLACES);

function addFreeSummaryAndLocation(item) {
  const location=classifyNewsRegion(item);
  const text = `${item.title} ${item.description}`;
  const normalized = normalizeCapitalName(text);
  const places = ALL_PLACES.filter(p => p.names.some(name => {
    const escaped = normalizeCapitalName(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, "iu").test(normalized);
  })).map(p => ({name:p.names[0],lat:p.lat,lon:p.lon,country:p.country}));
  return {
    ...item,
    summary: item.description || "Lähde ei tarjoa erillistä uutiskuvausta. Avaa alkuperäinen uutinen lisätietoja varten.",
    importance: score(item),
    region:location.region,
    regionEvidence:location.evidence,
    // Language refers to article text, NOT whether its subject is Finland.
    finnish: item.language === "fi",
    places
  };
}

async function refresh() {
  // Concurrent readers must await the same RSS refresh instead of receiving an empty cache.
  if(refreshTask)return refreshTask;
  refreshTask=(async()=>{
  try {
    const feeds = await Promise.all(FEEDS.map(fetchFeed));
    const previous=new Map(cache.items.map(x=>[x.url,x]));
    // Combine incoming RSS entries with still-valid older articles already seen.
    const incoming=feeds.flat().map(x=>({
      ...x,firstSeenAt:previous.get(x.url)?.firstSeenAt || new Date().toISOString()
    }));
    const currentUrls=new Set(incoming.map(x=>x.url));
    const retained=cache.items.filter(x=>!currentUrls.has(x.url) &&
      Date.now()-new Date(x.date).getTime()<=HISTORY_MS);
    const enriched=deduplicate([...incoming,...retained])
      .map(addFreeSummaryAndLocation).sort((a,b)=>b.importance-a.importance);
    // Request historical Wikimedia year data separately; never delay the live
    // RSS endpoint while fetching a historical source.
    void refreshYearSource();
    // Persist verified RSS headlines into the rolling-year source archive.
    // Free Render's local filesystem is ephemeral; coverage is always disclosed.
    if(enriched.length)yearReview.ingest(enriched);
    // Reconcile pinned events only after a successful, nonempty RSS refresh.
    if(enriched.length)briefing.update(enriched);
    cache = {
      updatedAt: new Date().toISOString(),
      items: enriched,
      error: enriched.length ? null : "Uutissyötteistä ei saatu tällä hetkellä uutisia. Tarkista palvelimen verkkoyhteys ja syötteet."
    };
    // Prepare the selected stories once on the server, not separately for each visitor.
    // The summary is added to the shared briefing after the normal RSS response is ready.
    if(enriched.length){
      void briefing.enrich(enriched,summarize).catch(error=>
        console.warn("Tilannekuvan AI-tiivistelmä epäonnistui:",error.message));
      // Shared across all readers; generated only every 8 hours, never per visit.
      const weekStart=Date.now()-7*24*3600000;
      const weeklyArchive=yearReview.archive.filter(item=>
        !String(item.source||"").startsWith("Wikipedia")&&Date.parse(item.date)>weekStart);
      void dailyDigest.update(weeklyArchive,summarize).catch(error=>
        console.warn("7 päivän AI-katsauksen alustus epäonnistui:",error.message));
      void yearReview.update(enriched,summarize).catch(error=>
        console.warn("12 kuukauden AI-katsauksen alustus epäonnistui:",error.message));
    }
  } catch (e) {
    cache.error = "Uutisten päivitys epäonnistui.";
    console.error(e);
  }
  })();
  try{return await refreshTask;}
  finally{refreshTask=null;}
}

app.get("/api/news", async (_req, res) => {
  // Refresh missing annual events independently of the 15-minute RSS cache.
  if(new Set(yearReview.archive.filter(item=>String(item.source||"").startsWith("Wikipedia")).map(item=>String(item.date).slice(0,7))).size<6)void refreshYearSource();
  if (!cache.updatedAt || Date.now() - new Date(cache.updatedAt).getTime() > 15 * 60 * 1000) await refresh();
  const fi = cache.items.filter(x => x.region === "fi").sort((a,b) => (b.importance || 0) - (a.importance || 0)).slice(0,100);
  const world = cache.items.filter(x => x.region === "world").sort((a,b) => (b.importance || 0) - (a.importance || 0)).slice(0,100);
  const {top,briefing:currentBriefing,briefingStatus}=
    briefingForNews(cache.items,briefing);
  res.setHeader("Cache-Control","no-store");
  res.json({ updatedAt: cache.updatedAt, fi, world, top,
    briefing:currentBriefing, briefingStatus, dailyDigest:dailyDigest.get(),
    yearReview:yearReview.get(),
    error: cache.error, sources: FEEDS.map(({source,url,region,language,location})=>({source,url,region,language,location})), pendingSources:PENDING_SOURCES });
});
// Explicit retry and status endpoint for the annual timeline; server cooldown still applies.
app.post("/api/year-review/refresh",(_req,res)=>{
  void refreshYearSource();
  res.setHeader("Cache-Control","no-store");
  res.json({ok:true,yearReview:yearReview.get(),loading:Boolean(yearSourcePromise)});
});
// Custom feeds are scoped to a single browser; no global source list is mutated.
app.use(express.json({limit:"16kb"}));
const customRate = new Map();
app.post("/api/custom-news", async (req,res) => {
  res.setHeader("Cache-Control","no-store");
  const ip=req.ip||"unknown", now=Date.now();
  const recent=(customRate.get(ip)||[]).filter(t=>t>now-60000);
  if(recent.length>=12) return res.status(429).json({error:"Liikaa hakuja. Yritä myöhemmin."});
  recent.push(now);customRate.set(ip,recent);
  if(customRate.size>1500) customRate.clear();
  const feeds=req.body?.feeds;
  if(!Array.isArray(feeds)||feeds.length>5) return res.status(400).json({error:"Syötteitä saa olla enintään viisi."});
  const valid=[];
  try {
    for(const f of feeds) {
      if(!f || typeof f.source!=="string" || f.source.length>80 ||
         !/^(fi|world)$/.test(f.region) || typeof f.url!=="string" ||
         !f.location || typeof f.location.name!=="string" || f.location.name.length>80 ||
         !Number.isFinite(f.location.lat) || !Number.isFinite(f.location.lon) ||
         Math.abs(f.location.lat)>90 || Math.abs(f.location.lon)>180) throw Error("Tarkista lähteen tiedot.");
      validateUrl(f.url);
      if(f.category!==undefined&&categoryForFeed(f.category)!==f.category)throw Error("Tuntematon RSS-osasto.");
      valid.push({source:f.source.trim(),url:f.url,region:f.region,category:categoryForFeed(f.category),
        language:typeof f.language==="string"?f.language.slice(0,8):"fi",
        location:{name:f.location.name,lat:f.location.lat,lon:f.location.lon}});
    }
  } catch(e) {return res.status(400).json({error:e.message});}
  const responses=await Promise.all(valid.map(async f=>{
    try{return {source:f.source,items:await readCustomFeed(f)};}
    catch(e){return {source:f.source,items:[],error:e.message};}
  }));
  const items=deduplicate(responses.flatMap(x=>x.items)).map(addFreeSummaryAndLocation)
    .sort((a,b)=>b.importance-a.importance);
  // Only previously validated RSS articles may request a paid summary.
  const expires=Date.now()+24*3600*1000;
  for(const item of items.slice(0,150))customArticleIndex.set(item.url,{item,expires});
  if(customArticleIndex.size>1500){
    for(const [url,entry] of customArticleIndex)if(entry.expires<Date.now())customArticleIndex.delete(url);
    while(customArticleIndex.size>1500)customArticleIndex.delete(customArticleIndex.keys().next().value);
  }
  res.json({items,errors:responses.filter(x=>x.error).map(x=>x.source+": "+x.error)});
});
// Summarize on first expansion, never on every page load. Only known RSS article URLs.
const summaryHits=new Map();
app.get("/api/summary", async (req,res)=>{
  res.setHeader("Cache-Control","no-store");
  const url=typeof req.query.url==="string"?req.query.url:"";
  if(!url||url.length>2200)return res.status(400).json({error:"Virheellinen uutisosoite."});
  const now=Date.now(),ip=req.ip||"unknown";
  const recent=(summaryHits.get(ip)||[]).filter(ts=>ts>now-60000);
  if(recent.length>=25)return res.status(429).json({error:"Liikaa pyyntöjä. Yritä myöhemmin."});
  recent.push(now);summaryHits.set(ip,recent);
  if(summaryHits.size>1500)summaryHits.clear();
  const item=cache.items.find(x=>x.url===url)||
    (customArticleIndex.get(url)?.expires>now?customArticleIndex.get(url).item:null);
  if(!item)return res.status(404).json({error:"Uutista ei löydy palvelimen RSS-tiedoista."});
  res.json(await summarize(item));
});
app.get("/api/summary-status",(_req,res)=>{
  res.setHeader("Cache-Control","no-store");res.json(aiStatus());
});
app.post("/api/refresh", async (_req, res) => { await refresh(); res.json({ ok: true, updatedAt: cache.updatedAt }); });
app.listen(PORT, async () => { console.log(`Uutisvahti käynnissä: http://localhost:${PORT}`); void refreshYearSource(); refresh(); });
