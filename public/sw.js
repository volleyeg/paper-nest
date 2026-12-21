// Zoomtil: open instantly from the phone's copy, fetch the newest copy quietly for next time.
const C='zoomtil-v1',SHELL=['/','/fonts/newsreader.woff2','/fonts/dm-sans-400.woff2','/fonts/dm-sans-500.woff2','/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 const app=r.mode==='navigate'&&(u.pathname==='/'||u.pathname==='/index.html'),stat=u.pathname.startsWith('/fonts/')||u.pathname==='/icon-512.png';if(!app&&!stat)return;
 const key=app?'/':u.pathname;
 e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(key);
  const fresh=fetch(app?'/':r,{cache:'no-cache'}).then(res=>{if(res.ok)c.put(key,res.clone());return res});
  if(hit){e.waitUntil(fresh.catch(()=>{}));return hit}return fresh}))});
