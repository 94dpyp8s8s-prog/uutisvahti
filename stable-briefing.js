"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

const DAY_MS=24*60*60*1000;
const MAX_EVENTS=5;
const REPLACEMENT_MARGIN=3.0;
const MIN_EVENT_SCORE=6;
const AUTO_DAILY_LIMIT=Math.min(10,Math.max(0,Number(process.env.BRIEFING_AI_DAILY_LIMIT ?? 3)||0));
const AUTO_MONTHLY_LIMIT=Math.min(200,Math.max(0,Number(process.env.BRIEFING_AI_MONTHLY_LIMIT ?? 60)||0));
const AI_RETRY_MS=6*60*60*1000;
const STOP_WORDS=new Set(("the a an and or to in on at for from with about after as of is are was were will says say said " +
  "että sekä myös joka ovat mukaan uusi uudet uutiset uutinen suomen suomi suomessa nyt tänään eilen " +
  "its their his her this that what how when into over under more less amid again continues live latest update " +
  "presidentti hallitus ministeri government president police poliisi kertoo sanoo mukaan " +
  "in the of to ja tai kun mutta se ne he hän tämä nämä niitä niiden aiheesta").split(/\s+/));

function words(value){
  return String(value||"").toLocaleLowerCase("fi")
    .normalize("NFKC").replace(/[\u0300-\u036f]/g,"")
    .match(/[\p{L}\p{N}]{4,}/gu)?.filter(w=>!STOP_WORDS.has(w))||[];
}
function uniqueWords(text){return new Set(words(text));}
function titleTerms(item){return uniqueWords(item.title);}
function locationKey(item){
  return (item.places||[]).slice(0,3).map(p=>p.country+":"+p.name).sort().join("|");
}
function overlap(a,b){
  const A=titleTerms(a),B=titleTerms(b);
  if(!A.size||!B.size)return 0;
  let common=0;
  for(const w of A)if(B.has(w))common++;
  return common/Math.min(A.size,B.size);
}
function sameEvent(a,b){
  if(!a||!b)return false;
  if(a.url===b.url)return true;
  const o=overlap(a,b);
  if(o>=.74 && titleTerms(a).size>=3 && titleTerms(b).size>=3)return true;
  if(o<.48)return false;
  const locA=locationKey(a),locB=locationKey(b);
  if(!locA||!locB)return false;
  const commonPlace=(a.places||[]).some(p=>(b.places||[]).some(q=>p.name===q.name&&p.country===q.country));
  return commonPlace && o>=.58 && titleTerms(a).size>=4 && titleTerms(b).size>=4;
}
function itemDate(item){return Date.parse(item.date)||0;}
function isFresh(item,now){
  const date=itemDate(item);
  return Boolean(item.url&&item.title&&date>now-DAY_MS&&date<=now+3600000);
}
function eventGroups(items,now){
  const ordered=items.filter(x=>isFresh(x,now)).sort((a,b)=>(b.importance||0)-(a.importance||0)||itemDate(b)-itemDate(a));
  const groups=[];
  for(const item of ordered){
    let group=groups.find(g=>g.items.some(p=>sameEvent(item,p)));
    if(!group){group={items:[]};groups.push(group);}
    if(group.items.length<30)group.items.push(item);
  }
  const candidates=groups.map(g=>{
    const sorted=g.items.sort((a,b)=>itemDate(b)-itemDate(a));
    const sources=new Set(sorted.map(x=>x.source).filter(Boolean));
    const best=[...sorted].sort((a,b)=>(b.importance||0)-(a.importance||0)||itemDate(b)-itemDate(a))[0];
    const impact=Math.max(...sorted.map(x=>x.importance||0));
    // Distinct newsrooms are confirmation signals, not proof of factual accuracy.
    const score=impact+Math.min(sources.size-1,4)*1.25;
    return {key:hashKey(best),items:sorted,score,sources:[...sources],best,
      latest:sorted[0],impact};
  }).sort((a,b)=>b.score-a.score);
  // A hard threshold could empty the homepage despite plenty of recent RSS
  // articles (e.g. quiet news days). Prefer high-impact groups, but if none
  // qualifies, select a few of the strongest available recent reports.
  const relevant=candidates.filter(g=>g.score>=MIN_EVENT_SCORE);
  return relevant.length?relevant:candidates.slice(0,3);
}
function hashKey(item){return crypto.createHash("sha256").update(String(item.url||item.title)).digest("hex").slice(0,16);}
function representative(group,prior){
  // On an existing event, prefer the latest reporting; if the title/URL rotates,
  // keep the event id and original pinnedAt timestamp unchanged.
  const current=group.latest;
  if(prior && itemDate(prior)>itemDate(current))return prior;
  return current;
}
function publicEntry(entry){
  return {
    id:entry.id,pinnedAt:entry.pinnedAt,expiresAt:entry.expiresAt,
    score:entry.score,sourceCount:entry.sourceCount,
    article:entry.article,
    sources:entry.sources,
    aiSummary:entry.aiSummary||null,
    aiGeneratedAt:entry.aiGeneratedAt||null
  };
}
class StableBriefing {
  constructor({file=process.env.BRIEFING_STATE_FILE||path.join(process.cwd(),"data","briefing.json"),clock=Date.now}={}){
    this.file=file;this.clock=clock;this.slots=[];this.updatedAt=null;
    this.aiUsage={day:"",dayCount:0,month:"",monthCount:0};this.enriching=null;
    this.load();
  }
  load(){
    try{
      const data=JSON.parse(fs.readFileSync(this.file,"utf8"));
      if(data.aiUsage&&typeof data.aiUsage==="object")this.aiUsage=data.aiUsage;
      if(Array.isArray(data.slots)){
        this.slots=data.slots.filter(x=>x&&Number.isFinite(x.pinnedAt)&&Number.isFinite(x.expiresAt)
          &&x.article&&typeof x.article.url==="string"&&x.article.url.startsWith("http"))
          .slice(0,MAX_EVENTS);
      }
    }catch(error){if(error.code!=="ENOENT")console.warn("Tilannekuvan lukeminen epäonnistui:",error.message);}
  }
  save(){
    try{
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      const tmp=this.file+".tmp-"+process.pid;
      fs.writeFileSync(tmp,JSON.stringify({version:2,slots:this.slots,aiUsage:this.aiUsage}),{encoding:"utf8",mode:0o600});
      fs.renameSync(tmp,this.file);
    }catch(error){console.warn("Tilannekuvan tallennus epäonnistui:",error.message);}
  }
  update(items){
    const now=this.clock(),groups=eventGroups(items,now);
    const previous=this.slots;
    const valid=previous.filter(s=>now<s.expiresAt&&s.pinnedAt<=now);
    const next=[];
    const used=new Set();
    for(const slot of valid){
      const index=groups.findIndex((g,i)=>!used.has(i)&&g.items.some(x=>sameEvent(x,slot.article)));
      if(index<0){
        // Keep the last known event visible until its 24-hour expiry if an RSS
        // feed drops it. News feeds rotate much faster than the briefing does.
        next.push(slot);
        continue;
      }
      const group=groups[index];used.add(index);
      next.push({...slot,
        article:representative(group,slot.article),
        score:Math.max(slot.score,group.score),
        sourceCount:Math.max(slot.sourceCount||1,group.sources.length),
        sources:[...new Set([...(slot.sources||[]),...group.sources])].slice(0,12)
      });
    }
    function slotFor(group){
      const article=representative(group);
      return {id:hashKey(article),article,score:group.score,sourceCount:group.sources.length,
        sources:group.sources.slice(0,12),pinnedAt:now,expiresAt:now+DAY_MS};
    }
    // Fill empty slots first: new stories alone must not evict an existing item.
    for(let i=0;i<groups.length&&next.length<MAX_EVENTS;i++){
      if(used.has(i))continue;
      if(next.some(s=>sameEvent(s.article,groups[i].best)))continue;
      next.push(slotFor(groups[i]));used.add(i);
    }
    // Replace only for a clear significance improvement; tie scores are stable.
    const free=groups.map((g,i)=>({g,i})).filter(({i})=>!used.has(i));
    free.sort((a,b)=>b.g.score-a.g.score);
    for(const {g,i} of free){
      if(!next.length||next.length<MAX_EVENTS)break;
      if(next.some(s=>sameEvent(s.article,g.best)))continue;
      let weakest=-1;
      for(let j=0;j<next.length;j++){
        if(weakest<0||next[j].score<next[weakest].score)weakest=j;
      }
      if(g.score < next[weakest].score+REPLACEMENT_MARGIN)continue;
      next[weakest]=slotFor(g);used.add(i);
    }
    // Keep major stories near the top without allowing superficial reranking
    // to change what's displayed. Ties honor the original pinned time.
    next.sort((a,b)=>b.score-a.score||a.pinnedAt-b.pinnedAt);
    this.slots=next.slice(0,MAX_EVENTS);
    this.updatedAt=new Date(now).toISOString();
    if(JSON.stringify(previous)!==JSON.stringify(this.slots))this.save();
    return this.get();
  }
  // Only pinned events are processed. All readers share the cached summary.
  // Usage counters persist in the local state file. No AI call per page view.
  async enrich(items,summarize){
    if(this.enriching)return this.enriching;
    if(!process.env.OPENAI_API_KEY?.trim()||!AUTO_DAILY_LIMIT||!AUTO_MONTHLY_LIMIT)
      return this.get();
    const run=async()=>{
      const now=this.clock(),day=new Date(now).toISOString().slice(0,10),
        month=day.slice(0,7);
      if(this.aiUsage.day!==day){this.aiUsage.day=day;this.aiUsage.dayCount=0;}
      if(this.aiUsage.month!==month){this.aiUsage.month=month;this.aiUsage.monthCount=0;}
      const groups=eventGroups(items,now);
      const eligible=this.slots.filter(s=>now<s.expiresAt&&!s.aiSummary&&
        (!s.aiAttemptedAt||now-s.aiAttemptedAt>=AI_RETRY_MS));
      let calls=0;
      for(const slot of eligible){
        if(calls>=2||this.aiUsage.dayCount>=AUTO_DAILY_LIMIT||
           this.aiUsage.monthCount>=AUTO_MONTHLY_LIMIT)break;
        const group=groups.find(g=>g.items.some(x=>sameEvent(x,slot.article)));
        if(!group)continue;
        const distinct=[...new Map(group.items.map(x=>[x.source,x])).values()].slice(0,3);
        const description=distinct.map((x,i)=>
          (i+1)+". "+String(x.source||"Uutislähde").slice(0,70)+": "+
          String(x.title||"").slice(0,180)+" — "+
          String(x.description||"").slice(0,400)).join("\n");
        slot.aiAttemptedAt=now;
        this.aiUsage.dayCount++;this.aiUsage.monthCount++;calls++;
        this.save(); // claim quota before making a paid request
        let result;
        try{
          result=await summarize({
            url:"briefing:"+slot.id,title:slot.article.title,
            description,source:"Uutisvahdin RSS-lähteet",summary:slot.article.summary,
            briefing:true
          });
        }catch(error){
          console.warn("Tilannekuvan AI-palvelu ei vastannut:",error.message);
          continue;
        }
        if(result?.ai&&typeof result.summary==="string"){
          const current=this.slots.find(x=>x.id===slot.id);
          if(current&&this.clock()<current.expiresAt){
            current.aiSummary=result.summary.slice(0,850);
            current.aiGeneratedAt=new Date(this.clock()).toISOString();
            this.save();
          }
        }
      }
      return this.get();
    };
    this.enriching=run().finally(()=>{this.enriching=null;});
    return this.enriching;
  }
  get(){
    const now=this.clock();
    return {updatedAt:this.updatedAt,ttlHours:24,maxItems:MAX_EVENTS,
      entries:this.slots.filter(s=>now<s.expiresAt).map(publicEntry)};
  }
}
module.exports={StableBriefing,sameEvent,eventGroups,DAY_MS,REPLACEMENT_MARGIN};
