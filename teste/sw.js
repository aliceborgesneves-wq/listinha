// A cópia de teste acabou: apaga o que ela guardou e sai.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("teste-")).map(k=>caches.delete(k)))).then(()=>self.registration.unregister())));
