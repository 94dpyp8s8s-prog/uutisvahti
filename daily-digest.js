"use strict";
const fs=require("node:fs");
const path=require("node:path");

const WINDOW=7*24*3600*1000;
const PERIOD="7d";
const UPDATE_INTERVAL=8*3600*1000;
const MAX_DAILY=Math.min(6,Math.max(0,Number(process.env.DIGEST_AI_DAILY_LIMIT??3)||0));
const MAX_MONTHLY=Math.min(180,Math.max(0,Number(process.env.DIGEST_AI_MONTHLY_LIMIT??90)||0));
function timeOf(item){return Date.parse(item.date)||0;}
function recentItems(items,now){
  const valid=items.filter(x=>x&&x.url&&x.title&&timeOf(x)>now-WINDOW&&timeOf(x)<=now+3600000);
  valid.sort((a,b)=>(b.importance||0)-(a.importance||0)||timeOf(b)-timeOf(a));
  const sources=new Map(),seen=new Set(),distinct=[];
  for(const item of valid){
    const publisher=String(item.source||"Tuntematon");
    if((sources.get(publisher)||0)>=4)continue;
    const key=String(item.title).toLocaleLowerCase("fi").replace(/[^\p{L}\p{N}]+/gu," ").trim();
    if(seen.has(key))continue;
    seen.add(key);sources.set(publisher,(sources.get(publisher)||0)+1);
    distinct.push(item);
  }
  const domestic=distinct.filter(x=>x.region==="fi").slice(0,7);
  const global=distinct.filter(x=>x.region==="world").slice(0,14);
  const selected=[...global,...domestic];
  if(selected.length<12){
    for(const item of distinct){
      if(selected.length>=20)break;
      if(!selected.includes(item))selected.push(item);
    }
  }
  return selected.slice(0,21);
}
function inputFromNews(items){
  return items.map((item,i)=>({
    numero:i+1,
    maa:item.region==="fi"?"Suomi":"Maailma",
    otsikko:String(item.title).slice(0,200),
    kuvaus:String(item.description||"").slice(0,350),
    lahde:String(item.source||"").slice(0,80),
    julkaistu:item.date
  }));
}
class DailyDigest{
  constructor({file=process.env.DIGEST_STATE_FILE||path.join(process.cwd(),"data","digest.json"),clock=Date.now}={}){
    this.file=file;this.clock=clock;this.state={summary:null,generatedAt:null,from:null,to:null,articles:0,sources:[],lastError:null};
    this.usage={day:"",dayCount:0,month:"",monthCount:0};this.active=null;
    this.load();
  }
  load(){
    try{
      const data=JSON.parse(fs.readFileSync(this.file,"utf8"));
      if(data.state&&typeof data.state==="object")this.state=data.state;
      if(data.usage&&typeof data.usage==="object")this.usage=data.usage;
    }catch(e){if(e.code!=="ENOENT")console.warn("7 päivän katsauksen tila ei latautunut:",e.message);}
  }
  save(){
    try{
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      const tmp=this.file+".tmp-"+process.pid;
      fs.writeFileSync(tmp,JSON.stringify({state:this.state,usage:this.usage}),{mode:0o600});
      fs.renameSync(tmp,this.file);
    }catch(e){console.warn("7 päivän katsauksen tallennus epäonnistui:",e.message);}
  }
  get(){
    const now=this.clock(),valid=this.state.summary&&
      this.state.period===PERIOD&&Date.parse(this.state.generatedAt)>now-UPDATE_INTERVAL&&
      Date.parse(this.state.generatedAt)<=now+3600000;
    return {
      status:valid?"ready":!process.env.OPENAI_API_KEY?.trim()?"no_api_key":
        this.active?"generating":this.state.lastError?"error":"pending",
      summary:valid?this.state.summary:null,
      generatedAt:valid?this.state.generatedAt:null,
      coverageStart:valid?this.state.from:null,
      coverageEnd:valid?this.state.to:null,
      articleCount:valid?this.state.articles:0,
      sourceCount:valid?this.state.sources.length:0,
      message:valid?null:this.state.lastError||null,
      period:PERIOD,
      highlights:Array.isArray(this.state.highlights)?this.state.highlights:[]
    };
  }
  async update(items,summarize){
    if(this.active)return this.active;
    const now=this.clock();
    const selected=recentItems(items,now);
    // Publish verifiable weekly highlights even if AI is disabled or fails.
    this.state.highlights=selected.slice(0,14).map(item=>({
      title:String(item.title).slice(0,240),url:String(item.url).slice(0,1600),
      date:item.date,source:String(item.source||"").slice(0,100),
      importance:Number.isFinite(Number(item.importance))?Number(item.importance):0
    }));
    if(this.state.period!==PERIOD){
      this.state.summary=null;this.state.generatedAt=null;
      this.state.from=null;this.state.to=null;
    }
    this.state.period=PERIOD;
    this.save();
    if(!process.env.OPENAI_API_KEY?.trim()||!MAX_DAILY||!MAX_MONTHLY)return this.get();
    if(this.state.summary&&Date.parse(this.state.generatedAt)>now-UPDATE_INTERVAL)return this.get();
    if(selected.length<3){this.state.lastError="Viimeisten 7 päivän uutisaineistoa on liian vähän (alle 3 uutista).";return this.get();}
    const day=new Date(now).toISOString().slice(0,10),month=day.slice(0,7);
    if(this.usage.day!==day){this.usage.day=day;this.usage.dayCount=0;}
    if(this.usage.month!==month){this.usage.month=month;this.usage.monthCount=0;}
    if(this.usage.dayCount>=MAX_DAILY||this.usage.monthCount>=MAX_MONTHLY){
      this.state.lastError="Automaattisten AI-katsausten päivä- tai kuukausiraja on täyttynyt.";
      return this.get();
    }
    this.usage.dayCount++;this.usage.monthCount++;
    this.state.lastError=null;
    this.save(); // Claim the budget before an external paid call.
    const job=async()=>{
      try{
        const answer=await summarize({
          url:"digest:"+new Date(now).toISOString().slice(0,13),
          title:"Uutisvahdin viimeiset 7 päivää",
          description:JSON.stringify(inputFromNews(selected)),
          dailyDigest:true,
          summary:"",
          source:"Uutisvahdin RSS-uutiset"
        });
        if(answer?.ai&&typeof answer.summary==="string"&&answer.summary.trim().length>=100){
          this.state={
            summary:answer.summary.slice(0,3200),
            generatedAt:new Date(this.clock()).toISOString(),
            from:new Date(now-WINDOW).toISOString(),
            to:new Date(now).toISOString(),
            articles:selected.length,
            sources:[...new Set(selected.map(x=>x.source).filter(Boolean))],
            lastError:null,
            period:PERIOD,
            highlights:this.state.highlights
          };
          this.save();
        }else{
          this.state.lastError=String(answer?.reason||"AI ei palauttanut riittävän pitkää katsausta.").slice(0,220);
          this.save();
          console.warn("7 päivän AI-katsaus ei valmistunut:",this.state.lastError);
        }
      }catch(e){
        this.state.lastError="AI-yhteys epäonnistui. Tarkista palvelimen lokit.";
        this.save();
        console.warn("7 päivän AI-katsauksen luonti epäonnistui:",e.message);
      }
      return this.get();
    };
    this.active=job().finally(()=>{this.active=null;});
    return this.active;
  }
}
module.exports={DailyDigest,recentItems,inputFromNews,WINDOW};
