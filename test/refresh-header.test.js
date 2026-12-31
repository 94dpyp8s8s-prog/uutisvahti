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
test("top bar presents only Tärkeimmät and Uusimmat, with hidden update status",()=>{
 const $=cheerio.load(html);
 const group=$(".header .header-news-sort");
 assert.equal(group.length,1);
 assert.deepEqual(group.children("button").map((_i,b)=>$(b).text().trim()).get(),["Tärkeimmät","Uusimmat"]);
 assert.equal($(".header #refresh, .header .refresh-group").length,0);
 assert.equal($(".header #updated.sr-only").length,1);
 assert.equal($(".header #status.sr-only").length,1);
});
test("sticky navigation is offset by measured header height across mobile and standalone",()=>{
 assert.ok(css.includes("--uutisvahti-header-height"));
 assert.ok(css.includes("top:calc(var(--uutisvahti-header-height) + 7px)"));
 assert.ok(css.includes("top:calc(var(--uutisvahti-header-height) + 5px)"));
 assert.ok(css.includes("z-index:1400"));
 assert.ok(css.includes("z-index:1200"));
 assert.ok(app.includes("ResizeObserver(syncStickyNavPosition).observe"));
 assert.ok(app.includes('header.getBoundingClientRect().height'));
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
