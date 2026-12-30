"use strict";
// Server-side, bounded HTML article text retrieval. Only called for already
// indexed RSS article URLs, never arbitrary user-supplied URLs.
const https=require("node:https");
const dns=require("node:dns").promises;
const net=require("node:net");
const zlib=require("node:zlib");
const cheerio=require("cheerio");

const MAX_HTML_BYTES=1_800_000;
const MAX_ARTICLE_CHARS=12_000;
const MIN_ARTICLE_CHARS=180;
const REQUEST_TIMEOUT_MS=9000;
const MAX_REDIRECTS=2;
function isPublicAddress(ip){
  const family=net.isIP(ip);
  if(family===4){
    const p=ip.split(".").map(Number),[a,b,c]=p;
    if([0,10,127].includes(a)||a>=224||a===169&&b===254||
       a===172&&b>=16&&b<=31||a===192&&b===168||
       a===100&&b>=64&&b<=127||a===192&&b===0&&c===0||
       a===192&&b===0&&c===2||a===198&&(b===18||b===19)||
       a===198&&b===51&&c===100||a===203&&b===0&&c===113||
       a===192&&b===88&&c===99||a===192&&b===0&&c===0)return false;
    return true;
  }
  if(family===6){
    const lower=ip.toLowerCase();
    // Reject IPv4-mapped, local, multicast, documentation and transitional
    // ranges; allow only globally scoped IPv6 unicast.
    if(lower.includes(".")||lower.startsWith("::")||lower.startsWith("fc")||
       lower.startsWith("fd")||lower.startsWith("fe")||lower.startsWith("ff"))return false;
    const first=parseInt(lower.split(":")[0],16);
    if(!(first>=0x2000&&first<=0x3fff))return false;
    if(lower.startsWith("2001:db8:")||lower.startsWith("2001:0:")||
       lower.startsWith("2001:10:")||lower.startsWith("2002:"))return false;
    return true;
  }
  return false;
}
function allowedUrl(value){
  let url;
  try{url=new URL(value);}catch{throw Error("Virheellinen uutisosoite.");}
  // Upgrade legacy RSS http links to HTTPS; never fetch over HTTP.
  if(url.protocol==="http:"&&(!url.port||url.port==="80")){url.protocol="https:";url.port="";}
  if(url.protocol!=="https:"||url.username||url.password||url.port||
     !url.hostname||url.hostname.length>253||!url.hostname.includes(".")||
     net.isIP(url.hostname)||url.hostname==="localhost"||
     /(^|\.)(local|internal|localhost|test|invalid)$/.test(url.hostname)||
     /[^a-z0-9.-]/i.test(url.hostname))throw Error("Artikkelin osoite ei ole sallittu.");
  return url;
}
function samePublisher(a,b){
  // Follow only www/non-www redirects for the same publisher host.
  const norm=x=>x.hostname.toLowerCase().replace(/^(?:www|m|amp|mobile)\./,"");
  return norm(a)===norm(b);
}
async function resolvePublicHost(host){
  const records=await dns.lookup(host,{all:true,verbatim:true});
  if(!records.length||records.some(r=>!isPublicAddress(r.address)))
    throw Error("Artikkelin osoite ei osoita julkiseen palvelimeen.");
  return records.find(r=>r.family===4)||records[0]; // Prefer IPv4 where IPv6 egress is unavailable.
}
// Node 20+ HTTPS may request DNS records using {all:true} (autoSelectFamily).
// That callback MUST return an array of {address,family} records. Returning a
// single string makes Node throw ERR_INVALID_IP_ADDRESS (address: undefined).
// This helper keeps the validated public address pinned through connection.
function pinnedLookup(record){
  if(!record || !net.isIP(record.address) || !isPublicAddress(record.address) ||
     net.isIP(record.address)!==record.family)
    throw Error("Artikkelin DNS-vastaus oli virheellinen.");
  return function(_hostname,options,callback){
    if(typeof options==="function"){callback=options;options={};}
    if(options?.all)callback(null,[{address:record.address,family:record.family}]);
    else callback(null,record.address,record.family);
  };
}
function fetchPage(url,hostRecord){
  return new Promise((resolve,reject)=>{
    const req=https.request(url,{
      method:"GET",
      lookup:pinnedLookup(hostRecord),
      headers:{
        "User-Agent":"UutisvahtiNewsReader/1.1 (+https://uutisvahti.onrender.com; article summary)",
        "Accept":"text/html,application/xhtml+xml;q=0.9",
        "Accept-Encoding":"identity"
      },
      timeout:REQUEST_TIMEOUT_MS,
      maxHeaderSize:16000,
      agent:false
    },res=>{
      const status=res.statusCode||0;
      if([301,302,303,307,308].includes(status)){
        const location=res.headers.location;
        res.resume();
        resolve({redirect:location||null});return;
      }
      if(status===401||status===403||status===402||status===451){res.resume();reject(Error("Julkaisija ei salli artikkelin lukemista."));return;}
      if(status!==200){res.resume();reject(Error("Artikkelin haku epäonnistui ("+status+")."));return;}
      const type=String(res.headers["content-type"]||"").toLowerCase();
      if(!type.includes("text/html")&&!type.includes("application/xhtml+xml")){
        res.resume();reject(Error("Lähde ei palauttanut HTML-artikkelia."));return;
      }
      const reported=Number(res.headers["content-length"]||0);
      if(reported>MAX_HTML_BYTES){res.destroy();reject(Error("Artikkeli on liian suuri."));return;}
      const chunks=[];let total=0;
      res.on("data",chunk=>{
        total+=chunk.length;
        if(total>MAX_HTML_BYTES){res.destroy(Error("Artikkelin koko ylitti rajan."));return;}
        chunks.push(chunk);
      });
      res.on("end",()=>{
        try{
          let body=Buffer.concat(chunks);
          const coding=String(res.headers["content-encoding"]||"identity").toLowerCase();
          if(coding==="gzip")body=zlib.gunzipSync(body,{maxOutputLength:MAX_HTML_BYTES*2});
          else if(coding==="br")body=zlib.brotliDecompressSync(body,{maxOutputLength:MAX_HTML_BYTES*2});
          else if(coding==="deflate")body=zlib.inflateSync(body,{maxOutputLength:MAX_HTML_BYTES*2});
          else if(coding!=="identity")throw Error("Artikkelin pakkausmuotoa ei tueta.");
          resolve({html:body.toString("utf8").slice(0,MAX_HTML_BYTES*2)});
        }catch(error){reject(error);}
      });
      res.on("error",reject);
    });
    req.on("timeout",()=>req.destroy(Error("Artikkelin haku aikakatkaistiin.")));
    req.on("error",reject);
    req.end();
  });
}
function normalizeText(text){return String(text||"").replace(/\s+/g," ").trim();}
function extractArticleText(html){
  const $=cheerio.load(html,{decodeEntities:true});
  const noAI=$('meta[name="robots"],meta[name="googlebot"]').toArray()
    .some(node=>/(?:^|[,\s])noai(?:[,\s]|$)/i.test($(node).attr("content")||""));
  // noindex is an indexing directive, not by itself a prohibition on reading.
  if(noAI)return {text:"",reason:"Julkaisija kieltää tekoälykäytön."};
  $("script,style,noscript,svg,iframe,nav,footer,header,aside,form,button,.advertisement,.ads,.related,.recommendations,.subscription,.paywall,[aria-hidden='true']").remove();
  const selectors=[
    "article [itemprop='articleBody']",
    "[itemprop='articleBody']",
    ".article-body",".article__body",".story-body",".story__body",
    "[data-testid='article-body']","[data-testid='article-content']",
    ".article__content",".article-content",".story-content",".article-text",
    "#article-body","article","main"
  ];
  let best="";
  for(const selector of selectors){
    for(const element of $(selector).toArray().slice(0,4)){
      const root=$(element);
      const paragraphs=root.find("p").toArray().map(p=>normalizeText($(p).text()))
        .filter(p=>p.length>=35&&p.length<=4000);
      const content=paragraphs.filter((p,i)=>paragraphs.indexOf(p)===i).join("\n");
      if(content.length>best.length)best=content;
    }
    if(best.length>=MIN_ARTICLE_CHARS)break;
  }
  // Support schema.org Article JSON-LD only when visible article text is not
  // otherwise available. Do not fetch additional embedded content endpoints.
  if(best.length<MIN_ARTICLE_CHARS){
    const $raw=cheerio.load(html);
    $raw("script[type='application/ld+json']").each((_i,node)=>{
      try{
        const data=JSON.parse($raw(node).html()||"null");
        const stack=Array.isArray(data)?data:[data];
        for(const entry of stack){
          for(const obj of [entry,...(Array.isArray(entry?.["@graph"])?entry["@graph"]:[])]){
            if(!obj||typeof obj!=="object")continue;
            if(typeof obj.articleBody==="string"&&obj.articleBody.length>best.length)
              best=normalizeText(obj.articleBody);
          }
        }
      }catch{}
    });
  }
  const clean=best.slice(0,MAX_ARTICLE_CHARS);
  return clean.length>=MIN_ARTICLE_CHARS?{text:clean,reason:null}:
    {text:"",reason:"Koko artikkeliteksti ei ollut saatavilla (esimerkiksi maksumuuri tai JavaScript-sisältö)."};
}
async function readOriginalArticle(value){
  let current=allowedUrl(value);
  for(let i=0;i<=MAX_REDIRECTS;i++){
    const record=await resolvePublicHost(current.hostname);
    const result=await fetchPage(current,record);
    if(result.redirect!==undefined){
      if(!result.redirect||i===MAX_REDIRECTS)throw Error("Artikkelin uudelleenohjausta ei voitu seurata.");
      const next=allowedUrl(new URL(result.redirect,current).toString());
      if(!samePublisher(current,next))throw Error("Artikkeli ohjasi toiselle julkaisijalle.");
      current=next;continue;
    }
    const extracted=extractArticleText(result.html);
    if(!extracted.text)throw Error(extracted.reason);
    return {text:extracted.text,url:current.toString()};
  }
  throw Error("Artikkelin haku epäonnistui.");
}
module.exports={readOriginalArticle,extractArticleText,allowedUrl,isPublicAddress,samePublisher,pinnedLookup};
