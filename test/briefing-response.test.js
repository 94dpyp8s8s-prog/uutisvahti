"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {briefingForNews}=require("../briefing-response");
const now=Date.parse("2026-12-30T12:00:00Z");
function news(title,ageHours=2,importance=8){
  return {title,url:"https://news.example/"+encodeURIComponent(title),date:new Date(now-ageHours*3600000).toISOString(),
    importance,source:"Testitoimitus",description:"Tarkistettavat uutistiedot",region:"world",places:[]};
}
test("a missing briefing is built from fresh RSS without returning an empty panel",()=>{
 const items=[news("Merkittävä poliittinen päätös"),news("Turvallisuustilanne muuttui"),news("Kansainvälinen talouspäätös")];
 let updated=0;
 const briefing={get(){return {entries:this.saved||[]};},update(incoming){
   updated++;this.saved=[{id:"important",article:incoming[0],provisional:false,expiresAt:now+3600000}];
 }};
 const result=briefingForNews(items,briefing,now);
 assert.equal(updated,1);
 assert.equal(result.briefingStatus.state,"ready");
 assert.equal(result.briefing.entries.length,1);
 assert.equal(result.top.length,3);
});
test("if briefing selection crashes, show honest previews of fresh RSS articles",()=>{
 const article=news("Tuore uutinen");
 const result=briefingForNews([article],{
   get:()=>({entries:[]}),
   update(){throw Error("Disk / selection error");}
 },now);
 assert.equal(result.briefingStatus.state,"preview");
 assert.equal(result.briefing.entries[0].article.title,article.title);
 assert.equal(result.briefing.entries[0].provisional,true);
 assert.equal(result.briefing.entries[0].older,false);
});
test("old RSS items display as old previews and do not masquerade as breaking events",()=>{
 const article=news("Vanhempi mutta saatavilla oleva uutinen",48);
 const result=briefingForNews([article],{get:()=>({entries:[]}),update(){throw Error("Should not run");}},now);
 assert.equal(result.top.length,0);
 assert.equal(result.briefing.entries.length,1);
 assert.equal(result.briefing.entries[0].older,true);
 assert.equal(result.briefingStatus.recent24h,0);
});
test("no RSS content is reported as truly empty without fabricated news",()=>{
 const result=briefingForNews([],{get:()=>({entries:[]})},now);
 assert.equal(result.briefingStatus.state,"empty");
 assert.equal(result.briefing.entries.length,0);
});
