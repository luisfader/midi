/* Luis Fader Música — service worker: permite instalar la aplicación y usarla sin conexión.
   Páginas y código: primero la red (para recibir actualizaciones), si no hay conexión, la copia guardada.
   Bancos de sonido, fuentes e íconos: primero la copia guardada (no cambian). */
const VERSION='lfm-v2';
const APP=VERSION+'-app',STATIC='lfm-static-v1',FONTS='lfm-fonts-v1';
const CORE=['./','index.html','ritmos.html','motor-sonido.js','instalar.js','manifest.webmanifest',
  'fuentes/Bravura.woff2','iconos/icono-192.png','iconos/icono-512.png','iconos/apple-touch-icon.png','iconos/favicon-32.png',
  'sonidos/TimGM6mb.sf2'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(APP).then(c=>c.addAll(CORE.filter(u=>!u.endsWith('.sf2'))))
    .then(()=>caches.open(STATIC)).then(c=>c.add('sonidos/TimGM6mb.sf2')).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>![APP,STATIC,FONTS].includes(k)).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{
  // la página pide guardar el banco grande para usarlo sin conexión
  if(e.data&&e.data.cache){caches.open(STATIC).then(async c=>{for(const u of e.data.cache)if(!(await c.match(u)))try{await c.add(u)}catch(err){}
    e.source&&e.source.postMessage({cached:e.data.cache})})}
});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin==='https://fonts.googleapis.com'||url.origin==='https://fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(async c=>{const hit=await c.match(req);
      const net=fetch(req).then(r=>{if(r.ok||r.type==='opaque')c.put(req,r.clone());return r}).catch(()=>hit);
      return hit||net}));return}
  if(url.origin!==location.origin)return;
  if(/\.(sf2|woff2|png)$/.test(url.pathname)){
    e.respondWith(caches.open(STATIC).then(async c=>{const hit=await c.match(req,{ignoreSearch:true})||await caches.match(req,{ignoreSearch:true});
      if(hit)return hit;const r=await fetch(req);if(r.ok)c.put(req,r.clone());return r}));return}
  e.respondWith(fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(APP).then(c=>c.put(req,cp))}return r})
    .catch(async()=>await caches.match(req,{ignoreSearch:true})||(req.mode==='navigate'?caches.match('index.html'):Response.error())));
});
