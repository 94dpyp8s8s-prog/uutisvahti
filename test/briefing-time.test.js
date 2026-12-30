"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {briefingTimestamp,activeBriefingEntries}=require("../public/briefing-time");
const now=Date.parse("2026-12-30T13:00:00.000Z");
const article={url:"https://example.com/news",title:"Merkittävä uutistapahtuma"};
test("numerical 13-digit Unix millisecond expiresAt from StableBriefing is visible",()=>{
  const entry={id:"pinned",article,pinnedAt:now,expiresAt:now+24*60*60*1000};
  assert.equal(briefingTimestamp(entry.expiresAt),entry.expiresAt);
  assert.equal(activeBriefingEntries([entry],now).length,1);
});
test("numerical timestamps are also visible from provisional server fallback",()=>{
  const entry={id:"preview",article,provisional:true,pinnedAt:now,expiresAt:now+15*60*1000};
  assert.equal(activeBriefingEntries([entry],now).length,1);
});
test("ISO strings and numerical strings are supported without allowing expired stories",()=>{
  const iso={article,expiresAt:new Date(now+3600000).toISOString()};
  const milliseconds={article,expiresAt:String(now+3600000)};
  const expired={article,expiresAt:now-1};
  assert.deepEqual(activeBriefingEntries([iso,milliseconds,expired],now),[iso,milliseconds]);
});
test("invalid expiry values never show fabricated active news",()=>{
  assert.equal(activeBriefingEntries([{article,expiresAt:"not-a-date"},{article,expiresAt:null}],now).length,0);
});
test("frontend uses timestamp converter instead of Date.parse on expiresAt",()=>{
 const app=fs.readFileSync(path.join(__dirname,"..","public","app.js"),"utf8");
 const html=fs.readFileSync(path.join(__dirname,"..","public","index.html"),"utf8");
 assert.ok(app.includes("activeBriefingEntries(currentBriefing,Date.now())"));
 assert.ok(app.includes("briefingTimestamp(entry.expiresAt)-Date.now()"));
 assert.ok(!app.includes("Date.parse(entry.expiresAt)"));
 assert.ok(html.indexOf("/briefing-time.js")<html.indexOf("/app.js"));
});
