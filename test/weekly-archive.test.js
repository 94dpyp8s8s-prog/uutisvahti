"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {WeeklyArchive,WINDOW}=require("../weekly-archive");
const {DailyDigest}=require("../daily-digest");
const start=Date.parse("2026-12-31T12:00:00Z");
function article(id,date,source="Publisher "+id){
 return {url:"https://example.test/"+id,title:"Uutinen "+id,date:new Date(date).toISOString(),
  source,region:"world",description:"Tarkistettava uutiskuvaus",importance:10};
}
test("migrates only recent RSS entries, preserves the old file, and feeds the same weekly digest",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-weekly-"));
 const file=path.join(dir,"weekly.json"),legacyFile=path.join(dir,"legacy.json");
 const before=process.env.OPENAI_API_KEY;
 delete process.env.OPENAI_API_KEY;
 try{
  const rss=article("rss",start-6*24*3600000);
  const old=article("old",start-WINDOW-1);
  const wiki=article("wiki",start-1000,"Wikipedia – 2026");
  const legacy=JSON.stringify({archive:[rss,old,wiki],summary:"Old paid annual summary"});
  fs.writeFileSync(legacyFile,legacy);
  const archive=new WeeklyArchive({file,legacyFile,clock:()=>start});
  assert.deepEqual(archive.items,[rss]);
  assert.equal(fs.readFileSync(legacyFile,"utf8"),legacy);
  assert.deepEqual(JSON.parse(fs.readFileSync(file,"utf8")),{archive:[rss]});
  const digest=new DailyDigest({file:path.join(dir,"digest.json"),clock:()=>start});
  const fresh=article("fresh",start);
  const items=archive.ingest([fresh,rss,wiki,old]);
  assert.equal(items.length,2);
  assert.deepEqual(new WeeklyArchive({file,legacyFile,clock:()=>start}).items,items);
  await digest.update(items,async()=>assert.fail("AI disabled"));
  assert.deepEqual(digest.get().highlights.map(x=>x.url).sort(),[rss.url,fresh.url].sort());
 }finally{
  if(before!==undefined)process.env.OPENAI_API_KEY=before;
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
test("weekly storage prunes expired items even without new articles and never resurrects legacy archive",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-weekly-"));
 const file=path.join(dir,"weekly.json"),legacyFile=path.join(dir,"legacy.json");
 try{
  let now=start;
  const archive=new WeeklyArchive({file,legacyFile,clock:()=>now});
  const rss=article("recent",start-1000);
  assert.equal(archive.ingest([rss,rss]).length,1);
  assert.equal(archive.ingest([article("future",start+7200000)]).length,1);
  now=start+WINDOW;
  assert.deepEqual(archive.ingest([]),[]);
  assert.deepEqual(JSON.parse(fs.readFileSync(file,"utf8")),{archive:[]});
  fs.writeFileSync(legacyFile,JSON.stringify({archive:[article("legacy",now)]}));
  assert.deepEqual(new WeeklyArchive({file,legacyFile,clock:()=>now}).items,[]);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("live server no longer imports, executes or exposes annual review work",()=>{
 const server=fs.readFileSync(path.join(__dirname,"../server.js"),"utf8");
 assert.doesNotMatch(server,/refreshYearSource|loadWikipediaYearEvents|year-review|YearReview|yearReview/);
 assert.match(server,/weeklyArchive.ingest\(enriched\)/);
 assert.match(server,/dailyDigest.update\(weeklyItems,summarize\)/);
 assert.match(server,/dailyDigest:dailyDigest.get\(\)/);
});
