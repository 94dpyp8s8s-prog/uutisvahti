"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {DailyDigest,recentItems,WINDOW}=require("../daily-digest");
const start=Date.parse("2026-12-30T13:00:00Z");
function sample(i,region="world",time=start,source="Publisher "+i){
 return {url:"https://example.com/news/"+i,title:"Important story "+i,
 description:"This story contains verifiable details about a public news event.",
 region,source,importance:12+i/10,date:new Date(time).toISOString()};
}
function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-digest-"));
 return {file:path.join(dir,"digest.json"),cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
test("only articles within the previous seven days are admitted, with source diversity",()=>{
 const items=[sample(1),sample(2,"fi",start-4*24*3600000),sample(3,"world",start-WINDOW-1),
   sample(4,"world",start+2*3600000)];
 const selected=recentItems(items,start);
 assert.deepEqual(selected.map(i=>i.url).sort(),[sample(1).url,sample(2).url].sort());
 const many=Array.from({length:10},(_,i)=>sample(i,"world",start,"Same source"));
 assert.ok(recentItems(many,start).length<=4);
});
test("shared digest generated once, persisted, and refreshed after eight hours",async()=>{
 const io=fixture(),old=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY="test-key-no-network";
 try{
   let now=start,calls=0;
   const d=new DailyDigest({file:io.file,clock:()=>now});
   const items=Array.from({length:8},(_,i)=>sample(i,i%3===0?"fi":"world"));
   const fake=async article=>{
     calls++;assert.equal(article.dailyDigest,true);
     assert.equal(article.briefing,undefined);
     assert.equal(JSON.parse(article.description).length,8);
     return {ai:true,summary:"Kuluneen seitsemän päivän aikana tapahtui useita uutisissa mainittuja merkittäviä muutoksia ja viranomaispäätöksiä eri puolilla maailmaa."};
   };
   await d.update(items,fake);
   assert.equal(d.get().status,"ready");
   assert.equal(d.get().articleCount,8);
   await d.update(items,fake);
   assert.equal(calls,1);
   const other=new DailyDigest({file:io.file,clock:()=>now+5000});
   assert.equal(other.get().status,"ready");
   now+=8*3600000+1000;
   await d.update(items.map(x=>({...x,date:new Date(now).toISOString()})),fake);
   assert.equal(calls,2);
 }finally{
   if(old===undefined)delete process.env.OPENAI_API_KEY;
   else process.env.OPENAI_API_KEY=old;
   io.cleanup();
 }
});
test("digest is not fabricated when there are no fresh sources",async()=>{
 const io=fixture(),old=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY="test-key-no-network";
 try{
   const d=new DailyDigest({file:io.file,clock:()=>start});
   let calls=0;
   await d.update([sample(1,"world",start-WINDOW-60000)],async()=>{calls++;});
   assert.equal(calls,0);
   assert.equal(d.get().summary,null);
 }finally{
   if(old===undefined)delete process.env.OPENAI_API_KEY;
   else process.env.OPENAI_API_KEY=old;
   io.cleanup();
 }
});

test("a previous 24-hour cached summary is not reused as a seven-day summary",async()=>{
 const io=fixture(),before=process.env.OPENAI_API_KEY;
 delete process.env.OPENAI_API_KEY;
 try{
   fs.writeFileSync(io.file,JSON.stringify({state:{
     summary:"Old day-only summary that must not be shown after moving to seven days.",
     generatedAt:new Date(start).toISOString(),from:new Date(start-24*3600000).toISOString(),
     to:new Date(start).toISOString(),articles:4,sources:["Old source"]
   }}));
   const digest=new DailyDigest({file:io.file,clock:()=>start});
   assert.notEqual(digest.get().status,"ready");
   assert.equal(digest.get().summary,null);
   await digest.update([sample(1,"world",start-3*24*3600000)],async()=>{throw Error("AI should not run");});
   assert.equal(digest.get().period,"7d");
   assert.equal(digest.get().highlights.length,1);
   assert.equal(digest.get().summary,null);
 }finally{
   if(before===undefined)delete process.env.OPENAI_API_KEY;
   else process.env.OPENAI_API_KEY=before;
   io.cleanup();
 }
});
test("weekly highlights retain real dates and links when AI is unavailable",async()=>{
 const io=fixture(),before=process.env.OPENAI_API_KEY;
 delete process.env.OPENAI_API_KEY;
 try{
  const digest=new DailyDigest({file:io.file,clock:()=>start});
  const older=sample(1,"world",start-6*24*3600000),tooOld=sample(2,"world",start-WINDOW-60000);
  await digest.update([older,tooOld],async()=>{throw Error("Should not call AI");});
  const data=digest.get();
  assert.equal(data.highlights.length,1);
  assert.equal(data.highlights[0].url,older.url);
  assert.equal(data.highlights[0].date,older.date);
 }finally{
  if(before===undefined)delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=before;
  io.cleanup();
 }
});


test("UI labels and AI instructions describe seven days, not one day",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
 const prompts=fs.readFileSync(path.join(__dirname,"../ai-summaries.js"),"utf8");
 const server=fs.readFileSync(path.join(__dirname,"../server.js"),"utf8");
 assert.ok(html.includes('id="daily-digest-title">Viimeiset 7 päivää'));
 assert.ok(html.includes('id="daily-digest-title">Viimeiset 7 päivää</h2>'));
 assert.ok(app.includes("weekly-digest-highlights"));
 assert.ok(prompts.includes("viimeisen seitsemän vuorokauden olennaisiin tapahtumiin"));
 assert.ok(server.includes("weeklyArchive.ingest(enriched)"));
 assert.ok(server.includes("dailyDigest.update(weeklyItems,summarize)"));
 assert.ok(!server.includes("refreshYearSource"));
});
