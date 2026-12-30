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
test("updated timestamp remains adjacent to the refresh button on mobile",()=>{
 const $=cheerio.load(html);
 const group=$(".header .header-actions .refresh-group");
 assert.equal(group.length,1);
 assert.equal(group.find("#refresh").length,1);
 assert.equal(group.find("#updated").length,1);
 assert.equal($(".header-meta #updated").length,0,"timestamp must not be hidden with desktop-only meta");
 assert.equal(group.find("#refresh .refresh-icon").length,1);
 assert.equal(group.find("#refresh .refresh-text").length,1);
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
test("refresh animation works until request finishes, with reduced-motion fallback",()=>{
 assert.ok(css.includes("#refresh.is-loading .refresh-icon"));
 assert.ok(css.includes("@keyframes uutisvahti-refresh-spin"));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce)"));
 assert.ok(css.includes("content:none!important"));
 assert.ok(app.includes("setRefreshLoading(true)"));
 assert.ok(app.includes("setRefreshLoading(false)"));
 assert.ok(app.includes('button.classList.toggle("is-loading",Boolean(isLoading))'));
 assert.ok(app.includes('button.setAttribute("aria-busy"'));
 assert.ok(!app.includes('b.textContent="Päivitetään…"'));
});
test("last refresh label uses actual server timestamp, not browser load time",()=>{
 const start=app.indexOf("function formatLastRefresh(");
 const end=app.indexOf("function setRefreshLoading(",start);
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
