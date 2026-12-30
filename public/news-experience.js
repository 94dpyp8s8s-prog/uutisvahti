"use strict";
/* Stateless, deterministic UI helpers, also used in Node regression tests. */
(function(root){
  const TOPICS=[
    {id:"politics",name:"Politiikka"},{id:"security",name:"Turvallisuus"},
    {id:"economy",name:"Talous"},{id:"technology",name:"Teknologia"},
    {id:"environment",name:"Ympäristö"},
    {id:"health",name:"Terveys"},{id:"sports",name:"Urheilu"},{id:"culture",name:"Kulttuuri"}
  ];
  const STOPWORDS=new Set(("the and for with from that this have after into about also said says over under " +
   "sekä että jota jotka missä miten mitä hänen heidän myös olisi ovat ollut uutinen uutiset " +
   "suomen suomessa ulkomaan uutta mukaan kertoo kertoo uusi uudet tänään " +
   "news world update latest says says more than has was were will").split(/\s+/));
  const tokenize=value=>String(value||"").toLocaleLowerCase("fi")
    .replace(/[^\p{L}\p{N}]+/gu," ").split(/\s+/).filter(w=>w.length>=4&&!STOPWORDS.has(w));
  function matchesStory(item,{query="",topic="all",country="all",source="all"}={},categorize){
    if(!item||!item.title)return false;
    const tokens=String(query||"").toLocaleLowerCase("fi").trim().split(/\s+/).filter(Boolean);
    const haystack=[item.title,item.source,item.description,item.summary,
      ...(item.places||[]).map(p=>p.name)].join(" ").toLocaleLowerCase("fi");
    if(tokens.some(t=>!haystack.includes(t)))return false;
    if(topic!=="all"&&typeof categorize==="function"&&categorize(item)!==topic)return false;
    if(country!=="all"&&String(item.region||"world")!==country)return false;
    if(source!=="all"&&String(item.source||"")!==source)return false;
    return true;
  }
  function interestScore(item,interests,categorize){
    if(!interests||!interests.length)return 0;
    const category=typeof categorize==="function"?categorize(item):item.category;
    return interests.includes(category)?1:0;
  }
  function sortForInterests(items,interests,categorize,compare){
    return [...(items||[])].sort((a,b)=>interestScore(b,interests,categorize)-
      interestScore(a,interests,categorize)||(typeof compare==="function"?compare(a,b):0));
  }
  function isNewSince(item,previousVisit,now=Date.now()){
    const date=Date.parse(item?.firstSeenAt||item?.date||"");
    return Number.isFinite(date)&&Number.isFinite(previousVisit)&&previousVisit>0&&
      date>previousVisit&&date<=now+3600000;
  }
  function eventTimeline(items,selected,{limit=10}={}){
    const base=tokenize(selected?.title),set=new Set(base);
    if(!set.size)return [];
    return (items||[]).filter(item=>{
      if(!item?.url||!item?.title)return false;
      if(item.url===selected.url)return true;
      const title=tokenize(item.title),overlap=title.filter(t=>set.has(t)).length;
      const denominator=Math.max(1,Math.min(set.size,new Set(title).size));
      // Require ≥2 strong shared tokens, and a high fraction of the smaller
      // headline's significant words, to avoid grouping generic news.
      return overlap>=2&&overlap/denominator>=.66;
    }).sort((a,b)=>(Date.parse(a.date)||0)-(Date.parse(b.date)||0))
      .slice(-Math.max(1,Math.min(20,Number(limit)||10)));
  }
  const api={TOPICS,tokenize,matchesStory,sortForInterests,interestScore,isNewSince,eventTimeline};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root&&root.document)root.UutisvahtiExperience=api;
})(typeof window!=="undefined"?window:globalThis);
