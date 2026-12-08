// Subir CACHE_VERSION cada vez que cambie un archivo del shell.
const CACHE_VERSION = 'sentea-v11';
const SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/storage.js',
  './js/demo.js',
  './js/logic/store.js',
  './js/logic/alumnos.js',
  './js/logic/fechas.js',
  './js/logic/respaldo.js',
  './js/logic/montos.js',
  './js/logic/ciclos.js',
  './js/logic/sesiones.js',
  './js/logic/asistencia.js',
  './js/logic/hoy.js',
  './js/logic/pagos.js',
  './js/logic/reservas.js',
  './js/logic/resumen.js',
  './js/logic/avisos.js',
  './js/logic/progreso.js',
  './js/ui/dom.js',
  './js/ui/tabs.js',
  './js/ui/alumnos.js',
  './js/ui/respaldo.js',
  './js/ui/ciclos.js',
  './js/ui/hoy.js',
  './js/ui/chips.js',
  './js/ui/pagos.js',
  './js/ui/reservas.js',
  './js/ui/resumen.js',
  './js/ui/avisos.js',
  './js/ui/asistencia.js',
  './manifest.webmanifest',
  './img/sentea_logo.jpeg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      // cache: 'reload' evita copiar al cache nuevo archivos viejos de la cache HTTP.
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Navegación: red primero, shell en cache si no hay conexión.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Mismo origen: cache primero.
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
    return;
  }

  // Fuentes de Google: cache en tiempo de ejecución (si faltan, se usa la fuente del sistema).
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
          return res;
        }))
      )
    );
  }
});
