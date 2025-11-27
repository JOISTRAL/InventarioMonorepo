// sw.js
// ====== Versión y nombres de caché ======
const APP_VERSION   = 'v2';
const STATIC_CACHE  = `inventario-static-${APP_VERSION}`;
const RUNTIME_CACHE = `inventario-runtime-${APP_VERSION}`;
const OFFLINE_URL   = '/offline.html';

// Archivos mínimos para app shell + offline
// AJUSTA rutas según tu proyecto (icons, manifest, etc.)
const STATIC_ASSETS = [
  '/',
  '/index.html',
  OFFLINE_URL,
  '/manifest.webmanifest',    // o /manifest.json si así se llama
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ========== INSTALL ==========
// Precarga de assets básicos
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  // Toma el control sin esperar
  self.skipWaiting();
});

// ========== ACTIVATE ==========
// Limpia versiones viejas de cachés
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE
          )
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ========== FETCH ==========
// Estrategias según tipo de petición
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Ignorar métodos no GET o peticiones a otros dominios
  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  const isHtmlRequest =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  // 1) NETWORK FIRST para HTML / navegación (rutas de la app)
  if (isHtmlRequest) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);

        try {
          // Red primero (más fresco)
          const networkRes = await fetch(req);
          // Guardamos copia en caché para uso offline
          cache.put(req, networkRes.clone());
          return networkRes;
        } catch (err) {
          // Sin red: usamos caché específico o offline.html
          const cached = await cache.match(req);
          return cached || cache.match(OFFLINE_URL);
        }
      })()
    );
    return;
  }

  // 2) STALE-WHILE-REVALIDATE para JS, CSS, imágenes, fuentes
  if (
    req.destination === 'script' ||
    req.destination === 'style' ||
    req.destination === 'image' ||
    req.destination === 'font'
  ) {
    event.respondWith(
      (async () => {
        const staticCache = await caches.open(STATIC_CACHE);
        const runtimeCache = await caches.open(RUNTIME_CACHE);

        // Miramos primero en cualquier caché
        const cached =
          (await staticCache.match(req)) || (await runtimeCache.match(req));

        // Actualización en segundo plano
        const fetchPromise = fetch(req)
          .then((networkRes) => {
            runtimeCache.put(req, networkRes.clone());
            return networkRes;
          })
          .catch(() => cached || new Response('', { status: 404 }));

        // Devolvemos rápido lo del caché, o si no, la red
        return cached || fetchPromise;
      })()
    );
    return;
  }

  // 3) Resto (ej. APIs internas): NETWORK FIRST con fallback a caché
  event.respondWith(
    (async () => {
      const runtimeCache = await caches.open(RUNTIME_CACHE);
      try {
        const networkRes = await fetch(req);
        runtimeCache.put(req, networkRes.clone());
        return networkRes;
      } catch (err) {
        const cached = await runtimeCache.match(req);
        return cached || new Response('Offline', { status: 503 });
      }
    })()
  );
});
