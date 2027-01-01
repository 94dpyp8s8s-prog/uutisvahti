"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const cheerio=require("cheerio");
const root=path.join(__dirname,"..");
const app=fs.readFileSync(path.join(root,"public","app.js"),"utf8");
const html=fs.readFileSync(path.join(root,"public","index.html"),"utf8");
const css=fs.readFileSync(path.join(root,"public","styles.css"),"utf8");

test("Kotimaa, Ulkomaat and Viimeiset 7 päivää have separate accessible header sort controls",()=>{
 const $=cheerio.load(html);
 const sections=[["fi","Kotimaa"],["world","Ulkomaat"],["digest","Viimeiset 7 päivää"]];
 for(const [id,title] of sections){
   const area=$('[data-news-section="'+id+'"]');
   assert.equal(area.length,1);
   assert.equal(area.find("h2").first().text().trim(),title);
   const sort=area.find(".section-sort");
   assert.equal(sort.length,1);
   assert.deepEqual(sort.find("[data-section-sort]").map((_i,b)=>$(b).text().trim()).get(),
     ["Tärkeimmät","Uusimmat"]);
   assert.deepEqual(sort.find("[data-section-sort]").map((_i,b)=>$(b).attr("data-section-sort")).get(),
     [id,id]);
   assert.deepEqual(sort.find("[aria-pressed]").map((_i,b)=>$(b).attr("aria-pressed")).get(),
     ["false","true"]);
 }
 assert.equal($(".header-news-sort, #sort-important, #sort-latest").length,0);
 assert.ok(css.includes(".editorial-columns .section-sort-option.is-active"));
 assert.ok(css.includes("@media(max-width:740px)"));
});
test("story publication metadata shows source and exact local Finnish day, month, hour and minute",()=>{
 const match=app.match(/function newsDateTime\(value\)\{[\s\S]*?\n\}/);
 assert.ok(match);
 const dateTime=new Function(match[0]+";return newsDateTime;")();
 assert.match(dateTime("2027-01-01T14:03:00Z"),/^\d{1,2}\.\d{1,2}\. \d{2}:\d{2}$/);
 assert.equal(dateTime("invalid"),"Ei julkaisuaikaa");
 assert.ok(app.includes('esc(item.source)} · <time datetime='));
 assert.ok(app.includes('newsDateTime(item.date)'));
 assert.ok(app.includes("esc(item.source)+' · '+esc(newsDateTime(item.date))"));
});
test("Kotimaa and Ulkomaat sorting is independently persisted and sorts by importance or publication date",()=>{
 const start=app.indexOf('const SECTION_SORT_KEY=');
 const end=app.indexOf('const PAGE_SIZE=',start);
 assert.ok(start>=0&&end>start);
 const context=vm.createContext({
   localStorage:{getItem:()=>JSON.stringify({fi:"important",world:"latest",digest:"important"}),
     setItem:()=>{}},
   document:{querySelectorAll:()=>[]},
   Date,Number,Object,JSON
 });
 vm.runInContext(app.slice(start,end)+
   '\nconst newsTimestamp=item=>Date.parse(item.date)||0;'+
   '\nglobalThis.compare=(a,b,id)=>compareSectionNews(a,b,id);'+
   '\nglobalThis.modes=sectionSortModes;',context);
 const older={date:"2026-12-30T12:00:00Z",importance:100};
 const newer={date:"2027-01-01T12:00:00Z",importance:2};
 assert.ok(context.compare(older,newer,"fi")<0);
 assert.ok(context.compare(older,newer,"world")>0);
 assert.equal(context.modes.digest,"important");
 assert.ok(app.includes('visibleCounts[id]=PAGE_SIZE'));
 assert.ok(app.includes('if(id==="digest")showDailyDigest()'));
});
test("weekly digest supports priority sorting even on older cached headlines",()=>{
 const weekly=fs.readFileSync(path.join(root,"daily-digest.js"),"utf8");
 assert.ok(weekly.includes("importance:Number.isFinite(Number(item.importance))"));
 assert.ok(app.includes('const knownScores=new Map('));
 assert.ok(app.includes('sectionSortModes.digest==="important"'));
 assert.ok(app.includes('available.sort((a,b)=>'));
 assert.ok(app.includes('small.textContent=[entry.source,Number.isFinite(date)?newsDateTime(entry.date):""]'));
 assert.ok(app.includes('button.dataset.sectionSort,button.dataset.order'));
});
