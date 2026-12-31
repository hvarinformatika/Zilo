// Zilo v53: network-first app shell only. Never cache articles, account data,
// credentials, palette sync, or requests to third parties.
const edition=new URL(self.registration.scope).pathname.replace(/\/$/,"");
const CACHE="zilo-pwa-v53"+edition;
const ASSETS=["/feeds.opml","/vendor/readability-0.5.0.js","/vendor/dompurify-3.5.2.js","/icon.png","/pwa-icon-192.png","/pwa-icon-512.png","/pwa-maskable-512.png","/manifest-"+edition.slice(1)+".webmanifest"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  if(!["/ios","/android"].includes(edition))throw Error("Invalid Zilo edition");
  const cache=await caches.open(CACHE);
  await cache.addAll([edition,...ASSETS]);await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith("zilo-pwa-")&&key.endsWith(edition)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const request=event.request,u=new URL(request.url);
  if(request.method!=="GET"||u.origin!==self.location.origin||u.search)return;
  const isShell=request.mode==="navigate"&&(u.pathname===edition||u.pathname===edition+"/");
  if(!isShell&&!ASSETS.includes(u.pathname))return;
  const key=isShell?edition:u.pathname;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const response=await fetch(request);if(response.ok&&!response.redirected)await cache.put(key,response.clone());return response}
    catch(error){const cached=await cache.match(key);if(cached)return cached;throw error}
  })());
});
