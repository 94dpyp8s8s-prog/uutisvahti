"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const cheerio=require("cheerio");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const html=read("public/index.html");
const app=read("public/app.js");
const server=read("server.js");
const admin=read("admin.js");
const policy=read("public/tietosuoja.html");
const css=read("public/styles.css");
const sw=read("public/sw.js");
const $=cheerio.load(html);

test("privacy is strict by default without beacon, inline trackers or external startup resources",()=>{
 assert.ok(!html.includes("static.cloudflareinsights.com"));
 assert.ok(!html.includes("Cloudflare Web Analytics"));
 assert.ok(!html.includes('src="https://unpkg.com'));
 assert.ok(!html.includes('href="https://unpkg.com'));
 const loaded=$("head script[src], body script[src], head link[rel=stylesheet]");
 loaded.each((_i,element)=>{
  const src=$(element).attr("src")||$(element).attr("href");
  assert.ok(src.startsWith("/"),"initial assets must all be same-origin: "+src);
 });
 assert.equal($("head>script[src='/theme-boot.js?v=1']").length,1);
 assert.ok(!app.includes("cloudflareinsights"));
 assert.ok(!server.includes("stats.views++"));
 assert.ok(!admin.includes("Cloudflare Web Analytics"));
 assert.ok(!admin.includes("Sivun lataukset tämän palvelinkäynnistyksen jälkeen"));
});

test("news photos and third-party maps cannot load before explicit user interaction",()=>{
 assert.equal($("#privacy-enable-images[aria-pressed=false]").length,1);
 assert.equal($("#privacy-load-map").length,1);
 assert.equal($("#map-privacy-gate").length,1);
 assert.equal($("#news-map[hidden]").length,1);
 assert.ok(app.includes("let externalImagesEnabled=false;"));
 assert.ok(app.includes('if(!externalImagesEnabled)return "";'));
 assert.ok(app.includes("let externalMapEnabled=false;"));
 assert.ok(app.includes("if(!externalMapEnabled)return;"));
 assert.ok(app.includes('$("privacy-load-map").addEventListener("click",enableExternalMap)'));
 assert.ok(app.includes('$("privacy-enable-images").addEventListener("click"'));
 const start=app.indexOf("async function enableExternalMap(){");
 const end=app.indexOf("const MAP_STYLE_KEY=",start);
 assert.ok(start>=0&&end>start);
 const gated=app.slice(start,end);
 assert.ok(gated.includes("script.src="));
 assert.ok(gated.includes("css.href="));
 assert.ok(gated.includes("externalMapEnabled=true"));
 assert.ok(gated.indexOf("script.src=")<gated.indexOf("externalMapEnabled=true"));
 assert.ok(css.includes("#news-map[hidden]{display:none!important}"));
});

test("local data erasure is accessible and never posts reading history to a server",()=>{
 assert.equal($("#privacy-clear-data").length,1);
 assert.ok(app.includes('if(key.startsWith("uutisvahti-"))localStorage.removeItem(key)'));
 assert.ok(app.includes("window.confirm("));
 assert.ok(app.includes("window.location.reload()"));
 assert.ok(!app.includes("navigator.sendBeacon"));
 assert.ok(!app.includes("fetch('/api/reading"));
 assert.ok(sw.includes('url.origin!==self.location.origin||url.pathname.startsWith("/api/")'));
 assert.ok(sw.includes('"/theme-boot.js"'));
});

test("security headers and ephemeral salted abuse controls are configured",()=>{
 for(const expected of [
  "Referrer-Policy","no-referrer","X-Content-Type-Options",
  "Content-Security-Policy","Permissions-Policy","frame-ancestors 'none'",
  "script-src 'self' https://unpkg.com","object-src 'none'",
  "Cross-Origin-Opener-Policy","Strict-Transport-Security"]){
   assert.ok(server.includes(expected),expected);
 }
 assert.ok(server.includes('crypto.createHmac("sha256",RATE_LIMIT_SALT)'));
 assert.ok(server.includes("pruneRateLimitMaps(now)"));
 assert.ok(admin.includes('crypto.createHmac("sha256",attemptSalt)'));
 assert.ok(admin.includes("pruneAttempts(now)"));
 assert.ok(!server.includes('const ip=req.ip||"unknown"'));
});

test("privacy statement is up-to-date and does not claim unverified legal compliance",()=>{
 for(const word of ["rekisterinpitäjä","oikeusperuste","Render",
   "OpenAI","OpenStreetMap","tietosuojavaltuutetun","Poista omat selaintiedot",
   "IP-osoitteen","Uutisvahti","uutisvahtina@gmail.com"]){
  assert.ok(policy.toLowerCase().includes(word.toLowerCase()),word);
 }
 assert.ok(policy.includes("store:false"));
 assert.ok(policy.includes('href="mailto:uutisvahtina@gmail.com"'));
 assert.ok(!policy.includes("täydennettävä"));
 assert.ok(!policy.includes("Rekisterinpitäjän tiedot on vielä vahvistettava"));
 assert.ok(policy.includes("Cloudflare Web Analytics"));
 assert.ok(!policy.includes("kirjanmerkit"));
 assert.ok(!policy.includes("kaikkia käyttäjätietoja ei kerätä"));
});
