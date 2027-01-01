// User-supplied feeds: validate destinations on every redirect and DNS lookup.
const https = require("node:https");
const dns = require("node:dns");
const net = require("node:net");
const Parser = require("rss-parser");
const {rssImage,IMAGE_FIELDS}=require("./news-images");
const parser = new Parser({customFields:IMAGE_FIELDS});
function publicAddress(address) {
  const version = net.isIP(address);
  if (!version) return false;
  if (version === 6) {
    const low = address.toLowerCase();
    return !(low === "::1" || low === "::" || low.startsWith("fc") ||
      low.startsWith("fd") || /^fe[89ab]/.test(low) || low.startsWith("ff") ||
      low.startsWith("2001:db8:") || low.startsWith("::ffff:"));
  }
  const n = address.split(".").map(Number);
  return !(n[0] === 0 || n[0] === 10 || n[0] === 127 || n[0] >= 224 ||
    (n[0] === 169 && n[1] === 254) ||
    (n[0] === 172 && n[1] >= 16 && n[1] <= 31) ||
    (n[0] === 192 && n[1] === 168) ||
    (n[0] === 100 && n[1] >= 64 && n[1] <= 127) ||
    (n[0] === 192 && n[1] === 0) ||
    (n[0] === 198 && (n[1] === 18 || n[1] === 19)) ||
    (n[0] === 192 && n[1] === 0 && n[2] === 2) ||
    (n[0] === 198 && n[1] === 51 && n[2] === 100) ||
    (n[0] === 203 && n[1] === 0 && n[2] === 113));
}
function validateUrl(value) {
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password ||
      u.port && u.port !== "443" || !u.hostname || u.hostname.endsWith(".local") ||
      u.hostname === "localhost" || net.isIP(u.hostname) ||
      u.toString().length > 1200) throw Error("Vain julkiset HTTPS-RSS-osoitteet ovat sallittuja.");
  return u;
}
function fetchText(url, remaining = 2) {
  const u = validateUrl(url);
  return new Promise((resolve, reject) => {
    const req = https.get(u, {
      timeout: 9000,
      headers: {"User-Agent":"Uutisvahti/1.3 (RSS reader)","Accept":"application/rss+xml, application/atom+xml, application/xml, text/xml"},
      lookup: (hostname, options, cb) => {
        if(typeof options==="function"){cb=options;options={};}
        dns.lookup(hostname,{all:true},(error,addresses)=>{
          if(error)return cb(error);
          if(!Array.isArray(addresses)||!addresses.length||
             addresses.some(record=>!publicAddress(record.address)))
            return cb(Error("Yksityinen verkko estetty"));
          const family=Number(options?.family)||0;
          const record=addresses.find(x=>!family||x.family===family);
          if(!record)return cb(Error("DNS-osoiteperhettä ei löytynyt"));
          // Node 20+ HTTPS autoSelectFamily uses lookup({all:true}).
          if(options?.all)cb(null,[{address:record.address,family:record.family}]);
          else cb(null,record.address,record.family);
        });
      }
    }, res => {
      if ([301,302,303,307,308].includes(res.statusCode)) {
        res.resume();
        if (!remaining || !res.headers.location) return reject(Error("Liian monta uudelleenohjausta"));
        let next;
        try {next = new URL(res.headers.location,u).href; validateUrl(next);} catch(e){return reject(e);}
        return fetchText(next,remaining-1).then(resolve,reject);
      }
      if (res.statusCode !== 200) {res.resume();return reject(Error("RSS-palvelin vastasi: "+res.statusCode));}
      let data="",size=0;
      res.setEncoding("utf8");
      res.on("data",chunk => {size += Buffer.byteLength(chunk); if(size>1024*1024){req.destroy(Error("Syöte on liian suuri"));return;} data+=chunk;});
      res.on("end",()=>resolve(data));
      res.on("error",reject);
    });
    req.on("timeout",()=>req.destroy(Error("RSS-palvelin ei vastannut ajoissa")));
    req.on("error",reject);
  });
}
async function readCustomFeed(feed) {
  const raw = await fetchText(feed.url);
  const parsed = await parser.parseString(raw);
  const clean = s => String(s||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim().slice(0,800);
  return (parsed.items||[]).slice(0,60).map(x=>({
    title:clean(x.title),description:clean(x.contentSnippet||x.content||x.summary||""),
    // Yle image rights do not permit use on third-party websites.
    image:/^yle(?:\s|$)/i.test(feed.source)||/\byle\.fi\b/i.test(feed.url)?null:rssImage(x),
    url:x.link,date:x.isoDate||x.pubDate,source:feed.source,sourceUrl:feed.url,region:feed.region,
    language:feed.language||"fi",
    category:feed.category&&feed.category!=="auto"?feed.category:undefined,
    sourceLocation:feed.location
  })).filter(x=>x.title && /^https?:\/\//i.test(x.url||"") && x.date &&
    !Number.isNaN(new Date(x.date).getTime()) &&
    Date.now()-new Date(x.date).getTime()<=7*86400000 &&
    new Date(x.date).getTime()<=Date.now()+3600000);
}
module.exports = {readCustomFeed,validateUrl};
