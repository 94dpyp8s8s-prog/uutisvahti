"use strict";
const fs=require("node:fs");
const path=require("node:path");
const WINDOW=7*24*3600*1000;
const ARCHIVE_MAX=5000;
const time=item=>Date.parse(item?.date||"");
const key=item=>item.url+"|"+item.date;

function valid(item,now){
  const t=time(item);
  return Boolean(item?.url&&item?.title&&t>now-WINDOW&&t<=now+3600000&&
    !String(item.source||"").startsWith("Wikipedia"));
}
function compact(item){
  return {
    url:String(item.url).slice(0,1600),title:String(item.title).slice(0,240),
    description:String(item.description||"").slice(0,390),date:String(item.date),
    source:String(item.source||"").slice(0,100),region:item.region==="fi"?"fi":"world",
    importance:Number(item.importance)||0
  };
}
function prune(items,now){
  return items.filter(item=>valid(item,now))
    .sort((a,b)=>time(a)-time(b)).slice(-ARCHIVE_MAX);
}
class WeeklyArchive{
  constructor({
    file=process.env.WEEKLY_ARCHIVE_STATE_FILE||path.join(process.cwd(),"data","weekly-archive.json"),
    legacyFile=process.env.YEAR_REVIEW_STATE_FILE||path.join(process.cwd(),"data","year-review.json"),
    clock=Date.now
  }={}){
    this.file=file;this.clock=clock;this.items=[];
    // Migrate only recent RSS entries, leaving the old yearly file untouched.
    try{
      this.items=this.read(file);
    }catch(error){
      if(error.code!=="ENOENT"){
        console.warn("Viikkoarkiston luku epäonnistui:",error.message);
        return;
      }
      try{this.items=this.read(legacyFile);this.save();}
      catch(legacyError){
        if(legacyError.code!=="ENOENT")console.warn("Vanhan uutisarkiston luku epäonnistui:",legacyError.message);
      }
    }
  }
  read(file){
    const data=JSON.parse(fs.readFileSync(file,"utf8"));
    return prune(Array.isArray(data.archive)?data.archive:[],this.clock()).map(compact);
  }
  save(){
    try{
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      const tmp=this.file+".tmp-"+process.pid;
      fs.writeFileSync(tmp,JSON.stringify({archive:this.items}),{mode:0o600});
      fs.renameSync(tmp,this.file);
    }catch(error){console.warn("Viikkoarkiston tallennus epäonnistui:",error.message);}
  }
  ingest(incoming){
    const now=this.clock(),prior=new Map(this.items.map(item=>[key(item),item]));
    for(const item of incoming||[]){
      if(valid(item,now)){
        const next=compact(item);prior.set(key(next),next);
      }
    }
    const next=prune([...prior.values()],now);
    if(JSON.stringify(next)!==JSON.stringify(this.items)){
      this.items=next;this.save();
    }
    return this.items;
  }
}
module.exports={WeeklyArchive,WINDOW};
