"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const cheerio=require("cheerio");
const ui=require("../public/news-experience");
const root=path.join(__dirname,"..");
const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const css=fs.readFileSync(path.join(root,"public/styles.css"),"utf8");
const sw=fs.readFileSync(path.join(root,"public/sw.js"),"utf8");
const $=cheerio.load(html);
const now=Date.parse("2026-12-30T13:00:00Z");
function news(title,options={}){
 return {url:"https://example.com/"+encodeURIComponent(title),title,
  description:"Tarkistettu uutinen",source:"Yle",region:"fi",category:"economy",
  date:new Date(now-3600000).toISOString(),...options};
}
test("new badge applies only when previously visited and article was published later",()=>{
 const fresh=news("Tuore uutinen",{firstSeenAt:new Date(now-2000).toISOString()});
 assert.equal(ui.isNewSince(fresh,now-3000,now),true);
 assert.equal(ui.isNewSince(fresh,now+1000,now),false);
 assert.equal(ui.isNewSince(fresh,0,now),false);
 assert.ok(app.includes('has-new'));
 assert.ok(app.includes('node.classList.remove("has-new")'));
});
test("search filters headlines, descriptions, places, source, topic and region",()=>{
 const a=news("Suomen talouspäätös",{places:[{name:"Helsinki"}]});
 const cat=x=>x.category;
 assert.equal(ui.matchesStory(a,{query:"talous helsinki",topic:"economy",country:"fi",source:"Yle"},cat),true);
 assert.equal(ui.matchesStory(a,{query:"turvallisuus"},cat),false);
 assert.equal(ui.matchesStory(a,{topic:"politics"},cat),false);
 assert.equal(ui.matchesStory(a,{country:"world"},cat),false);
 assert.equal(ui.matchesStory(a,{source:"BBC"},cat),false);
 assert.equal($("#news-search").length,1);
 assert.equal($("#news-topic").length,1);
 assert.equal($("#news-country").length,1);
 assert.equal($("#news-source").length,1);
});
test("personal interests prioritize news but do not modify shared briefing",()=>{
 const items=[news("Politiikan uutinen",{category:"politics"}),news("Talouden uutinen",{category:"economy"})];
 const prioritized=ui.sortForInterests(items,["economy"],x=>x.category,()=>0);
 assert.equal(prioritized[0].category,"economy");
 assert.ok(app.includes("filteredFi=filterArticles(fi)"));
 assert.ok(app.includes("filteredWorld=filterArticles(world)"));
 assert.ok(app.includes("const briefing=activeBriefingEntries(currentBriefing,Date.now())"));
 assert.equal($("#interest-choices").length,1);
});
test("event timeline matches strong headline overlap and orders chronologically",()=>{
 const earlier=news("Hallitus hyväksyi uuden talouspaketin",{
   date:new Date(now-4*3600000).toISOString()});
 const later=news("Hallitus hyväksyi uuden talouspaketin eduskunnassa");
 const unrelated=news("Myrsky sulki koulut Länsi-Suomessa");
 const timeline=ui.eventTimeline([later,unrelated,earlier],earlier);
 assert.equal(timeline.length,2);
 assert.equal(timeline[0].title,earlier.title);
 assert.ok(app.includes('class="event-timeline"'));
});
test("reader dialog exists and provides summaries, source and link",()=>{
 assert.equal($("#reader-dialog").length,1);
 assert.equal($("#reader-content").length,1);
 assert.ok(app.includes("function openNewsReader(key)"));
 assert.ok(app.includes("dialog.showModal()"));
 assert.ok(app.includes('reader-original'));
 assert.ok(app.includes("function loadSummary(key)"));
});
test("density control is persisted, compact CSS and spacious default are present",()=>{
 assert.equal($("#news-density option").length,2);
 assert.ok(app.includes('DENSITY_KEY="uutisvahti-reader-density-v1"'));
 assert.ok(css.includes('[data-reader-density="compact"]'));
 assert.ok(app.includes("applyReaderDensity();"));
});
test("bookmarks keep offline summaries and service worker caches shell but not news API",()=>{
 assert.ok(app.includes('offlineSummary:String(offlineSummary).slice(0,3500)'));
 assert.ok(app.includes("offlineSummary:data.summary.slice(0,3500)"));
 assert.ok(app.includes("if(!navigator.onLine)"));
 assert.ok(sw.includes('"/","/offline.html","/styles.css","/app.js"'));
 assert.ok(sw.includes('url.pathname.startsWith("/api/")'));
 assert.ok(sw.includes('await cache.match("/")'));
 assert.ok(!sw.includes('cache.put("/api/news"'));
});
test("illustrated iPhone home-screen instructions appear in settings with accessible SVGs",()=>{
 assert.equal($("#settings-panel #iphone-home-guide").length,1);
 assert.equal($("#iphone-home-guide svg[role='img']").length,3);
 assert.equal($("#iphone-home-guide figure").length,3);
 assert.ok($("#iphone-home-guide").text().includes("Lisää Koti-valikkoon"));
 assert.ok($("#iphone-home-guide").text().includes("Jaa"));
 assert.ok($("#iphone-home-guide a[href^='https://support.apple.com/']").length===1);
});
test("existing news, map, RSS, bookmarks, briefing and 24h digest remain",()=>{
 for(const id of ["view-news","view-map","news-map","feed-form","saved-news",
  "daily-digest","snapshot-title","settings-news-order","refresh","settings-panel"])
 assert.equal($("#"+id).length,1,id);
 assert.ok(app.includes("window.UutisvahtiPullRefresh.installPullRefresh"));
 assert.ok(html.includes('src="/briefing-time.js'));
 assert.ok(html.includes('src="/pull-refresh.js'));
 assert.ok(html.includes('src="/news-experience.js'));
});


