"use strict";
const crypto=require("node:crypto");

const REALM='Uutisvahti - yllapito';
const attempts=new Map();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function configured(){
  return (process.env.ADMIN_PASSWORD||"").length>=16;
}
function passwordMatches(supplied){
  const actual=process.env.ADMIN_PASSWORD||"";
  const a=crypto.createHash("sha256").update(supplied).digest();
  const b=crypto.createHash("sha256").update(actual).digest();
  return crypto.timingSafeEqual(a,b);
}
function getBasicCredentials(req){
  const header=req.get("authorization")||"";
  if(!header.startsWith("Basic ")||header.length>1200)return null;
  try{
    const value=Buffer.from(header.slice(6),"base64").toString("utf8");
    const separator=value.indexOf(":");
    if(separator<0)return null;
    return {user:value.slice(0,separator),password:value.slice(separator+1)};
  }catch{return null;}
}
function page(body){
  return '<!doctype html><html lang="fi"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta name="robots" content="noindex,nofollow,noarchive">'+
    '<title>Ylläpito – Uutisvahti</title>'+
    '<style>*,*::before,*::after{box-sizing:border-box}body{margin:0;min-height:100vh;background:#f0f5f2;color:#13271e;font:16px/1.5 system-ui,-apple-system,sans-serif}main{max-width:620px;margin:9vh auto;padding:24px}section{background:white;border:1px solid #d5e2da;border-radius:16px;padding:26px;box-shadow:0 12px 35px #0f332010}h1{font-size:26px;margin:0 0 16px}p{color:#52645a}.metric{border:1px solid #d8e6db;border-radius:10px;padding:14px;margin:12px 0}.metric strong{display:block;font-size:26px}small{color:#64766b}.actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:16px}a{color:#12664e}.action{display:inline-block;background:#12664e;color:white;text-decoration:none;padding:11px 16px;border-radius:9px;font-weight:700}footer{margin-top:20px;font-size:12px;color:#66786e}</style>'+
    '</head><body><main>'+body+'</main></body></html>';
}
function denyCache(_req,res,next){
  res.set({
    "Cache-Control":"no-store, private",
    "X-Robots-Tag":"noindex, nofollow",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"no-referrer",
    "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
  });
  next();
}
function clientKey(req){
  // Express req.ip uses the connected address by default; this must not trust a
  // user-controlled X-Forwarded-For header without an explicitly configured proxy.
  return crypto.createHash("sha256").update(req.ip||req.socket?.remoteAddress||"unknown").digest("hex");
}
function requireAdmin(req,res,next){
  if(!configured())return res.status(503).send(page(
    '<section><h1>Ylläpito ei ole vielä käytössä</h1><p>Aseta Renderin Environment-osioon <code>ADMIN_PASSWORD</code>, jossa on vähintään 16 merkkiä.</p></section>'
  ));
  const key=clientKey(req),now=Date.now();
  const recent=(attempts.get(key)||[]).filter(ts=>ts>now-15*60*1000);
  if(recent.length>=10){
    return res.status(429).send(page('<section><h1>Liikaa kirjautumisyrityksiä</h1><p>Yritä uudelleen myöhemmin.</p></section>'));
  }
  const credentials=getBasicCredentials(req);
  if(credentials?.user==="admin"&&passwordMatches(credentials.password)){
    attempts.delete(key);
    return next();
  }
  if(credentials){
    recent.push(now);
    attempts.set(key,recent);
    if(attempts.size>2000)attempts.clear();
  }
  res.set("WWW-Authenticate",'Basic realm="'+REALM+'", charset="UTF-8"');
  return res.status(401).send(page(
    '<section><h1>Kirjautuminen vaaditaan</h1><p>Kirjaudu selaimen näyttämässä ikkunassa käyttäjätunnuksella <strong>admin</strong> ja Renderin <code>ADMIN_PASSWORD</code>-salasanalla.</p><p>Jos selain ei näytä kirjautumisikkunaa, avaa osoite uudessa tavallisessa selainikkunassa.</p></section>'
  ));
}
function installAdmin(app,getStats){
  app.use("/admin",denyCache);
  app.get("/admin",requireAdmin,(_req,res)=>{
    const stats=getStats();
    const date=new Date(stats.since).toLocaleString("fi-FI",{timeZone:"Europe/Helsinki"});
    return res.send(page('<section><h1>Uutisvahti · ylläpito</h1>'+
      '<p>Olet kirjautunut suojattuun ylläpitonäkymään.</p>'+
      '<div class="metric"><small>Sivun lataukset tämän palvelinkäynnistyksen jälkeen</small><strong>'+esc(stats.views)+'</strong><small>Alkaen '+esc(date)+' · ei yksilöllisiä kävijöitä</small></div>'+
      '<div class="metric"><small>Uutissyötteissä tällä hetkellä</small><strong>'+esc(stats.articles)+'</strong><small>uutisartikkelia</small></div>'+
      '<div class="metric"><small>Cloudflare Web Analytics</small><strong>Käytössä</strong><small>Pitkän aikavälin kävijätiedot näkyvät yksityisesti Cloudflare-tililläsi.</small></div>'+
      '<p>Renderin paikallinen laskuri nollautuu, kun palvelin käynnistyy uudelleen. Cloudflaren historia on erillinen.</p>'+
      '<div class="actions"><a class="action" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Avaa Cloudflare-tilastot</a><a href="/">Takaisin Uutisvahtiin</a></div>'+
      '</section><footer>Kirjautuminen tapahtuu selaimen omalla tunnistautumisikkunalla. HTTP Basic -tunnuksia ei välttämättä voi kirjata ulos erillisellä painikkeella: sulje tarvittaessa selainistunto. Käytä vain HTTPS-yhteyttä.</footer>'));
  });
}
module.exports={installAdmin};
