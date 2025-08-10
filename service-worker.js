
const CACHE_NAME = 'oficina-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/js/app.js',
  './assets/css/styles.css',
  './assets/img/hero.png',
  './assets/img/services.png',
  './assets/img/offers.png',
  './assets/img/payment.png',
  './assets/img/logo128.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];

self.addEventListener('install', (e)=>{
  e.waitUntil(caches.open(CACHE_NAME).then(cache=> cache.addAll(ASSETS)));
});

self.addEventListener('activate', (e)=>{
  e.waitUntil(caches.keys().then(keys=> Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)))));
});

self.addEventListener('fetch', (e)=>{
  e.respondWith(
    caches.match(e.request).then(res=> res || fetch(e.request).then(resp=>{
      // Cache new GET requests
      if(e.request.method==='GET' && (new URL(e.request.url)).origin === location.origin){
        const copy = resp.clone();
        caches.open(CACHE_NAME).then(c=> c.put(e.request, copy));
      }
      return resp;
    }).catch(()=> caches.match('./index.html')))
  );
});
