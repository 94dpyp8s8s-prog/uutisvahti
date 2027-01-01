/* Uutisvahti: offline app shell and saved-summary reading.
 * Live RSS/API responses are never cached here. */
const CACHE="uutisvahti-shell-v1.4.20";
const CORE=[
  "/","/offline.html","/styles.css","/app.js","/briefing-time.js",
  "/pull-refresh.js","/news-experience.js","/theme-boot.js",
  "/icons/uutisvahti-192-v2.png","/icons/uutisvahti-512-v2.png","/icons/uutisvahti-180-v2.png"
];
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE))
    .then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(Promise.all([
    caches.keys().then(keys=>Promise.all(keys.filter(key=>
      key.startsWith("uutisvahti-shell-")&&key!==CACHE).map(key=>caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){
        const copy=response.clone();
        event.waitUntil(caches.open(CACHE).then(cache=>cache.put("/",copy)));
      }
      return response;
    }).catch(async()=>{
      const cache=await caches.open(CACHE);
      return await cache.match("/")||await cache.match("/offline.html");
    }));
    return;
  }
  if(CORE.some(asset=>asset===url.pathname)){
    event.respondWith(caches.open(CACHE).then(async cache=>
      await cache.match(request,{ignoreSearch:true})||
      await fetch(request).then(response=>{
        if(response.ok)event.waitUntil(cache.put(request,response.clone()));
        return response;
      })
    ));
  }
});
