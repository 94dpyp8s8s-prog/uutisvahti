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
test("header keeps branding and three navigation actions with hidden operational status",()=>{
 const $=cheerio.load(html);
 assert.equal($(".header .header-news-sort, #sort-important, #sort-latest").length,0);
 assert.equal($(".header .refresh-group, #refresh").length,0);
 assert.equal($(".header .brand").length,1);
 assert.equal($(".header .app-tabs .app-tab").length,2);
 assert.equal($(".header .app-tabs #settings-open").length,1);
 assert.equal($(".header #updated.sr-only").length,1);
 assert.equal($(".header #status.sr-only").length,1);
});
test("navigation is sticky in top header, not fixed to phone bottom edge",()=>{
 const $=cheerio.load(html);
 assert.equal($("header .app-tabs").length,1);
 assert.ok(css.includes(".header .app-tabs{"));
 assert.ok(css.includes("position:static!important;top:auto!important"));
 assert.ok(css.includes("bottom:auto!important"));
 assert.ok(css.includes("body{padding-bottom:0!important}"));
 assert.ok(css.includes("(display-mode:standalone)"));
 assert.ok(app.includes("ResizeObserver(syncStickyNavPosition).observe"));
});
test("pull-to-refresh remains available without the removed header button",()=>{
 assert.ok(app.includes("function refreshNow()"));
 assert.ok(app.includes('onRefresh:refreshNow'));
 assert.ok(!app.includes('setRefreshLoading('));
 assert.ok(!app.includes('$("refresh")'));
 assert.ok(css.includes(".pull-refresh-indicator.is-refreshing"));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce)"));
});
test("last refresh label uses actual server timestamp, not browser load time",()=>{
 const start=app.indexOf("function formatLastRefresh(");
 const end=app.indexOf("function syncStickyNavPosition(",start);
 assert.ok(start>=0&&end>start);
 const context=vm.createContext({Date,Intl});
 vm.runInContext(app.slice(start,end)+"\nglobalThis.formatLastRefresh=formatLastRefresh;",context);
 const fmt=context.formatLastRefresh;
 const sameDay=fmt("2026-12-30T09:30:00Z",Date.parse("2026-12-30T12:30:00Z"));
 assert.ok(sameDay.startsWith("Päivitetty klo "));
 assert.ok(!sameDay.includes("Ei päivitysaikaa"));
 const old=fmt("2026-12-28T09:30:00Z",Date.parse("2026-12-30T12:30:00Z"));
 assert.ok(old.startsWith("Päivitetty "));
 assert.ok(!old.startsWith("Päivitetty klo "));
 assert.equal(fmt(null),"Ei päivitysaikaa");
});
test("HTML IDs remain unique after refresh layout change",()=>{
 const $=cheerio.load(html),set=new Set();
 $("[id]").each((_i,element)=>{
   const id=$(element).attr("id");
   assert.equal(set.has(id),false,"duplicate id "+id);
   set.add(id);
 });
});
