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
 assert.ok(!app.includes('$("top").innerHTML'));
 assert.equal($("#view-news .snapshot").length,0);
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
test("bookmarks are removed but service worker still caches offline shell without caching news API",()=>{
 assert.ok(!app.includes('data-bookmark'));
 assert.ok(!app.includes('setBookmarked('));
 assert.ok(!app.includes('refreshSaved()'));
 assert.equal($("#settings-saved-group, #saved-news, #saved-count").length,0);
 assert.ok(sw.includes('"/","/offline.html","/styles.css","/app.js"'));
 assert.ok(sw.includes('url.pathname.startsWith("/api/")'));
 assert.ok(!sw.includes('cache.put("/api/news"'));
});
test("news cards display large explicit summary open and close actions",()=>{
 assert.ok(app.includes('class="news-open-action"'));
 assert.ok(app.includes('class="news-open-label">Lue</span>'));
 assert.ok(app.includes('class="news-close-label">Sulje'));
 assert.ok(!app.includes('class="news-chevron"'));
 assert.ok(css.includes('.news-details .news-toggle'));
 assert.ok(css.includes('.news-open-action{'));
 assert.ok(css.includes('min-height:44px'));
 assert.ok(css.includes('.news-details[open] .news-open-label{display:none}'));
 assert.ok(app.includes('class="reader-launch"'));
});
test("illustrated iPhone home-screen instructions appear in settings with accessible SVGs",()=>{
 assert.equal($("#settings-panel #iphone-home-guide").length,1);
 assert.equal($("#iphone-home-guide svg[role='img']").length,3);
 assert.equal($("#iphone-home-guide figure").length,3);
 assert.ok($("#iphone-home-guide").text().includes("Lisää Koti-valikkoon"));
 assert.ok($("#iphone-home-guide").text().includes("Jaa"));
 assert.ok($("#iphone-home-guide a[href^='https://support.apple.com/']").length===1);
});
test("news, map, RSS and weekly digest survive removing top section and favorites",()=>{
 for(const id of ["view-news","view-map","news-map","feed-form",
  "daily-digest","settings-news-order","sidebar-important","sidebar-latest","settings-panel"])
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


test("Uutiset, Kartta and Asetukset are persistent three-item bottom navigation",()=>{
 const $=cheerio.load(html);
 const nav=$("nav.app-tabs");
 assert.equal(nav.length,1);
 assert.deepEqual(nav.children("button").map((_i,b)=>$(b).text().trim()).get(),
   ["Uutiset","Kartta","Asetukset"]);
 assert.equal(nav.find("[data-tab=news][aria-controls=view-news]").length,1);
 assert.equal(nav.find("[data-tab=map][aria-controls=view-map]").length,1);
 assert.equal(nav.find("#settings-open[aria-controls=settings-panel]").length,1);
 assert.equal(nav.find("svg.tab-symbol").length,3);
 assert.ok(css.includes("position:fixed!important;top:auto!important"));
 assert.ok(css.includes("env(safe-area-inset-bottom)"));
 assert.ok(css.includes(".app-tabs>.settings-open.active"));
 assert.ok(css.includes(".settings-panel{z-index:1999"));
 assert.ok(app.includes("if(!$(\"settings-panel\").hidden)setSettingsOpen(false,false)"));
 assert.ok(app.includes('settingsButton.classList.toggle("active",open)'));
});
test("all search and filtering belongs to settings, not the news or map toolbar",()=>{
 const $=cheerio.load(html);
 assert.equal($("header #news-search, header #header-filters, header #sort-order").length,0);
 assert.equal($("header #refresh, header .refresh-group").length,0);
 assert.equal($("header .header-news-sort, header .header-sort-option").length,0);
 assert.equal($("#settings-panel #news-search").length,1);
 assert.equal($("#settings-panel #header-filters[open]").length,1);
 for(const id of ["news-topic","news-country","news-source","quick-topics","news-filter-clear","filters"])
   assert.equal($("#settings-panel #"+id).length,1,id);
 assert.equal($("#view-news #news-search, #view-map #filters").length,0);
 assert.equal($("#settings-panel .settings-search-filters .header-filter-fields label").length,3);
 assert.ok(css.includes(".settings-panel .settings-search-filters .header-filter-panel"));
 assert.ok(css.includes(".settings-map-topic-filters .filters"));
 assert.equal($("[id=news-search]").length,1);
 assert.ok(!app.includes('$("sort-order")'));
 assert.ok(!app.includes('header-filter-backdrop").addEventListener'));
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
 assert.ok(!app.includes("const teaser=aiReady?directNewsText(entry.aiSummary)"));
 assert.ok(app.includes("text.textContent=directNewsText(result.summary)"));
 assert.ok(!html.includes("Kooste perustuu Uutisvahdin seuraamien uutislähteiden"));
});


test("news cards are unnumbered and one per row with no redundant sorting selectors",()=>{
 const $=cheerio.load(html);
 assert.equal($("#view-news .snapshot, #snapshot-title, #top").length,0);
 assert.equal($(".header-news-sort, #sort-important, #sort-latest, #settings-sort").length,0);
 assert.equal($(".editorial-sidebar #sidebar-important").length,1);
 assert.equal($(".editorial-sidebar #sidebar-latest").length,1);
 assert.ok(!app.includes("Esillä vielä enintään"));
 assert.ok(!app.includes('<div class="number">'));
 assert.ok(!app.includes("index+1:esc(age(item.date))"));
 assert.ok(!app.includes("syncHeaderSort"));
 assert.ok(!app.includes("updateSortMode"));
 assert.ok(css.includes(".editorial-columns #news-layout .news-list{"));
 assert.ok(css.includes("flex-direction:column!important"));
 assert.ok(css.includes("grid-template-columns:none!important"));
 assert.ok(css.includes(".editorial-columns #news-layout .number{display:none!important}"));
 assert.ok(app.includes("newsTimestamp(b)-newsTimestamp(a)"));
});
