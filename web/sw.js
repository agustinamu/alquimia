// El juego se abre siempre desde una copia guardada: al momento, también sin red o con una que no contesta.
// Cada publicación es otra copia, entera; mientras se baja, se sigue jugando con la que hay.

// { version, archivos: { archivo: huella } }. Lo rellena herramientas/empaquetar.js al publicar.
// En desarrollo se queda vacío: no hay copia y todo va por la red, para ver los cambios.
const PUBLICADO = null;
const COPIA = `alquimia-${PUBLICADO?.version}`;

if (PUBLICADO) {
  self.addEventListener('install', (e) => {
    self.skipWaiting();
    // Con la huella, si algún servidor aún da un archivo de otra versión, falla todo y se reintenta más tarde.
    e.waitUntil(caches.open(COPIA).then((copia) => copia.addAll(
      Object.entries(PUBLICADO.archivos).map(([a, integrity]) => new Request(a, { integrity, cache: 'no-cache' })))));
  });
  self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
    e.respondWith(caches.open(COPIA)
      .then((copia) => copia.match(e.request, { ignoreSearch: true }))
      .then((guardada) => guardada ?? fetch(e.request)));
  });
}
self.addEventListener('activate', (e) => {
  // Solo las suyas: los demás juegos del portal comparten sitio.
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('alquimia') && k !== COPIA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
