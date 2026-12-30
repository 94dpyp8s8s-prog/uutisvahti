"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const cheerio=require("cheerio");
const {YearReview,selectYearEvents,selectTimelineEvents}=require("../year-review");
const {parseAnnualEvents,loadWikipediaYearEvents}=require("../wikipedia-year-source");
const now=Date.parse("2026-12-30T12:00:00Z");
function page(){
 return '<div class="mw-parser-output"><h2><span class="mw-headline">Events</span></h2>'+
  '<h3><span class="mw-headline">November</span></h3>'+
  '<ul><li>November 19 – A major international agreement is signed between governments.</li></ul>'+
  '<h3><span class="mw-headline">December</span></h3>'+
  '<ul><li>December 31 – A large earthquake affects an urban region and rescue operations begin.</li>'+
  '<li>December 31 – A scientific breakthrough changes research priorities worldwide.</li></ul>'+
  '<h2>Births</h2><ul><li>December 28 – Birth of someone unrelated to the events listing.</li></ul></div>';
}
function event(i,month,year=2026,source="Publisher "+i){
 return {
  url:"https://example.com/"+i,title:"A consequential international event "+i,
  date:new Date(Date.UTC(year,month,10)).toISOString(),
  description:"An overview based on documented source articles.",
  source,region:"world",importance:12+i/10
 };
}
test("Wikipedia 2025 archive only contributes events inside rolling year",()=>{
 const items=parseAnnualEvents(page(),2025,now);
 assert.equal(items.length,2);
 assert.ok(items[0].title.includes("earthquake"));
 assert.ok(items[0].url.endsWith("/2025"));
 assert.equal(items.some(x=>x.title.includes("Birth of")),false);
});
test("parser handles wrapped MediaWiki headings",()=>{
 const html='<div class="mw-parser-output"><div class="mw-heading mw-heading2"><h2>Events</h2></div>'+
  '<div class="mw-heading mw-heading3"><h3 id="January">January</h3></div>'+
  '<ul><li>January 4 – A government signs a significant agreement to change economic policy.</li></ul>'+
  '<div class="mw-heading mw-heading3"><h3 id="February">February</h3></div>'+
  '<ul><li>February 12 – A significant international scientific agreement is announced.</li></ul></div>';
 assert.equal(parseAnnualEvents(html,2026,now).length,2);
});
test("one request per year and partial source failure is disclosed",async()=>{
 const seen=[];
 const fake=async url=>{
   seen.push(url);
   if(url.includes("2025"))return {ok:true,headers:{get:()=>null},json:async()=>({parse:{text:page()}})};
   throw Error("Source blocked");
 };
 const result=await loadWikipediaYearEvents(now,fake);
 assert.ok(seen.length>=2&&seen.length<=8,"both years attempted with REST, Action API, desktop and mobile HTML");
 assert.equal(result.urls.length,1);
 assert.ok(result.items.length>0);
 assert.equal(result.errors.length,1);
});
test("archive persists multiple historical events on the same Wikipedia source URL",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-year-"));
 const file=path.join(dir,"state.json");
 try{
   const review=new YearReview({file,clock:()=>now});
   const parsed=parseAnnualEvents(page(),2026,now);
   const item=parsed[0];
   assert.ok(item);
   const items=[item,
     {...item,title:"A second independently documented historical event",
       date:new Date(Date.UTC(2026,9,10)).toISOString()},
     {...item,title:"A third distinct historical event",
       date:new Date(Date.UTC(2026,8,7)).toISOString()}];
   review.ingest(items);
   review.setExternalResult({urls:["https://en.wikipedia.org/wiki/2026"],errors:[]});
   assert.equal(review.get().articleCount,items.length);
   const other=new YearReview({file,clock:()=>now});
   assert.equal(other.get().articleCount,items.length);
   assert.deepEqual(other.get().externalSources,["https://en.wikipedia.org/wiki/2026"]);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("articles outside last 365 days never appear in selection",()=>{
 const items=[event(1,0,2025),event(2,0,2026),event(3,10,2026)];
 const result=selectYearEvents(items,now);
 assert.equal(result.some(x=>x.url.endsWith("/1")),false);
 assert.equal(result.length,2);
});
test("AI summary is never fabricated from a single month of RSS articles",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-year-"));
 const file=path.join(dir,"state.json"),prior=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY="test-only";
 try{
   let calls=0;
   const review=new YearReview({file,clock:()=>now});
   await review.update([event(1,11),event(2,11),event(3,11)],async()=>{
     calls++;return {ai:true,summary:"Fabricated"};
   });
   assert.equal(calls,0);
   assert.equal(review.get().summary,null);
   assert.equal(review.get().partial,true);
 }finally{
   if(prior===undefined)delete process.env.OPENAI_API_KEY;
   else process.env.OPENAI_API_KEY=prior;
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
test("review summarizes month-diverse archive and reports actual coverage",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-year-"));
 const prior=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="test-only";
 try{
   const review=new YearReview({file:path.join(dir,"state.json"),clock:()=>now});
   const items=Array.from({length:12},(_,i)=>event(i,i));
   let prompt=null;
   await review.update(items,async input=>{
     prompt=input;
     return {ai:true,summary:"Kuluneen vuoden aikana eri puolilla maailmaa tapahtui useita merkittäviä yhteiskunnallisia ja tieteellisiä muutoksia. Tapahtumat perustuvat arkistoituun lähdeaineistoon."};
   });
   assert.equal(review.get().status,"ready");
   assert.equal(review.get().monthsCovered,12);
   assert.equal(review.get().partial,false,"January coverage is close enough to the year start");
   assert.equal(prompt.yearlyReview,true);
   assert.ok(prompt.description.includes("aineiston_alku"));
 }finally{
   if(prior===undefined)delete process.env.OPENAI_API_KEY;
   else process.env.OPENAI_API_KEY=prior;
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
test("homepage includes matching 12-month card and saved section preference",()=>{
 const html=fs.readFileSync(path.join(__dirname,"..","public","index.html"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"..","public","app.js"),"utf8");
 const $=cheerio.load(html);
 assert.equal($("#year-review.daily-digest[data-news-section='year']").length,1);
 assert.equal($("#year-review-text").length,0);
 assert.equal($("#year-review-meta").length,1);
 assert.ok(app.includes('year:"Viimeiset 12 kuukautta"'));
 assert.ok(app.includes("showYearReview();"));
 assert.ok(app.includes("refreshYearReviewWhenReady();"));
});


test("real Wikipedia nested same-day events are inherited and kept separately",()=>{
  const html='<h2>Events</h2><h3>January</h3>'+
    '<ul><li>January 1<ul>'+
    '<li>Country A adopts a new currency as part of a regional integration agreement.</li>'+
    '<li>A major international earthquake causes a nationwide emergency response.</li>'+
    '</ul></li><li>January 3 – A historic treaty is signed between two governments.</li></ul>'+
    '<h2>Births</h2><ul><li>January 4 – This is not an event and must be excluded.</li></ul>';
  const items=parseAnnualEvents(html,2026,Date.parse("2026-12-30T12:00:00Z"));
  assert.equal(items.length,3);
  assert.equal(items.filter(x=>x.date==="2026-01-01T00:00:00.000Z").length,2);
  assert.ok(items.some(x=>x.title.includes("new currency")));
  assert.ok(items.some(x=>x.title.includes("earthquake")));
  assert.ok(!items.some(x=>x.title.includes("not an event")));
});


test("public Wikipedia HTML is used when both API endpoints fail",async()=>{
  const now=Date.parse("2026-12-30T12:00:00Z");
  const calls=[];
  const html='<h2>Events</h2><h3>March</h3><ul><li>March 12 – A major global agreement is reached by two governments.</li></ul>';
  const fetcher=async url=>{
    calls.push(url);
    if(url.endsWith("/wiki/2026"))return {ok:true,headers:{get:()=>null},text:async()=>html};
    return {ok:false,status:403,headers:{get:()=>null}};
  };
  const result=await loadWikipediaYearEvents(now,fetcher);
  assert.ok(calls.some(url=>url.endsWith("/wiki/2026")));
  assert.ok(result.items.some(item=>item.date.startsWith("2026-03-12")));
  assert.ok(result.urls.some(url=>url.endsWith("/wiki/2026")));
});


test("timeline shows at least 30 distinct dated events across 12 months when archive supports it",()=>{
  const now=Date.parse("2026-12-30T12:00:00Z");
  const items=[];
  for(let month=1;month<=12;month++){
    for(let n=1;n<=4;n++)items.push({
      title:"Significant international event "+month+"-"+n+" brings a major policy change",
      date:new Date(Date.UTC(2026,month-1,n+1)).toISOString(),
      url:"https://en.wikipedia.org/wiki/2026",
      source:"Wikipedia – 2026",importance:20-n
    });
  }
  const picked=selectTimelineEvents(items,now);
  assert.ok(picked.length>=30);
  assert.equal(new Set(picked.map(item=>item.date.slice(0,7))).size,12);
  assert.ok(picked.every(item=>item.title&&item.url&&item.source&&item.date));
  assert.deepEqual(picked.map(item=>item.date),picked.map(item=>item.date).sort());
});
test("timeline never fabricates extra events to reach 30",()=>{
  const now=Date.parse("2026-12-30T12:00:00Z");
  const item={title:"A major international treaty was approved.",date:"2026-08-15T00:00:00Z",
    source:"Archive",url:"https://example.com/event",importance:15};
  assert.equal(selectTimelineEvents([item],now).length,1);
});
test("annual timeline UI uses a single vertical line with month headings and stacked event cards",()=>{
  const html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
  const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
  const $=cheerio.load(html);
  const styles=fs.readFileSync(path.join(__dirname,"../public/styles.css"),"utf8");
  assert.equal($("#year-timeline[role='region']").length,1);
  assert.equal($("#year-timeline-count").length,1);
  assert.ok(app.includes("function showYearTimeline()"));
  assert.ok(app.includes("showYearTimeline();"));
  assert.ok(app.includes('track.className="year-timeline-track"'));
  assert.ok(app.includes('heading.className="year-timeline-month-heading"'));
  assert.ok(app.includes('card.className="year-timeline-event"'));
  assert.ok(app.includes("Date.parse(b.date)-Date.parse(a.date)"));
  assert.ok(styles.includes(".year-timeline-track:before"));
  assert.ok(styles.includes("flex-direction:column"));
  assert.ok(!styles.includes("grid-template-columns:repeat(12,"));
  assert.ok(styles.includes(".year-timeline-scroll{width:100%;max-width:100%;min-width:0;overflow:visible}"));
  assert.equal($("#year-review-text").length,0);
  assert.ok(app.includes("function yearTimelineShortTitle"));
  assert.ok(app.includes('link.title=String(entry.title)'));
  assert.ok(styles.includes("gap:3px"));
  assert.ok(styles.includes("padding:5px 8px"));
});

test("short event titles use verbatim words and preserve full title in linked element",()=>{
  const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
  const source=app.match(/function yearTimelineShortTitle\([\s\S]*?\n\}/);
  assert.ok(source);
  const shorten=new Function(source[0]+"; return yearTimelineShortTitle;")();
  const full="An important international agreement was reached after extensive diplomatic negotiations today";
  assert.equal(shorten(full),"An important international agreement was reached after extensive diplomatic…");
  assert.equal(shorten("Important treaty signed"),"Important treaty signed");
  assert.ok(app.includes('link.setAttribute("aria-label",String(entry.title))'));
});


test("mobile Wikipedia fallback extracts events when other historical sources are blocked",async()=>{
 const now=Date.parse("2026-12-30T12:00:00Z");
 const calls=[];
 const fixture='<h2>Events</h2><h3>June</h3><ul><li>June 10 – A major international agreement is signed and announced worldwide.</li></ul>';
 const fake=async url=>{
   calls.push(url);
   if(url.includes("en.m.wikipedia.org/wiki/2026"))return {ok:true,headers:{get:()=>null},text:async()=>fixture};
   return {ok:false,status:403,headers:{get:()=>null}};
 };
 const data=await loadWikipediaYearEvents(now,fake);
 assert.ok(calls.some(url=>url.includes("en.m.wikipedia.org/wiki/2026")));
 assert.ok(data.items.some(item=>item.date.startsWith("2026-06-10")));
});
test("annual controls can request retry, show only five entries, and expand on demand",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
 const server=fs.readFileSync(path.join(__dirname,"../server.js"),"utf8");
 const $=cheerio.load(html);
 assert.equal($("#year-timeline-retry").length,1);
 assert.equal($("#year-timeline-expand").length,1);
 assert.ok(app.includes("events.slice(0,yearTimelineExpanded?events.length:5)"));
 assert.ok(app.includes('fetch("/api/year-review/refresh"'));
 assert.ok(server.includes('app.post("/api/year-review/refresh"'));
 assert.ok(server.includes("historicalMonths>=6?SOURCE_TTL:5*60000"));
});
