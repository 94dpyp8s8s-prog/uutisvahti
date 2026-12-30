"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {classifyNewsRegion}=require("../public/news-region");
const base=(title,region="fi",description="")=>({title,description,region,
  source:region==="fi"?"Helsingin Sanomat":"BBC World",language:region==="fi"?"fi":"en"});
function expect(title,startingRegion,expected,description=""){
 const result=classifyNewsRegion(base(title,startingRegion,description));
 assert.equal(result.region,expected,JSON.stringify({title,description,result}));
}
test("a Finnish publisher's American journalist biography belongs abroad",()=>{
 expect("Amerikkalaisen toimittajan elämästä paljastui uusi käänne","fi","world");
 expect("Yhdysvaltalainen toimittaja kertoo elämästään","fi","world");
 expect("New Yorkissa asuvan amerikkalaisen kirjailijan elämä","fi","world");
});
test("stories about foreign countries are international regardless of Finnish source",()=>{
 expect("Britannian hallitus teki uuden päätöksen","fi","world");
 expect("Venäjän ja Ukrainan presidentit kommentoivat sotaa","fi","world");
 expect("Saksan talouskasvu hidastuu","fi","world");
 expect("Washingtonissa järjestetty tilaisuus","fi","world");
});
test("an English-language foreign publisher's report about Finland belongs to Finnish news",()=>{
 expect("Finland announces a major education reform","world","fi");
 expect("Helsinki parliament building draws international attention","world","fi");
 expect("Finska politiker diskuterar reform i Helsingfors","world","fi","Suomi selvittää uudistusta");
});
test("Finnish domestic government, welfare, cities and citizens remain Finnish news",()=>{
 expect("Eduskunta hyväksyi lakiesityksen","fi","fi");
 expect("Kela muuttaa tukien maksupäiviä","world","fi");
 expect("Tampereen raitiotie saa jatkoa","fi","fi");
 expect("Suomen talous vahvistui loppuvuonna","world","fi");
});
test("stories with real impact on Finland remain Finnish even if international actors appear",()=>{
 expect("Suomen presidentti tapasi Yhdysvaltain presidentin","fi","fi");
 expect("Suomi osallistuu Naton harjoitukseen","world","fi");
 expect("Helsingin lentokentän yhteydet New Yorkiin muuttuvat","fi","fi");
});
test("the article subject, not a publisher's country, decides geography",()=>{
 const american=classifyNewsRegion({...base("Amerikkalaisen toimittajan elämä","fi"),source:"Yle"});
 assert.equal(american.region,"world");
 assert.equal(american.evidence,"foreign");
 const finnish=classifyNewsRegion({...base("Finland faces an election","world"),source:"BBC World"});
 assert.equal(finnish.region,"fi");
 assert.equal(finnish.evidence,"finland");
});
test("ambiguous stories preserve their previously assigned region rather than shifting randomly",()=>{
 const title="Tutkijat julkaisivat kiinnostavan uuden selvityksen";
 for(const original of ["fi","world"]){
   const output=classifyNewsRegion(base(title,original));
   assert.equal(output.region,original);
   assert.equal(output.evidence,"feed_fallback");
   assert.equal(output.classified,false);
 }
});
test("Finnish publication language alone is not proof of Finland relevance",()=>{
 expect("Hollywood-tähden uran vaiheet","fi","world");
 expect("Ruotsalaisen kirjailijan muistot","fi","world");
 const x=classifyNewsRegion(base("Amerikkalaisen toimittajan elämä","fi"));
 assert.equal(x.region,"world");
});
test("integration: server applies location classifier before feed cache and custom RSS responses",()=>{
 const s=fs.readFileSync(path.join(__dirname,"..","server.js"),"utf8");
 assert.ok(s.includes('require("./public/news-region")'));
 assert.ok(s.includes("const location=classifyNewsRegion(item);"));
 assert.ok(s.includes("region:location.region"));
 assert.ok(s.includes("deduplicate(responses.flatMap(x=>x.items)).map(addFreeSummaryAndLocation)"));
 assert.ok(s.includes(".map(addFreeSummaryAndLocation).sort("));
});
