"use strict";
const fs=require("node:fs");
const path=require("node:path");

const YEAR_MS=365*24*60*60*1000;
const UPDATE_INTERVAL=7*24*60*60*1000;
const ARCHIVE_MAX=5000;
const AI_MONTHLY_LIMIT=Math.min(12,Math.max(0,Number(process.env.YEAR_REVIEW_AI_MONTHLY_LIMIT??4)||0));

function timestamp(item){return Date.parse(item?.date||"")||0;}
function compact(item){
  return {
    url:String(item.url||"").slice(0,1600),
    title:String(item.title||"").slice(0,240),
    description:String(item.description||"").slice(0,390),
    date:String(item.date||""),
    source:String(item.source||"").slice(0,100),
    region:item.region==="fi"?"fi":"world",
    importance:Number(item.importance)||0
  };
}
function monthOf(item){return String(item.date||"").slice(0,7);}
function selectYearEvents(items,now){
  // Sample across available months rather than allowing today's stories
  // to occupy every slot of a rolling-year retrospective.
  const valid=items.filter(x=>x?.url&&x?.title&&timestamp(x)>now-YEAR_MS&&
    timestamp(x)<=now+3600000);
  valid.sort((a,b)=>(b.importance||0)-(a.importance||0)||timestamp(b)-timestamp(a));
  const monthMap=new Map(),seen=new Set();
  for(const item of valid){
    const key=String(item.title).toLocaleLowerCase("fi").replace(/[^\p{L}\p{N}]+/gu," ").trim();
    if(seen.has(key))continue;
    seen.add(key);
    const month=monthOf(item);
    if(!monthMap.has(month))monthMap.set(month,[]);
    const group=monthMap.get(month),byPublisher=group.filter(x=>x.source===item.source).length;
    if(group.length<7&&byPublisher<(String(item.source).startsWith("Wikipedia")?5:2))group.push(item);
  }
  const picked=[...monthMap.values()].flat().sort((a,b)=>timestamp(a)-timestamp(b));
  // Limit prompt size and keep some representation of each calendar month.
  return picked.length<=48?picked:picked.filter((_x,i)=>i%Math.ceil(picked.length/48)===0).slice(0,48);
}

function selectTimelineEvents(archive,now,max=48){
  // Select important events across the whole rolling year, not just recent articles.
  // Three per populated month first, followed by the highest-ranked remaining events.
  const groups=new Map(),seen=new Set();
  for(const item of archive){
    const time=timestamp(item);
    if(!item?.url||!item?.title||time<=now-YEAR_MS||time>now+3600000)continue;
    const canonical=String(item.title).toLocaleLowerCase("fi")
      .replace(/[^\p{L}\p{N}]+/gu," ").trim();
    if(seen.has(canonical))continue;
    seen.add(canonical);
    const month=monthOf(item);
    if(!groups.has(month))groups.set(month,[]);
    groups.get(month).push(item);
  }
  const score=item=>Number(item.importance)||0;
  for(const items of groups.values())items.sort((a,b)=>score(b)-score(a)||timestamp(a)-timestamp(b));
  const monthKeys=[...groups.keys()].sort();
  const selected=[],selectedKeys=new Set();
  const push=item=>{
    const key=item.date+"|"+item.title;
    if(selectedKeys.has(key)||selected.length>=max)return;
    selectedKeys.add(key);selected.push(item);
  };
  for(let round=0;round<3;round++){
    for(const month of monthKeys)if(groups.get(month)[round])push(groups.get(month)[round]);
  }
  const remaining=monthKeys.flatMap(month=>groups.get(month).slice(3))
    .sort((a,b)=>score(b)-score(a)||timestamp(a)-timestamp(b));
  for(const item of remaining)push(item);
  return selected.sort((a,b)=>timestamp(a)-timestamp(b)).map(item=>({
    date:item.date,title:item.title,source:item.source,url:item.url,importance:score(item)
  }));
}

