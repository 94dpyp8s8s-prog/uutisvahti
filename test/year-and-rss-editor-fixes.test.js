"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const cheerio=require("cheerio");
const {categoryForFeed,articleCategory,FEED_CATEGORIES}=require("../feed-categories");
const {YearReview}=require("../year-review");
const {loadWikipediaYearEvents}=require("../wikipedia-year-source");
const root=path.join(__dirname,"..");
const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const server=fs.readFileSync(path.join(root,"server.js"),"utf8");
const reader=fs.readFileSync(path.join(root,"custom-feeds.js"),"utf8");
const $=cheerio.load(html);
test("existing feed can be edited without deleting URL, location or enabled status",()=>{
 assert.ok(app.includes('data-edit-feed'));
 assert.ok(app.includes('data-feed-edit-form'));
 assert.ok(app.includes("feeds[index]={...item,source:name,category}"));
 assert.ok(app.includes("saveFeeds(feeds)"));
 assert.ok(app.includes("data-custom-toggle"));
 assert.ok(app.includes("data-remove-feed"));
 assert.ok(app.includes('existing.push({source,url,region,category,'));
 assert.equal($("#feed-form #feed-category").length,1);
 assert.equal($("#feed-category option").length,FEED_CATEGORIES.length);
});
test("RSS categories are strictly validated and stored per article",()=>{
 for(const [category] of FEED_CATEGORIES)assert.equal(categoryForFeed(category),category);
 assert.equal(categoryForFeed("unsafe"),"auto");
 assert.equal(articleCategory({title:"Headline"},{category:"economy"}).category,"economy");
 assert.equal(articleCategory({title:"Headline"},{category:"auto"}).category,undefined);
 assert.ok(server.includes("categoryForFeed(f.category)"));
 assert.ok(reader.includes('category:feed.category&&feed.category!=="auto"?feed.category:undefined'));
 assert.ok(app.includes('"health","sports","culture","other"'));
});
test("custom-feed DNS lookup supports Node HTTPS all:true while protecting internal IP ranges",()=>{
 assert.ok(reader.includes('dns.lookup(hostname,{all:true}'));
 assert.ok(reader.includes('addresses.some(record=>!publicAddress(record.address))'));
 assert.ok(reader.includes('if(options?.all)cb(null,[{address:record.address,family:record.family}])'));
 assert.ok(reader.includes('validateUrl(next)'));
});
test("12-month overview has a truthful source-backed fallback when AI is unavailable",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-year-fallback-"));
 const before=process.env.OPENAI_API_KEY;
 delete process.env.OPENAI_API_KEY;
 try{
   const now=Date.parse("2026-12-30T12:00:00Z");
   const review=new YearReview({file:path.join(dir,"year.json"),clock:()=>now});
   review.ingest([
     {title:"Large earthquake reported in March",url:"https://example.org/a",date:"2026-03-10T12:00:00Z",source:"Archive",region:"world",importance:10},
     {title:"Government agreement reported in June",url:"https://example.org/b",date:"2026-06-10T12:00:00Z",source:"Archive",region:"world",importance:10}
   ]);
   const result=review.get();
   assert.equal(result.status,"partial");
   assert.equal(result.summary,null);
   assert.equal(result.keyEvents.length,2);
   assert.equal(result.aiGenerated,false);
   assert.ok(result.partial);
   assert.ok(app.includes("function showYearTimeline()"));
   assert.ok(app.includes("timelineEvents"));
 }finally{
   if(before!==undefined)process.env.OPENAI_API_KEY=before;
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
test("MediaWiki recommended REST page endpoint used before action API fallback",async()=>{
 const now=Date.parse("2026-12-30T12:00:00Z");
 const calls=[];
 const fixture='<h2>Events</h2><h3>December</h3><ul><li>December 31 – A significant international agreement is signed by two countries.</li></ul>';
 const fake=async url=>{
   calls.push(url);
   if(url.includes("/2025/html"))return {ok:true,headers:{get:()=>null},text:async()=>fixture};
   return {ok:false,status:403,headers:{get:()=>null}};
 };
 const result=await loadWikipediaYearEvents(now,fake);
 assert.ok(calls[0].includes("/w/rest.php/v1/page/2025/html"));
 assert.ok(result.items.length>0);
 assert.ok(result.urls.some(x=>x.endsWith("/2025")));
 assert.ok(result.errors.some(x=>x.startsWith("2026:")));
});
test("annual card reports a real error instead of loading forever when the archive is empty",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-year-error-"));
 try{
   const review=new YearReview({file:path.join(dir,"year.json"),clock:()=>Date.parse("2026-12-30T12:00:00Z")});
   review.setExternalResult({errors:["2026: HTTP 403"]});
   assert.equal(review.get().status,"source_error");
   assert.equal(review.get().summary,null);
   assert.ok(app.includes("Aikajanan tapahtumia ei ole vielä saatu lähteistä"));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("year UI reports external source errors rather than infinite generating state",()=>{
 assert.ok(app.includes('d.sourceErrors?.length'));
 assert.ok(app.includes('Ulkoisen vuosilähteen haku epäonnistui'));
 assert.ok($("#year-review-text").length===0);
 assert.ok($("#year-timeline").length===1);
 assert.ok($("#year-review-meta").length===1);
});
