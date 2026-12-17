// Keeps the app working offline: the page, its files, fonts and the Firebase scripts come from the network when it is reachable, else from the last copy.
// Firebase's own sign-in and database traffic is left alone.
const C="ml-v2";
const KEEP=[location.origin,"https://www.gstatic.com","https://fonts.googleapis.com","https://fonts.gstatic.com"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","manifest.webmanifest","apple-touch-icon.png","icon-512.png","icon-maskable-512.png","icon-maskable-192.png"])));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||!KEEP.includes(u.origin)||u.pathname.includes("/audio/"))return; // clips are streamed by the browser (range requests); its own cache keeps them
  e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==="opaque"){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==="navigate"?caches.match("index.html"):Response.error()))));
});
