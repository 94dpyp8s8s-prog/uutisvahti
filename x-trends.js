// Optional real-time X trend lookup. No paid calls without X_BEARER_TOKEN.
// X API v2: GET /2/trends/by/woeid/1 (worldwide).
const TREND_CACHE_MS=60*60*1000;
let cache={at:0,data:null,pending:null};
function safeName(value){return String(value||"").replace(/[\x00-\x1f]/g," ").trim().slice(0,120);}
function trendSummary(trends){
  if(!trends.length)return "X ei palauttanut trendiaiheita.";
  const names=trends.slice(0,3).map(t=>t.name);
  return "X:n maailmanlaajuisissa trendeissä korostuvat tällä hetkellä "+new Intl.ListFormat("fi-FI",{style:"long",type:"conjunction"}).format(names)+".";
}
async function requestTrends(){
  const token=process.env.X_BEARER_TOKEN;
  if(!token) return {available:false,reason:"X:n reaaliaikainen trendiseuranta ei ole käytössä. Se vaatii X API -avaimen ja maksulliset rajapintakutsut."};
  const now=Date.now();
  if(cache.data && now-cache.at<TREND_CACHE_MS) return cache.data;
  if(cache.pending)return cache.pending;
  cache.pending=(async()=>{
    try {
      const response=await fetch("https://api.x.com/2/trends/by/woeid/1?max_trends=10&trend.fields=trend_name,tweet_count",{
        headers:{Authorization:"Bearer "+token,Accept:"application/json"},
        signal:AbortSignal.timeout(12000)
      });
      if(!response.ok)throw Error("X API vastasi "+response.status);
      const payload=await response.json();
      const trends=(Array.isArray(payload.data)?payload.data:[])
        .map(t=>({name:safeName(t.trend_name),count:Number.isSafeInteger(t.tweet_count)&&t.tweet_count>=0?t.tweet_count:null}))
        .filter(t=>t.name).slice(0,10);
      if(!trends.length)throw Error("X ei palauttanut trendiaiheita");
      const data={available:true,location:"Maailma",updatedAt:new Date().toISOString(),
        summary:trendSummary(trends),trends};
      cache={at:Date.now(),data,pending:null};
      return data;
    } catch(e) {
      // Retain a previous genuine snapshot, explicitly marking it stale.
      if(cache.data)return {...cache.data,stale:true,warning:"X:n päivitys ei onnistunut; näytetään edellinen havainto."};
      return {available:false,reason:"X-trendejä ei voitu hakea juuri nyt.",detail:e.message};
    }
  })();
  try{return await cache.pending;}finally{cache.pending=null;}
}
module.exports={requestTrends};
