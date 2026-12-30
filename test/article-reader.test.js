"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {extractArticleText,allowedUrl,isPublicAddress,samePublisher,readOriginalArticle,pinnedLookup}=require("../article-reader");
const paragraphs=[
  "Uutistapahtuma sai alkunsa aamulla, kun viranomaiset ilmoittivat laajan selvityksen valmistumisesta ja tulevista toimenpiteistä.",
  "Selvityksen perusteella alueen palveluita uudistetaan useassa vaiheessa, ja muutoksista kerrotaan asukkaille erillisissä tilaisuuksissa.",
  "Päätöksen vaikutuksia arvioidaan seuraavien viikkojen aikana. Viranomaiset korostivat, että lopullisia aikatauluja ei vielä vahvistettu.",
  "Hankkeen toteutusta seurataan julkisesti, ja seuraavan tilannekatsauksen ajankohdasta ilmoitetaan virallisella verkkosivustolla."
];
test("extracts body paragraphs rather than navigation, adverts or unrelated links",()=>{
 const html='<html><body><nav><p>Valikko, valikko, valikko. '+paragraphs[0]+'</p></nav>'+
 '<main><aside><p>'+paragraphs[0]+'</p></aside><article>'+
 paragraphs.map(p=>'<p>'+p+'</p>').join("")+'</article></main>'+
 '<footer><p>'+paragraphs[1]+'</p></footer></body></html>';
 const result=extractArticleText(html);
 assert.equal(result.reason,null);
 assert.ok(result.text.length>=350);
 assert.ok(result.text.includes("Selvityksen perusteella"));
 assert.ok(!result.text.includes("Valikko"));
});
test("rejects paywall, scripted-only or very short pages as source material",()=>{
 const paywall='<article><p>Tilaa lukuoikeus voidaksesi jatkaa.</p></article>';
 assert.equal(extractArticleText(paywall).text,"");
 const noindex='<html><head><meta name="robots" content="noindex"></head><article>'+
 paragraphs.map(p=>'<p>'+p+'</p>').join("")+'</article></html>';
 assert.ok(extractArticleText(noindex).text.length>=180,"noindex by itself is not a noAI restriction");
 const noai=noindex.replace('content="noindex"','content="noai"');
 assert.equal(extractArticleText(noai).text,"");
});
test("reads articleBody metadata if the page has usable schema.org text",()=>{
 const payload=JSON.stringify({"@type":"NewsArticle",articleBody:paragraphs.join(" ")});
 const result=extractArticleText('<html><script type="application/ld+json">'+payload+
 '</script><body><div>Javascript rendered article not available</div></body></html>');
 assert.ok(result.text.includes("Hankkeen toteutusta"));
});
test("accepts HTTPS publisher URL and denies private, credentials and other schemes",()=>{
 assert.equal(allowedUrl("https://www.example.com/news/example").hostname,"www.example.com");
 assert.equal(allowedUrl("http://www.example.com/news/example").protocol,"https:");
 for(const bad of [
   "file:///etc/passwd","https://127.0.0.1/a",
   "https://localhost/a","https://10.0.0.1/a","https://user:pass@example.com/a",
   "https://example.com:8443/a","https://api.internal/a","https://[::1]/a"
 ])assert.throws(()=>allowedUrl(bad));
});
test("network resolution blocks private and reserved IP ranges",()=>{
 for(const bad of ["127.0.0.1","10.3.2.1","172.16.0.2","192.168.10.2",
 "169.254.169.254","100.64.0.1","192.0.2.1","198.51.100.1",
 "203.0.113.1","8.8.8.8".replace("8.8.8.8","198.18.0.1"),
 "::1","fc00::1","fe80::1","2001:db8::1","::ffff:127.0.0.1"
 ])assert.equal(isPublicAddress(bad),false,bad);
 for(const good of ["8.8.8.8","1.1.1.1","2606:4700:4700::1111"])
 assert.equal(isPublicAddress(good),true,good);
});
test("redirects only to same publisher www/non-www hostname",()=>{
 assert.ok(samePublisher(new URL("https://example.com/article"),new URL("https://www.example.com/article")));
 assert.equal(samePublisher(new URL("https://example.com"),new URL("https://elsewhere.example")),false);
});
test("the article retriever rejects localhost before any outgoing network operation",async()=>{
 await assert.rejects(readOriginalArticle("https://localhost/admin"));
});


test("pinned DNS returns an address array when Node HTTPS requests all:true",()=>{
 const lookup=pinnedLookup({address:"8.8.8.8",family:4});
 let called=false;
 lookup("trusted-news.example",{all:true,hints:32},(error,addresses)=>{
   called=true;
   assert.equal(error,null);
   assert.deepEqual(addresses,[{address:"8.8.8.8",family:4}]);
 });
 assert.equal(called,true);
});
test("pinned DNS also supports the ordinary single-address signature",()=>{
 const lookup=pinnedLookup({address:"1.1.1.1",family:4});
 lookup("trusted-news.example",{family:4},(error,address,family)=>{
   assert.equal(error,null);
   assert.equal(address,"1.1.1.1");
   assert.equal(family,4);
 });
 lookup("trusted-news.example",(error,address,family)=>{
   assert.equal(error,null);
   assert.equal(address,"1.1.1.1");
   assert.equal(family,4);
 });
});
test("pinned DNS handles public IPv6 and never switches to a second address",()=>{
 const lookup=pinnedLookup({address:"2606:4700:4700::1111",family:6});
 lookup("trusted-news.example",{all:true},(error,addresses)=>{
   assert.equal(error,null);
   assert.deepEqual(addresses,[{address:"2606:4700:4700::1111",family:6}]);
 });
});
test("pinned DNS rejects private or malformed addresses before making requests",()=>{
 for(const record of [
   {address:undefined,family:4},
   {address:"127.0.0.1",family:4},
   {address:"169.254.169.254",family:4},
   {address:"8.8.8.8",family:6},
   {address:"not-an-ip",family:4},
   null
 ])assert.throws(()=>pinnedLookup(record));
});
