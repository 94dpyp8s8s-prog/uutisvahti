"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {ensureAppIcons}=require("../generate-icons");
const iconDir=path.join(__dirname,"..","public","icons");
test("approved Uutisvahti icon expands to PWA 192px and 512px PNGs",()=>{
  ensureAppIcons();
  for(const size of [192,512]){
    const file=fs.readFileSync(path.join(iconDir,"uutisvahti-"+size+"-v2.png"));
    assert.deepEqual([...file.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.equal(file.readUInt32BE(16),size);
    assert.equal(file.readUInt32BE(20),size);
    assert.equal(file[24],8); // RGBA 8-bit
    assert.equal(file[25],6);
    assert.ok(file.length>1000);
  }
});
