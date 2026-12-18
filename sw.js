// EVOLUA 1.5.3: cache e push estritamente no escopo deste aplicativo.
const C='evolua-static-v153';
const BASE=new URL(self.registration.scope);
const FILES=['./','./index.html','./style.css?v=1.5.3','./app.js?v=1.5.3','./training.js?v=1.5.3','./finance.js?v=1.5.3','./finance-core.js?v=1.5.3','./finance-dashboard.js?v=1.5.3','./config.js','./push-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const allowed=new Set(FILES.map(f=>new URL(f,BASE).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(C);await c.addAll(FILES.map(f=>new Request(new URL(f,BASE),{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==C&&/^evolua-static-v\d+$/.test(k))await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==BASE.origin||!u.pathname.startsWith(BASE.pathname))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-store'}).catch(async()=> (await caches.open(C)).match(new URL('./index.html',BASE))));return;}if(!allowed.has(u.href))return;e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(async()=> (await caches.open(C)).match(e.request)));});
self.addEventListener('push',e=>{let data={};try{data=e.data.json().data||{};}catch{}e.waitUntil(self.registration.showNotification(data.title||'EVOLUA',{body:data.body||'Você tem um lembrete.',icon:new URL('icon-192.png',BASE).href,badge:new URL('icon-192.png',BASE).href}));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async cs=>{const c=cs.find(x=>x.url.startsWith(BASE.href));return c?c.focus():self.clients.openWindow(BASE.href);}));});
