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
test("only articles within the previous 24h are admitted, with source diversity",()=>{
 const items=[sample(1),sample(2,"fi"),sample(3,"world",start-WINDOW-1),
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
     return {ai:true,summary:"Kuluneen 24 tunnin aikana tapahtui useita uutisissa mainittuja merkittäviä muutoksia ja viranomaispäätöksiä eri puolilla maailmaa."};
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
