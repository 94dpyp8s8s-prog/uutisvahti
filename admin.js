"use strict";
const crypto=require("node:crypto");
const express=require("express");

const COOKIE_NAME="uv_admin_session";
const MAX_AGE=12*60*60; // 12 hours
const attempts=new Map();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function configured(){
  return (process.env.ADMIN_PASSWORD||"").length>=16 &&
    (process.env.ADMIN_SESSION_SECRET||"").length>=32;
}
function sign(value){
  return crypto.createHmac("sha256",process.env.ADMIN_SESSION_SECRET).update(value).digest("base64url");
}
function getCookie(req){
  const found=(req.headers.cookie||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE_NAME+"="));
  return found?found.slice(COOKIE_NAME.length+1):"";
}
function authenticated(req){
  if(!configured())return false;
  const cookie=getCookie(req),pos=cookie.lastIndexOf(".");
  if(pos<=0)return false;
  const content=cookie.slice(0,pos),mac=cookie.slice(pos+1);
  if(!/^[0-9]{10,13}:[a-f0-9]{32}$/.test(content)||!mac)return false;
  const expected=sign(content);
  if(mac.length!==expected.length)return false;
  if(!crypto.timingSafeEqual(Buffer.from(mac),Buffer.from(expected)))return false;
  const expiry=Number(content.split(":")[0]);
  return Number.isSafeInteger(expiry)&&expiry>Date.now()&&expiry<Date.now()+MAX_AGE*1000+60000;
}
function cookieOptions(req){
  const secure=req.secure||req.get("x-forwarded-proto")==="https"||process.env.NODE_ENV==="production";
  return {httpOnly:true,secure,sameSite:"strict",path:"/admin",maxAge:MAX_AGE*1000};
}
// Signed form tokens are the primary CSRF defense. Some Safari/PWA and privacy
// environments omit Origin or send "null". Do not reject those legitimate forms;
// still reject requests explicitly classified cross-site by the browser.
function allowedOrigin(req){
  const fetchSite=(req.get("sec-fetch-site")||"").toLowerCase();
  if(fetchSite==="cross-site")return false;
  const origin=req.get("origin");
  if(!origin||origin==="null")return true;
  try {
    const parsed=new URL(origin);
    const host=req.get("x-forwarded-host")||req.get("host")||"";
    const hostName=host.split(",")[0].trim();
    // Only secure same-origin requests; signed CSRF token is also mandatory.
    return parsed.host===hostName&&(parsed.protocol==="https:"||
      (parsed.protocol==="http:"&&/^localhost(?::[0-9]+)?$/.test(hostName)));
  }catch{return false;}
}
const CSRF_TTL=20*60*1000;
function csrfToken(action){
  const expires=String(Date.now()+CSRF_TTL);
  const nonce=crypto.randomBytes(16).toString("hex");
  const payload=action+":"+expires+":"+nonce;
  return expires+"."+nonce+"."+sign("csrf:"+payload);
}
function csrfValid(value,action){
  if(typeof value!=="string"||value.length>240)return false;
  const parts=value.split(".");
  if(parts.length!==3||!/^\d{13}$/.test(parts[0])||!/^[a-f0-9]{32}$/.test(parts[1]))return false;
  const expires=Number(parts[0]);
  if(!Number.isSafeInteger(expires)||expires<=Date.now()||expires>Date.now()+CSRF_TTL+60000)return false;
  const expected=sign("csrf:"+action+":"+parts[0]+":"+parts[1]);
  return parts[2].length===expected.length&&
    crypto.timingSafeEqual(Buffer.from(parts[2]),Buffer.from(expected));
}
function page(title,body){
  return '<!doctype html><html lang="fi"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta name="robots" content="noindex,nofollow,noarchive">'+
    '<title>'+esc(title)+' – Uutisvahti</title>'+
    '<style>*,*::before,*::after{box-sizing:border-box}body{margin:0;min-height:100vh;background:#f0f5f2;color:#13271e;font:16px/1.5 system-ui,-apple-system,sans-serif}main{max-width:620px;margin:9vh auto;padding:24px}section{background:white;border:1px solid #d5e2da;border-radius:16px;padding:26px;box-shadow:0 12px 35px #0f332010}h1{font-size:26px;margin:0 0 16px}h2{font-size:17px}p{color:#52645a}label{display:block;font-weight:650;margin-bottom:8px}input{width:100%;font:inherit;padding:12px;border:1px solid #9fb3a7;border-radius:8px;margin-bottom:16px}button,.action{display:inline-block;background:#12664e;color:#fff;text-decoration:none;padding:11px 16px;border:0;border-radius:9px;font:inherit;font-weight:700;cursor:pointer}a{color:#12664e}footer{margin-top:20px;font-size:12px;color:#66786e}small{color:#64766b}.error{color:#a52524;font-weight:650}.metric{border:1px solid #d8e6db;border-radius:10px;padding:14px;margin:12px 0}.metric strong{display:block;font-size:26px}.actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center}form{margin:0}form.logout button{background:#e5efea;color:#12664e}</style>'+
    '</head><body><main>'+body+'</main></body></html>';
}
function denyCache(req,res,next){
  res.set({"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
  next();
}
function installAdmin(app,getStats){
  app.use("/admin",denyCache);
  app.use("/admin",express.urlencoded({extended:false,limit:"2kb",parameterLimit:4}));
  app.get("/admin",(req,res)=>{
    if(!configured()){
      return res.status(503).send(page("Ylläpito",'<section><h1>Ylläpito ei ole vielä käytössä</h1><p>Aseta Renderin Environment-osiossa <code>ADMIN_PASSWORD</code> (vähintään 16 merkkiä) ja <code>ADMIN_SESSION_SECRET</code> (vähintään 32 satunnaista merkkiä).</p></section>'));
    }
    if(!authenticated(req)){
      const failed=req.query.failed==="1";
      const cookieIssue=req.query.login==="success";
      const warning=cookieIssue
        ?'<p class="error" role="alert">Salasana hyväksyttiin, mutta kirjautumisistuntoa ei tunnistettu. Tarkista, että selaimen evästeet ovat sallittuja tällä sivustolla, ja kokeile avata ylläpito tavallisessa selaimessa.</p>'
        :failed
          ?'<p class="error" role="alert">Antamasi salasana ei vastannut Renderin ADMIN_PASSWORD-asetusta. Tarkista oikea Render-palvelu ja käytä täsmälleen samaa salasanaa (myös isot kirjaimet ja mahdolliset välilyönnit).</p>'
          :'';
      return res.send(page("Kirjaudu ylläpitoon",'<section><h1>Uutisvahti · ylläpito</h1><p>Tämä näkymä on vain ylläpitäjälle.</p>'+
        warning+
        '<form method="post" action="/admin/login"><input type="hidden" name="csrf" value="'+csrfToken("login")+'"><label for="password">Ylläpitosalasana</label><input id="password" type="password" name="password" autocomplete="current-password" required maxlength="256"><button type="submit">Kirjaudu</button></form></section>'));
    }
    const stats=getStats();
    // The Cloudflare beacon is installed on the public homepage as a site token.
    const cf=true;
    const date=new Date(stats.since).toLocaleString("fi-FI",{timeZone:"Europe/Helsinki"});
    return res.send(page("Ylläpito",'<section><h1>Uutisvahti · ylläpito</h1>'+
      '<p>Ylläpitonäkymä on suojattu. Vierailijat eivät näe tätä sivua tai tilastoja.</p>'+
      '<div class="metric"><small>Sivun lataukset tämän palvelinkäynnistyksen jälkeen</small><strong>'+stats.views+'</strong><small>Alkaen '+esc(date)+' · ei yksittäisiä kävijöitä</small></div>'+
      '<div class="metric"><small>Uutissyötteissä tällä hetkellä</small><strong>'+stats.articles+'</strong><small>uutisartikkelia</small></div>'+
      '<div class="metric"><small>Cloudflare Web Analytics</small><strong>'+(cf?'Määritetty':'Odottaa tunnistetta')+'</strong><small>Pitkän aikavälin kävijät, sivulataukset ja liikenteen lähteet näkyvät vain omassa Cloudflare-tilissä.</small></div>'+
      '<p>Renderin ilmaisversiossa paikallinen laskuri nollautuu, kun palvelin käynnistyy uudelleen. Cloudflaren tilastot ovat erillisiä.</p>'+
      '<div class="actions"><a class="action" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Avaa Cloudflare-tilastot</a>'+
      '<a href="/">Takaisin Uutisvahtiin</a><form class="logout" method="post" action="/admin/logout"><input type="hidden" name="csrf" value="'+csrfToken("logout")+'"><button type="submit">Kirjaudu ulos</button></form></div>'+
      '</section><footer>Älä jaa ylläpitosalasanasi tai istuntoevästettä.</footer>'));
  });
  app.post("/admin/login",(req,res)=>{
    if(!configured())return res.sendStatus(503);
    const originOk=allowedOrigin(req),tokenOk=csrfValid(req.body?.csrf,"login");
    if(!originOk||!tokenOk){
      // Never log tokens, passwords or cookies.
      console.warn("Admin login blocked:",originOk?"invalid_form_token":"request_origin");
      const message=originOk
        ?"Kirjautumisen suojaustunniste ei kelvannut. Päivitä kirjautumissivu ja yritä uudelleen."
        :"Selain esti kirjautumisen alkuperätarkistuksessa. Avaa Uutisvahdin ylläpito suoraan Render-osoitteesta selaimessa.";
      return res.status(403).send(page("Kirjautumisen suojaus",'<section><h1>Kirjautumista ei voitu vahvistaa</h1><p>'+esc(message)+'</p><a href="/admin">Avaa uusi kirjautumislomake</a></section>'));
    }
    const now=Date.now(),key=crypto.createHash("sha256").update(req.ip||"unknown").digest("hex");
    const previous=(attempts.get(key)||[]).filter(ts=>ts>now-15*60*1000);
    if(previous.length>=8)return res.status(429).send(page("Liikaa yrityksiä",'<section><h1>Liikaa kirjautumisyrityksiä</h1><p>Yritä uudelleen myöhemmin.</p></section>'));
    const supplied=typeof req.body?.password==="string"?req.body.password:"";
    const actual=process.env.ADMIN_PASSWORD;
    const a=crypto.createHash("sha256").update(supplied).digest();
    const b=crypto.createHash("sha256").update(actual).digest();
    if(!crypto.timingSafeEqual(a,b)){
      previous.push(now);attempts.set(key,previous);
      if(attempts.size>2000)attempts.clear();
      return res.redirect(303,"/admin?failed=1");
    }
    attempts.delete(key);
    const value=String(now+MAX_AGE*1000)+":"+crypto.randomBytes(16).toString("hex");
    res.cookie(COOKIE_NAME,value+"."+sign(value),cookieOptions(req));
    // A redirect with a diagnostic marker distinguishes a rejected password
    // from a successful login whose signed cookie the browser does not retain.
    res.redirect(303,"/admin?login=success");
  });
  app.post("/admin/logout",(req,res)=>{
    if(!authenticated(req)||!allowedOrigin(req)||!csrfValid(req.body?.csrf,"logout"))
      return res.status(403).send(page("Uloskirjautumisen suojaus",'<section><h1>Uloskirjautumista ei voitu vahvistaa</h1><p>Palaa ylläpitosivulle ja yritä uudelleen.</p><a href="/admin">Takaisin ylläpitoon</a></section>'));
    const options=cookieOptions(req);
    res.clearCookie(COOKIE_NAME,{path:"/admin",httpOnly:true,sameSite:"strict",secure:options.secure});
    res.redirect(303,"/admin");
  });
}
module.exports={installAdmin};
