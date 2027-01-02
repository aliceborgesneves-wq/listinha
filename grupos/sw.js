const V="grupos-v111";
const SHELL=["./","index.html","config.js","js/desenhos.js","js/fotos.js","js/mapa.js","js/movimento.js","js/capas.js","js/memorias.js","js/ideias-maiores.js","js/ordem-ideias.js","js/vitrine.js","js/excluir.js","js/ordem-listinhas.js","js/avisos.js","js/grupos.js","js/estilo.css","js/escuro.css","fonte/letra-da-listinha.woff2","fonte/letra-da-listinha-forte.woff2","manifest.webmanifest","../vendor/leaflet.js","../vendor/leaflet.css","../vendor/supabase.js","../icons/icon-192.png","../icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
// Só limpa os próprios caches: a Listinha original mora no mesmo endereço.
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("grupos-")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return;
  // A biblioteca do mapa é grande e só muda junto com a versão: depois da primeira vez, sai do aparelho sem esperar a rede.
  if(u.pathname.includes("/vendor/maplibre-gl.")){e.respondWith(caches.open(V).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok)c.put(e.request,n.clone());return n}))));return}
  e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))));
});
/* Avisos no celular. O texto vem pronto do banco; o toque abre a Listinha no lugar certo (js/avisos.js). */
self.addEventListener("push",e=>{
  let n={};try{n=e.data.json().notification||{}}catch(_){}
  e.waitUntil(self.registration.showNotification(n.title||"Listinha",{body:n.body||"Tem novidade na sua listinha.",lang:"pt-BR",icon:"../icons/icon-192.png",tag:n.tag||undefined,renotify:!!n.tag,data:{ir:(String(n.navigate||"").split("#ir/")[1]||"")}}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();const ir=e.notification.data?.ir||"";
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async cs=>{
    const c=cs.find(c=>c.url.startsWith(self.registration.scope));
    if(c)try{await c.focus();c.postMessage({ir});return}catch(_){}
    return self.clients.openWindow("./#ir/"+ir)}));
});
