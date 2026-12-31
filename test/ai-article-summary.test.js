"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function harness(articleReader,responseData){
 const requests=[];
 const source=fs.readFileSync(path.join(__dirname,"..","ai-summaries.js"),"utf8");
 const mod={exports:{}};
 const context={
   module:mod,console,Date,Map,Set,AbortSignal,
   process:{env:{
     OPENAI_API_KEY:"unit-test-fake-key",
     OPENAI_SUMMARY_MODEL:"integration-test-model",
     AI_DAILY_LIMIT:"10",AI_MONTHLY_LIMIT:"10"
   }},
   require(name){
     assert.equal(name,"./article-reader");
     return {readOriginalArticle:articleReader};
   },
   async fetch(_url,options){
     requests.push(JSON.parse(options.body));
     return {ok:true,async json(){return responseData||{output:[{
       type:"message",content:[{type:"output_text",
         text:"Viranomaisten mukaan toiminta muuttuu ensi vuonna. Muutokset arvioidaan vaiheittain uuden suunnitelman mukaisesti."}]
     }]};}};
   }
 };
 vm.runInNewContext(source,context,{filename:"ai-summaries.js"});
 return {summarize:mod.exports.summarize,requests};
}
const item={
 title:"Uutistapahtumasta julkaistiin uusia tietoja",
 description:"RSS syöte sisältää vain yhden lauseen.",
 url:"https://publisher.example/uutinen-123",
 source:"Julkaisija"
};
test("opening an article sends extracted publisher text, not RSS excerpt, to AI",async()=>{
 let reads=0;
 const {summarize,requests}=harness(async()=>{
   reads++;
   return {text:"Koko alkuperäisestä uutisesta kerätty tekstisisältö, joka käsittelee useita eri päätöksiä ja niiden vaikutuksia.".repeat(7),
     url:item.url};
 });
 const response=await summarize(item);
 assert.equal(response.ai,true);
 assert.equal(response.scope,"Alkuperäinen artikkeli");
 assert.equal(reads,1);
 assert.equal(requests.length,1);
 const payload=JSON.parse(requests[0].input);
 assert.ok(payload.alkuperainen_artikkeli.includes("Koko alkuperäisestä"));
 assert.equal(payload.rss_kuvaus,undefined);
 await summarize(item);
 assert.equal(requests.length,1,"success should be cached for subsequent readers");
 assert.equal(reads,1);
});
test("blocked publisher access is transparently labelled as RSS fallback",async()=>{
 const {summarize,requests}=harness(async()=>{throw Error("Maksumuuri");});
 const response=await summarize(item);
 assert.equal(response.ai,true);
 assert.equal(response.scope,"RSS-kuvaus");
 assert.equal(response.articleUnavailable,true);
 assert.equal(requests.length,1);
 const payload=JSON.parse(requests[0].input);
 assert.equal(payload.rss_kuvaus,item.description);
 assert.equal(payload.alkuperainen_artikkeli,undefined);
});
test("shared RSS briefing remains RSS-based and never downloads publisher page",async()=>{
 const {summarize,requests}=harness(async()=>{throw Error("Must not fetch article");});
 const response=await summarize({...item,url:"briefing:123",briefing:true});
 assert.equal(response.scope,"Usean RSS-lähteen tilannekuva");
 assert.equal(response.articleUnavailable,undefined);
 assert.ok(requests[0].instructions.includes("RSS-otsikoista"));
});


test("7-day digest uses RSS headlines only and a larger, dedicated AI output budget",async()=>{
 const {summarize,requests}=harness(async()=>{throw Error("Should not fetch original articles for aggregated digest");});
 const response=await summarize({...item,url:"digest:2026-12-30T13",dailyDigest:true,
   description:JSON.stringify([{otsikko:"Maailman tapahtuma",lahde:"Toimitus"}])});
 assert.equal(response.scope,"7 päivän uutiskatsaus");
 assert.equal(response.articleUnavailable,undefined);
 assert.ok(requests[0].instructions.includes("viimeisen seitsemän vuorokauden"));
 assert.ok(requests[0].max_output_tokens>=800);
 assert.ok(JSON.parse(requests[0].input).rss_kuvaus.includes("Maailman tapahtuma"));
});


test("all AI summary modes demand direct factual writing without RSS disclaimers",async()=>{
 const {summarize,requests}=harness(async()=>{throw Error("Publisher unavailable");});
 await summarize({...item,url:"briefing:direct-prose",briefing:true});
 await summarize({...item,url:"digest:direct-prose",dailyDigest:true});
 await summarize({...item,url:"https://example.com/direct-prose"});
 assert.equal(requests.length,3);
 for(const request of requests){
   assert.ok(request.instructions.includes("Aloita suoraan tapahtumalla"));
   assert.ok(request.instructions.includes("Älä selosta lähdeaineiston olemassaoloa"));
   assert.ok(request.instructions.includes("Säilytä epävarmuus"));
 }
});

test("retired annual summaries never make a paid request",async()=>{
 const {summarize,requests}=harness(async()=>{throw Error("Must not fetch annual article");});
 const response=await summarize({...item,url:"year-review:old",yearlyReview:true});
 assert.equal(response.ai,false);
 assert.equal(requests.length,0);
});


test("long complete news summaries are never cut at 850 characters",async()=>{
 const long=Array.from({length:16},(_,i)=>"Viranomaiset julkaisivat päätöksen numero "+(i+1)+", ja päätös vahvistettiin tiedotustilaisuudessa.").join(" ");
 assert.ok(long.length>850);
 const responseData={status:"completed",output:[{type:"message",content:[{type:"output_text",text:long}]}]};
 const {summarize,requests}=harness(async()=>({text:"Tarkistettu artikkeliteksti. ".repeat(100),
   url:item.url}),responseData);
 const result=await summarize({...item,url:"https://publisher.example/long-complete"});
 assert.equal(result.ai,true);
 assert.equal(result.summary,long);
 assert.ok(requests[0].max_output_tokens>=1000);
});
test("incomplete model output does not appear as a finished AI summary",async()=>{
 const partial={status:"incomplete",incomplete_details:{reason:"max_output_tokens"},
  output:[{type:"message",content:[{type:"output_text",text:"Hallitus päätti ja sen jälkeen"}]}]};
 const {summarize}=harness(async()=>({text:"Artikkelin teksti. ".repeat(70),url:item.url}),partial);
 const result=await summarize({...item,url:"https://publisher.example/incomplete"});
 assert.equal(result.ai,false);
 assert.equal(result.summary,item.description);
 assert.match(result.reason,/kesken/);
});
test("unfinished trailing sentence is not cached as a complete AI text",async()=>{
 const partial={status:"completed",
  output:[{type:"message",content:[{type:"output_text",text:"Hallitus teki merkittävän päätöksen mutta"}]}]};
 const {summarize,requests}=harness(async()=>({text:"Artikkelin teksti. ".repeat(70),url:item.url}),partial);
 const first=await summarize({...item,url:"https://publisher.example/unfinished"});
 const second=await summarize({...item,url:"https://publisher.example/unfinished"});
 assert.equal(first.ai,false);
 assert.equal(second.ai,false);
 assert.equal(requests.length,2,"partial AI outputs must not be cached");
});