test("homepage quick topic chips use the same topic filter as advanced search",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
 const css=fs.readFileSync(path.join(__dirname,"../public/styles.css"),"utf8");
 const $=cheerio.load(html);
 const chips=$("#quick-topics [data-quick-topic]");
 assert.deepEqual(chips.map((_i,node)=>$(node).attr("data-quick-topic")).get(),
   ["all","politics","economy","security","technology"]);
 assert.ok(app.includes('selectedTopic=topic;'));
 assert.ok(app.includes('$("news-topic").value=topic;'));
 assert.ok(app.includes("syncQuickTopics();"));
 assert.ok(app.includes('button.setAttribute("aria-pressed",String(active))'));
 assert.ok(css.includes(".quick-topic.is-active"));
});
test("weekly overview prioritizes nine sourced headlines with optional expandable AI summary",()=>{
 const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
 assert.ok(app.includes("available.slice(0,9)"));
 assert.ok(app.includes('details.className="weekly-digest-details"'));
 assert.ok(app.includes("Lue viikon yhteenveto"));
});


test("search, sort, refresh and grouped subject/area/source filters are all in the header",()=>{
 const $=cheerio.load(html);
 assert.equal($("header #news-search").length,1);
 assert.equal($("header #sort-order").length,1);
 assert.equal($("header #refresh").length,1);
 assert.equal($("header #header-filters").length,1);
 assert.equal($("header #header-filters #news-topic").length,1);
 assert.equal($("header #header-filters #news-country").length,1);
 assert.equal($("header #header-filters #news-source").length,1);
 assert.equal($("header #header-filters #quick-topics").length,1);
 assert.equal($("header #news-filter-clear").length,1);
 assert.equal($("#view-news .discovery-toolbar").length,0);
 assert.equal($("[id=news-search]").length,1);
 assert.ok(css.includes("@media(max-width:700px)"));
 assert.ok(css.includes(".header-filter-panel"));
 assert.ok(app.includes('const indicator=$("header-filter-indicator")'));
 assert.ok(app.includes('filterPanel.open=false'));
});


test("polished filter menu has grouped fields, wrapped quick topics and reliable close actions",()=>{
 const $=cheerio.load(html);
 const panel=$("#header-filters .header-filter-panel");
 assert.equal(panel.length,1);
 assert.equal(panel.find(".header-filter-heading h2").text().trim(),"Rajaa uutisia");
 assert.equal(panel.find(".header-filter-fields label").length,3);
 assert.equal(panel.find(".header-filter-subheading").text().trim(),"Pikavalinnat");
 assert.equal(panel.find(".quick-topic").length,5);
 assert.equal(panel.find("#header-filter-done").length,1);
 assert.equal(panel.find("#header-filter-close").length,1);
 assert.equal($("#header-filters .header-filter-backdrop").length,1);
 assert.ok(css.includes(".header-filter-bottom .quick-topics{display:flex;flex-wrap:wrap;overflow:visible"));
 assert.ok(css.includes(".header.filters-open{z-index:1500}"));
 assert.ok(css.includes("@media(max-width:700px)"));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce)"));
 assert.ok(app.includes('filterPanel.addEventListener("toggle"'));
 assert.ok(app.includes('filterPanel.querySelector(".header-filter-backdrop").addEventListener("click",closeFilters)'));
 assert.ok(app.includes('$("header-filter-done").addEventListener("click",closeFilters)'));
});


test("AI prose starts with news rather than source-processing introductions",()=>{
 const helper=app.match(/function directNewsText\(value\)\{[\s\S]*?\n\}/);
 assert.ok(helper,"direct-news display helper must exist");
 const format=new Function(helper[0]+";return directNewsText;")();
 assert.equal(format("RSS-lähteiden mukaan hallitus hyväksyi lakiesityksen."),
   "Hallitus hyväksyi lakiesityksen.");
 assert.equal(format("Uutislähteiden perusteella on havaittavissa, että myrsky sulki koulut."),
   "Myrsky sulki koulut.");
 assert.equal(format("Uutisista käy ilmi, että eduskunta äänesti asiasta."),
   "Eduskunta äänesti asiasta.");
 assert.equal(format("Ministeriön mukaan päätös astuu voimaan huomenna."),
   "Ministeriön mukaan päätös astuu voimaan huomenna.");
 assert.ok(app.includes("paragraph.textContent=directNewsText(d.summary)"));
 assert.ok(app.includes("const teaser=aiReady?directNewsText(entry.aiSummary)"));
 assert.ok(app.includes("text.textContent=directNewsText(result.summary)"));
 assert.ok(!html.includes("Kooste perustuu Uutisvahdin seuraamien uutislähteiden"));
});
