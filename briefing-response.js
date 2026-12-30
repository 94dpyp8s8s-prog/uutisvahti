"use strict";
const WINDOW=24*3600*1000;
function published(item){return Date.parse(item.date)||0;}
function briefingForNews(items,briefing,now=Date.now()){
  const fresh=(items||[]).filter(x=>x?.title&&x?.url&&published(x)>now-WINDOW&&published(x)<=now+3600000)
    .sort((a,b)=>(b.importance||0)-(a.importance||0)||published(b)-published(a));
  const top=fresh.slice(0,3);
  let snapshot=briefing.get(),failure=false;
  if(!snapshot.entries.length&&fresh.length){
    try{briefing.update(items);snapshot=briefing.get();}
    catch(error){failure=true;console.warn("Uutisten tilannekuvaa ei voitu päivittää:",error.message);}
  }
  if(!snapshot.entries.length){
    const preview=(top.length?top:
      (items||[]).filter(x=>x?.url&&x?.title)
        .sort((a,b)=>published(b)-published(a)).slice(0,3));
    snapshot={...snapshot,entries:preview.map((article,index)=>({
      id:"preview-"+index,article,sourceCount:1,
      pinnedAt:now,expiresAt:now+15*60*1000,
      provisional:true,older:published(article)<=now-WINDOW
    }))};
  }
  const status={
    fetchedArticles:items.length,
    recent24h:fresh.length,
    pinned:snapshot.entries.filter(x=>!x.provisional).length,
    state:snapshot.entries.some(x=>!x.provisional)?"ready":
      snapshot.entries.length?"preview":failure?"selection_error":"empty"
  };
  return {top,briefing:snapshot,briefingStatus:status};
}
module.exports={briefingForNews};
