"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {StableBriefing,sameEvent,DAY_MS}=require("../stable-briefing");
function fixture(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"uutisvahti-briefing-"));
  return {file:path.join(dir,"briefing.json"),cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
const base=Date.parse("2026-12-30T12:00:00Z");
function news(title,score,url,time=base,place=""){
  return {title,importance:score,url:"https://example.com/"+url,date:new Date(time).toISOString(),
    source:"Lähde "+url,region:"world",description:"",places:place?[{name:place,country:"Suomi"}]:[]};
}
test("a weaker new article does not replace a pinned event",()=>{
  const io=fixture();
  try{
    let now=base;
    const b=new StableBriefing({file:io.file,clock:()=>now});
    const strong=[
      "Ukrainan itärajan vakava turvallisuuskriisi jatkuu",
      "Euroopan keskuspankki muutti rahapolitiikan korkoennustetta",
      "Eduskuntapuolueet sopivat sosiaaliturvan laajasta uudistuksesta",
      "Meriliikenteen häiriö pysäytti kansainväliset kuljetukset",
      "Tutkijat löysivät poikkeuksellisen ilmastoilmiön arktisella alueella"
    ].map((title,i)=>news(title,15-i,"event-"+i));
    const first=b.update(strong);
    assert.equal(first.entries.length,5);
    now+=3600000;
    const next=b.update([...strong,news("Pienempi paikallinen tiedote",3,"low",now)]);
    assert.deepEqual(next.entries.map(x=>x.id),first.entries.map(x=>x.id));
  }finally{io.cleanup();}
});
test("a significantly more important development can replace the weakest event",()=>{
  const io=fixture();
  try{
    let now=base;
    const b=new StableBriefing({file:io.file,clock:()=>now});
    const five=[
      "Ukrainan itärajan vakava turvallisuuskriisi jatkuu",
      "Euroopan keskuspankki muutti rahapolitiikan korkoennustetta",
      "Eduskuntapuolueet sopivat sosiaaliturvan laajasta uudistuksesta",
      "Meriliikenteen häiriö pysäytti kansainväliset kuljetukset",
      "Tutkijat löysivät poikkeuksellisen ilmastoilmiön arktisella alueella"
    ].map((title,i)=>news(title,15-i,"event-"+i));
    const first=b.update(five);
    now+=3600000;
    const newItem=news("Merkittävä historiallinen poliittinen ratkaisu",32,"new",now);
    const result=b.update([...five,newItem]);
    assert.ok(result.entries.some(e=>e.article.url===newItem.url));
    assert.ok(result.entries.some(e=>e.id===first.entries[0].id));
  }finally{io.cleanup();}
});
test("matched event retains original pinning time and updates source count",()=>{
  const io=fixture();
  try{
    let now=base;
    const b=new StableBriefing({file:io.file,clock:()=>now});
    const old=news("Myrsky katkaisee sähköt laajalti Helsingissä",14,"storm-1",now,"Helsinki");
    const first=b.update([old]).entries[0];
    now+=7200000;
    const newStory={...news("Myrsky katkaisee sähköt laajalti Helsingissä",15,"storm-2",now,"Helsinki"),source:"Toinen toimitus"};
    const second=b.update([old,newStory]).entries[0];
    assert.equal(second.id,first.id);
    assert.equal(second.pinnedAt,first.pinnedAt);
    assert.equal(second.expiresAt,first.expiresAt);
    assert.equal(second.sourceCount,2);
  }finally{io.cleanup();}
});
test("a 24 hour old pinned event expires even if the original article remains",()=>{
  const io=fixture();
  try{
    let now=base;
    const b=new StableBriefing({file:io.file,clock:()=>now});
    const story=news("Ainutlaatuinen kansallinen päätös",15,"decision",now);
    b.update([story]);
    now+=DAY_MS+1000;
    assert.equal(b.get().entries.length,0);
    assert.equal(b.update([]).entries.length,0);
  }finally{io.cleanup();}
});
test("briefing restores saved entries after process restart",()=>{
  const io=fixture();
  try{
    const first=new StableBriefing({file:io.file,clock:()=>base});
    first.update([news("Merkittävä kansainvälinen tapahtuma",16,"event")]);
    const second=new StableBriefing({file:io.file,clock:()=>base+2000});
    assert.equal(second.get().entries.length,1);
    assert.equal(second.get().entries[0].article.title,"Merkittävä kansainvälinen tapahtuma");
  }finally{io.cleanup();}
});
test("unrelated same-city stories do not collapse into one event",()=>{
  const x=news("Helsingin kaupunginvaltuusto päätti koulurakennuksesta",13,"school",base,"Helsinki");
  const y=news("Helsingissä käynnistyy uusi joukkoliikennehanke",13,"transport",base,"Helsinki");
  assert.equal(sameEvent(x,y),false);
});


test("AI event briefs are generated once, cached, and shared across visitors",async()=>{
  const io=fixture(),previousKey=process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY="test-key-no-network";
  try{
    const b=new StableBriefing({file:io.file,clock:()=>base});
    b.update([
      news("Eduskunta hyväksyi merkittävän uuden lainsäädännön",15,"law"),
      news("Maanjäristys aiheutti vakavia tuhoja rannikkoseudulla",14,"quake")
    ]);
    let calls=0;
    const fake=async item=>{
      calls++;assert.equal(item.briefing,true);
      assert.match(item.description,/Lähde/);
      return {ai:true,summary:"RSS-lähteiden perusteella laadittu neutraali tilannekuva tapahtumasta."};
    };
    await b.enrich(b.slots.map(x=>x.article),fake);
    assert.equal(calls,2);
    assert.equal(b.get().entries.filter(e=>e.aiSummary).length,2);
    await b.enrich(b.slots.map(x=>x.article),fake);
    assert.equal(calls,2);
    const restored=new StableBriefing({file:io.file,clock:()=>base+5000});
    assert.equal(restored.get().entries.filter(e=>e.aiSummary).length,2);
  }finally{
    if(previousKey===undefined)delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY=previousKey;
    io.cleanup();
  }
});
test("AI summaries respect the automatic daily budget, not one call per page view",async()=>{
  const io=fixture(),previousKey=process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY="test-key-no-network";
  try{
    const b=new StableBriefing({file:io.file,clock:()=>base});
    b.update([
      news("Turvallisuustilanteesta julkaistiin uusi kansainvälinen raportti",16,"security"),
      news("Valtiovarainministerit tekivät merkittävän talouspäätöksen",15,"economy"),
      news("Tutkimusryhmä kertoi ilmaston poikkeuksellisesta kehityksestä",14,"climate"),
      news("Julkinen terveydenhuolto valmistautui laajaan uudistukseen",13,"health")
    ]);
    let calls=0;
    const fake=async()=>{calls++;return {ai:true,summary:"Yhteenvedon sisältö RSS-otsikoista ja kuvauksista."};};
    const items=b.slots.map(x=>x.article);
    await b.enrich(items,fake);
    await b.enrich(items,fake);
    await b.enrich(items,fake);
    assert.ok(calls<=3);
    assert.equal(calls,3);
  }finally{
    if(previousKey===undefined)delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY=previousKey;
    io.cleanup();
  }
});


test("quiet news day still displays strongest current RSS event instead of an empty briefing",()=>{
  const io=fixture();
  try{
    const b=new StableBriefing({file:io.file,clock:()=>base});
    const low=[
      news("Paikallinen joukkoliikenne laajentaa viikonloppureittejä",2,"bus"),
      news("Museo avasi uuden näyttelyn keskustassa",3,"museum"),
      news("Urheilukeskus julkaisi kauden aikataulun",2,"sport")
    ];
    const result=b.update(low);
    assert.ok(result.entries.length>0);
    assert.equal(result.entries[0].article.title,low[1].title);
    assert.ok(result.entries.every(e=>e.expiresAt-e.pinnedAt===DAY_MS));
  }finally{io.cleanup();}
});
test("no invented important news when there are no fresh RSS headlines",()=>{
  const io=fixture();
  try{
    const b=new StableBriefing({file:io.file,clock:()=>base});
    const older=news("Viime viikon vanha tapahtuma",30,"old",base-DAY_MS-1000);
    assert.equal(b.update([older]).entries.length,0);
  }finally{io.cleanup();}
});
