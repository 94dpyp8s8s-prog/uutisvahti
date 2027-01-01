"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const cheerio=require("cheerio");
const {rssImage,safeImageUrl,IMAGE_FIELDS}=require("../news-images");

test("RSS images use publisher-provided media thumbnails and HTTPS image enclosures",()=>{
 const thumb="https://images.example.com/photo.jpg";
 assert.equal(rssImage({mediaThumbnail:[{$:{url:thumb}}]}),thumb);
 assert.equal(rssImage({enclosure:{url:"https://cdn.example.com/photo.webp",type:"image/webp"}}),
   "https://cdn.example.com/photo.webp");
 assert.equal(rssImage({contentEncoded:'<p>Text</p><img src="https://cdn.example.com/news.jpg">'}),
   "https://cdn.example.com/news.jpg");
 assert.equal(rssImage({enclosure:{url:"https://cdn.example.com/video.mp4",type:"video/mp4"}}),null);
 assert.ok(IMAGE_FIELDS.item.some(field=>field[0]==="media:thumbnail"));
});
test("image extraction rejects insecure or inappropriate URLs",()=>{
 for(const bad of ["http://example.com/image.jpg","javascript:alert(1)","data:image/png;base64,abc",
   "https://localhost/pic.jpg","https://127.0.0.1/pic.jpg","https://example.com/pic.svg"]){
   assert.equal(safeImageUrl(bad),null,bad);
 }
 assert.equal(rssImage({}),null);
});
test("server and custom feeds extract images but never embed restricted Yle photographs",()=>{
 const server=fs.readFileSync(path.join(__dirname,"../server.js"),"utf8");
 const custom=fs.readFileSync(path.join(__dirname,"../custom-feeds.js"),"utf8");
 assert.ok(server.includes("customFields:IMAGE_FIELDS"));
 assert.ok(server.includes('feed.source==="Yle"?null:rssImage(x)'));
 assert.ok(custom.includes("customFields:IMAGE_FIELDS"));
 assert.ok(custom.includes("rssImage(x)"));
 assert.ok(custom.includes("feed.url)?null:rssImage(x)"));
});
test("responsive editorial main and sidebar containers are present",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
 const css=fs.readFileSync(path.join(__dirname,"../public/styles.css"),"utf8");
 const app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
 const $=cheerio.load(html);
 assert.equal($("#view-news .editorial-columns>#news-layout").length,1);
 assert.equal($("#view-news .editorial-columns>.editorial-sidebar").length,1);
 assert.equal($("#sidebar-important").length,1);
 assert.equal($("#sidebar-latest").length,1);
 assert.ok(css.includes(".editorial-columns{display:grid"));
 assert.ok(css.includes("grid-template-columns:minmax(0,1fr) 315px"));
 assert.ok(css.includes("@media(max-width:740px)"));
 assert.ok(css.includes(".news-card-image"));
 assert.ok(app.includes("function renderSidebar()"));
 assert.ok(app.includes('draw("sidebar-important",important)'));
 assert.ok(app.includes('draw("sidebar-latest",latest)'));
 assert.ok(app.includes("$"+"{newsImage(item)}"));
 assert.ok(app.includes('alt="" loading="lazy" decoding="async"'));
 assert.ok(app.includes("renderSidebar();"));
});
