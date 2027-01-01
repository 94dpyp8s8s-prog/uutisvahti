"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const cheerio=require("cheerio");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
const css=fs.readFileSync(path.join(root,"public/styles.css"),"utf8");
const $=cheerio.load(html);

test("news sections retain simple Kotimaa, Ulkomaat and 7-day editorial flow",()=>{
 assert.deepEqual($("#news-layout>[data-news-section]").map((_i,e)=>$(e).attr("data-news-section")).get(),
   ["fi","world","digest"]);
 assert.equal($("#view-news .snapshot, #snapshot-title").length,0);
 assert.equal($("#settings-news-order, #news-empty-settings").length,0);
 assert.ok(!app.includes("function applyNewsOrder()"));
 assert.ok(!app.includes("updateSectionVisibility"));
});
test("footer RSS source controls are present after UUTISVAHTI v1.2 and not in settings",()=>{
 const footer=$("main footer");
 const rss=$("#footer-rss");
 assert.equal(footer.length,1);
 assert.equal(rss.length,1);
 assert.ok(footer.text().includes("UUTISVAHTI · v1.2"));
 assert.equal(footer.next()[0],rss[0],"RSS section follows the existing version footer");
 assert.equal($("#settings-panel #settings-feeds-group").length,0);
 assert.equal(rss.find("#settings-feeds-group #feed-form").length,1);
 assert.equal(rss.find("#custom-feed-list").length,1);
 assert.equal(rss.find("#source-list").length,1);
 assert.equal(rss.find("#source-catalog").length,1);
 for(const id of ["feed-url","feed-name","feed-region","feed-category","feed-location"]){
  assert.equal($("#footer-rss #"+id).length,1,id);
 }
 assert.ok(app.includes("setupFeedEditor();load();"),"RSS editor and handlers remain wired");
 assert.ok(!app.includes("refreshSaved();"));
 assert.ok(css.includes(".footer-rss #settings-feeds-group>summary"));
});
test("settings only retain appearance, map tiles, reading density and iPhone installation guide",()=>{
 for(const id of ["theme-choice","settings-map-style","news-density","settings-reset","iphone-home-guide"]){
  assert.equal($("#settings-panel #"+id).length,1,id);
 }
 for(const id of ["settings-discovery","header-filters","news-search","news-topic",
  "news-country","news-source","quick-topics","news-filter-clear",
  "interest-choices","settings-news-order","filters","settings-feeds-group"]){
  assert.equal($("#settings-panel #"+id).length,0,id);
 }
 assert.ok(!app.includes('$("interest-choices")'));
 assert.ok(!app.includes('$("news-search")'));
 assert.ok(!app.includes('$("settings-news-order")'));
});
test("browser title is only Uutisvahti",()=>{
 assert.equal($("head>title").text().trim(),"Uutisvahti");
});
test("every HTML ID remains unique after moving navigation and RSS",()=>{
 const ids=new Set();
 $("[id]").each((_i,node)=>{
  const id=$(node).attr("id");
  assert.equal(ids.has(id),false,"duplicate id "+id);
  ids.add(id);
 });
});