function coverage(archive){
  if(!archive.length)return null;
  let min=Infinity,max=0;
  const months=new Set();
  for(const item of archive){
    const time=timestamp(item);
    if(time<min)min=time;
    if(time>max)max=time;
    months.add(monthOf(item));
  }
  return {start:new Date(min).toISOString(),end:new Date(max).toISOString(),months:months.size};
}
function evidenceFallback(archive,now){
  // Clear, source-backed partial overview when AI or Wikipedia retrieval is
  // unavailable. Never describe a few days' RSS as a complete 12-month recap.
  const selected=selectYearEvents(archive,now);
  const byMonth=new Map();
  for(const item of selected){
    const month=monthOf(item);
    const list=byMonth.get(month)||[];
    if(list.length<2)list.push(item);
    byMonth.set(month,list);
  }
  const picked=[...byMonth.entries()].sort((a,b)=>a[0].localeCompare(b[0]))
    .flatMap(([month,items])=>items.slice(0,1).map(item=>({
      month,title:item.title.slice(0,170),source:item.source
    }))).slice(-12);
  return picked;
}
class YearReview {
  constructor({file=process.env.YEAR_REVIEW_STATE_FILE||path.join(process.cwd(),"data","year-review.json"),clock=Date.now}={}){
    this.file=file;this.clock=clock;this.archive=[];this.summary=null;this.generatedAt=null;
    this.summaryCoverage=null;this.lastError=null;this.month="";this.monthCalls=0;this.active=null;
    this.externalSources=[];this.externalFetchedAt=null;this.externalErrors=[];
    this.load();this.prune();
  }
  load(){
    try{
      const data=JSON.parse(fs.readFileSync(this.file,"utf8"));
      if(Array.isArray(data.archive))this.archive=data.archive.slice(-ARCHIVE_MAX);
      if(typeof data.summary==="string")this.summary=data.summary;
      if(typeof data.generatedAt==="string")this.generatedAt=data.generatedAt;
      if(data.summaryCoverage&&typeof data.summaryCoverage==="object")this.summaryCoverage=data.summaryCoverage;
      if(typeof data.lastError==="string")this.lastError=data.lastError;
      if(typeof data.month==="string")this.month=data.month;
      if(Number.isFinite(data.monthCalls))this.monthCalls=data.monthCalls;
      if(Array.isArray(data.externalSources))this.externalSources=data.externalSources;
      if(typeof data.externalFetchedAt==="string")this.externalFetchedAt=data.externalFetchedAt;
      if(Array.isArray(data.externalErrors))this.externalErrors=data.externalErrors;
    }catch(error){if(error.code!=="ENOENT")console.warn("12 kuukauden arkiston luku epäonnistui:",error.message);}
  }
  save(){
    try{
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      const tmp=this.file+".tmp-"+process.pid;
      fs.writeFileSync(tmp,JSON.stringify({
        archive:this.archive,summary:this.summary,generatedAt:this.generatedAt,
        summaryCoverage:this.summaryCoverage,lastError:this.lastError,
        month:this.month,monthCalls:this.monthCalls,
        externalSources:this.externalSources,externalFetchedAt:this.externalFetchedAt,
        externalErrors:this.externalErrors
      }),{mode:0o600});
      fs.renameSync(tmp,this.file);
    }catch(error){console.warn("12 kuukauden arkiston tallennus epäonnistui:",error.message);}
  }
  prune(){
    const now=this.clock();
    this.archive=this.archive.filter(x=>timestamp(x)>now-YEAR_MS&&timestamp(x)<=now+3600000)
      .sort((a,b)=>timestamp(a)-timestamp(b)).slice(-ARCHIVE_MAX);
  }
  ingest(items){
    const archiveKey=item=>item.url+"|"+item.date+"|"+(String(item.source).startsWith("Wikipedia")?item.title:"");
    const prior=new Map(this.archive.map(item=>[archiveKey(item),item]));
    let changed=false;
    for(const item of items||[]){
      if(!item?.url||!item?.title||timestamp(item)<=this.clock()-YEAR_MS||
         timestamp(item)>this.clock()+3600000)continue;
      const next=compact(item);
      const key=archiveKey(next),old=prior.get(key);
      if(!old||JSON.stringify(next)!==JSON.stringify(old)){prior.set(key,next);changed=true;}
    }
    if(!changed)return false;
    this.archive=[...prior.values()];
    this.prune();
    this.save();
    return true;
  }
  setExternalResult({urls=[],errors=[]}={}){
    this.externalFetchedAt=new Date(this.clock()).toISOString();
    if(urls.length)this.externalSources=urls.filter(url=>/^https:\/\/en\.wikipedia\.org\/wiki\/20\d\d$/.test(url));
    this.externalErrors=errors.slice(0,3);
    this.save();
  }
  get(){
    const range=coverage(this.archive),now=this.clock();
    const summaryValid=Boolean(this.summary&&this.generatedAt&&
      Date.parse(this.generatedAt)>now-35*24*3600000);
    const fallback=summaryValid?[]:evidenceFallback(this.archive,now);
    const result={
      status:summaryValid?"ready":fallback.length?"partial":
        !this.archive.length?(this.externalErrors.length?"source_error":"collecting"):
        !process.env.OPENAI_API_KEY?.trim()?"no_api_key":this.active?"generating":
        this.lastError?"error":"pending",
      summary:summaryValid?this.summary:null,
      keyEvents:summaryValid?[]:fallback,
      timelineEvents:selectTimelineEvents(this.archive,now),
      aiGenerated:summaryValid,
      generatedAt:summaryValid?this.generatedAt:null,
      coverageStart:range?.start||null,
      coverageEnd:range?.end||null,
      monthsCovered:range?.months||0,
      articleCount:this.archive.length,
      externalSources:this.externalSources.slice(),
      externalFetchedAt:this.externalFetchedAt,
      sourceErrors:this.externalErrors.slice(),
      partial:!range||range.start>new Date(now-YEAR_MS+35*24*3600000).toISOString(),
      message:this.lastError||(this.externalErrors.length?this.externalErrors.join("; "):null)
    };
    return result;
  }
  async update(items,summarize){
    this.ingest(items);
    if(this.active)return this.active;
    if(!process.env.OPENAI_API_KEY?.trim()||!AI_MONTHLY_LIMIT)return this.get();
    const now=this.clock(),month=new Date(now).toISOString().slice(0,7);
    if(this.month!==month){this.month=month;this.monthCalls=0;}
    if(this.summary&&this.generatedAt&&Date.parse(this.generatedAt)>now-UPDATE_INTERVAL)return this.get();
    const selected=selectYearEvents(this.archive,now);
    // Do not generate a misleading "12 months" recap from only recent RSS.
    // Historical sources must represent at least six separate months.
    if((coverage(this.archive)?.months||0)<6||selected.length<6)return this.get();
    if(this.monthCalls>=AI_MONTHLY_LIMIT){
      this.lastError="12 kuukauden katsauksen AI-päivitysraja on täyttynyt.";
      return this.get();
    }
    this.monthCalls++;this.lastError=null;this.save();
    const snapshot=coverage(this.archive);
    const job=async()=>{
      try{
        const answer=await summarize({
          url:"year-review:"+new Date(now).toISOString().slice(0,10),
          title:"Uutisvahdin 12 kuukauden tapahtumat",
          description:JSON.stringify({
            aineiston_alku:snapshot?.start,
            aineiston_loppu:snapshot?.end,
            kattavat_kuukaudet:snapshot?.months,
            kokonaisuutisia:this.archive.length,
            tapahtumat:selected.map(x=>({
              pvm:x.date,otsikko:x.title.slice(0,225),kuvaus:x.description.slice(0,170),
              lahde:x.source,alue:x.region
            }))
          }),
          yearlyReview:true,
          source:"Wikipedia-vuosiluettelot (CC BY-SA 4.0) ja Uutisvahdin RSS-arkisto"
        });
        if(answer?.ai&&typeof answer.summary==="string"&&answer.summary.trim().length>=70){
          this.summary=answer.summary.slice(0,3500);
          this.generatedAt=new Date(this.clock()).toISOString();
          this.summaryCoverage=snapshot;
          this.lastError=null;
        }else this.lastError=String(answer?.reason||"AI-katsausta ei saatu muodostettua.").slice(0,200);
      }catch(error){
        this.lastError="12 kuukauden AI-yhteys epäonnistui.";
        console.warn("12 kuukauden katsauksen AI-kutsu epäonnistui:",error.message);
      }
      this.save();
      return this.get();
    };
    this.active=job().finally(()=>{this.active=null;});
    return this.active;
  }
}
module.exports={YearReview,selectYearEvents,selectTimelineEvents,coverage,YEAR_MS};
