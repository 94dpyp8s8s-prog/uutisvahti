"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const cheerio=require("cheerio");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
const css=fs.readFileSync(path.join(root,"public/styles.css"),"utf8");
function dom(){return cheerio.load(html);}
function prefs(existing={}){
 const store=new Map(Object.entries(existing));
 const localStorage={
   getItem:key=>store.has(key)?store.get(key):null,
   setItem:(key,value)=>store.set(key,String(value)),
   removeItem:key=>store.delete(key)
 };
 const start=app.indexOf("const defaultNewsOrder="),end=app.indexOf("function applyNewsOrder(){",start);
 assert.ok(start>=0&&end>start,"preference parsing block must exist");
 const context=vm.createContext({localStorage,Set,JSON,Map,NEWS_ORDER_KEY:"uutisvahti-news-order-v1"});
 const js=app.slice(start,end)+"\n;globalThis.testResult={order:newsOrder,hidden:[...hiddenNewsSections]};";
 vm.runInContext(js,context);
 return JSON.parse(JSON.stringify(context.testResult));
}
test("news headings have no explanatory eyebrow labels",()=>{
 const $=dom();
 assert.equal($(".eyebrow").length,0);
 assert.deepEqual($("#news-layout > [data-news-section]").map((_i,el)=>$(el).attr("data-news-section")).get(),
   ["top","fi","world","digest"]);
 assert.equal($("#daily-digest-title").text().trim(),"Viimeiset 7 päivää");
 assert.equal($("#snapshot-title").text().trim(),"Juuri nyt tärkeintä");
});
test("settings retain RSS editor without a favorites section",()=>{
 const $=dom();
 assert.equal($(".app-tab[data-tab='my']").length,0);
 assert.equal($("#view-my").length,0);
 assert.equal($(".app-tab[data-tab='news']").length,1);
 assert.equal($(".app-tab[data-tab='map']").length,1);
 assert.equal($("#settings-panel #settings-saved-group, #settings-panel #saved-news").length,0);
 assert.equal($("#settings-panel #settings-feeds-group #feed-form").length,1);
 assert.equal($("#settings-panel #settings-feeds-group #custom-feed-list").length,1);
 assert.equal($("#settings-panel #settings-feeds-group #source-list").length,1);
 assert.equal($("#feed-form #feed-url").length,1);
 assert.equal($("#feed-form #feed-name").length,1);
 assert.ok(app.includes("setupFeedEditor();load();"),"RSS editor handlers remain wired");
 assert.ok(!app.includes("refreshSaved();"),"favorites section no longer exists");
});
test("settings have reorder/visibility controls and an all-hidden recovery",()=>{
 const $=dom();
 assert.equal($("#settings-news-order").length,1);
 assert.equal($("#news-empty-settings").length,1);
 assert.ok(css.includes("#news-layout>[hidden]"));
 assert.ok(app.includes("data-section-visible"));
 assert.ok(app.includes("hiddenNewsSections.has(key)"));
 assert.ok(app.includes("updateSectionVisibility(input.dataset.sectionVisible,input.checked)"));
 assert.ok(app.includes("empty.hidden=newsOrder.some(key=>!hiddenNewsSections.has(key))"));
});
test("default editorial order prioritizes top news, Finland and world",()=>{
 assert.deepEqual(prefs().order,["top","fi","world","digest"]);
 assert.deepEqual(prefs().hidden,[]);
});
test("old three-section order is migrated while preserving personal ordering",()=>{
 const result=prefs({"uutisvahti-news-order-v1":JSON.stringify(["world","fi","top"])});
 assert.deepEqual(result.order,["world","fi","digest","top"]);
});
test("new four-section order and hidden selections persist through future visits",()=>{
 const result=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["fi","world","digest","top"]),
   "uutisvahti-news-hidden-v1":JSON.stringify(["top","world"])
 });
 assert.deepEqual(result.order,["fi","world","digest","top"]);
 assert.deepEqual(result.hidden,["top","world"]);
});
test("invalid saved preferences never remove sections or inject arbitrary identifiers",()=>{
 const result=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["digest","digest","fi","world"]),
   "uutisvahti-news-hidden-v1":JSON.stringify(["top","admin","digest","top"])
 });
 assert.deepEqual(result.order,["top","fi","world","digest"]);
 assert.deepEqual(result.hidden,["top","digest"]);
});
test("every HTML ID is unique to prevent silent conflicts after moving RSS settings",()=>{
 const $=dom(),seen=new Set(),duplicates=[];
 $("[id]").each((_i,el)=>{
   const id=$(el).attr("id");
   if(seen.has(id))duplicates.push(id);
   seen.add(id);
 });
 assert.deepEqual(duplicates,[]);
});

test("four-section order no longer adds the removed annual summary",()=>{
 const result=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["fi","digest","world","top"]),
   "uutisvahti-news-hidden-v1":JSON.stringify(["digest"])
 });
 assert.deepEqual(result.order,["fi","world","digest","top"]);
 assert.deepEqual(result.hidden,["digest"]);
});

test("saved layouts remove yearly section and keep weekly digest after regional news",()=>{
 const old=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["digest","year","top","fi","world"])
 });
 assert.deepEqual(old.order,["top","fi","world","digest"]);
 const custom=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["top","fi","year","digest","world"])
 });
 assert.deepEqual(custom.order,["top","fi","world","digest"]);
});
test("user changes after migration are kept on subsequent loads",()=>{
 const result=prefs({
   "uutisvahti-news-order-v1":JSON.stringify(["digest","fi","world","top"]),
   "uutisvahti-week-after-regions-v1":"1"
 });
 assert.deepEqual(result.order,["digest","fi","world","top"]);
});

test("old saved year panel is permanently dropped, including hidden settings",()=>{
 const value=prefs({
  "uutisvahti-news-order-v1":JSON.stringify(["year","top","fi","world","digest"]),
  "uutisvahti-news-hidden-v1":JSON.stringify(["year","world"])
 });
 assert.deepEqual(value.order,["top","fi","world","digest"]);
 assert.deepEqual(value.hidden,["world"]);
});
