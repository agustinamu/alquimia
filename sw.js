// Primero la red, para que los cambios en las recetas lleguen; sin conexión, la última copia.
const COPIA = 'alquimia-3';
const ARCHIVOS = ['./', 'estilos.css', 'app.js', 'juego.js', 'recetas.txt', 'manifest.webmanifest',
  'iconos/emojis.woff2', 'iconos/titulos.woff2', 'iconos/icono.svg', 'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const recetas = await (await fetch('recetas.txt')).text();
    const propios = [...recetas.matchAll(/^([^\s/#]\S*\.\w+) /gm)].map(([, f]) => `iconos/propios/${f}`);
    await (await caches.open(COPIA)).addAll([...ARCHIVOS, ...propios]);
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k.startsWith('alquimia-') && k !== COPIA).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    try {
      const respuesta = await fetch(e.request);
      if (respuesta.ok) e.waitUntil(copia.put(e.request, respuesta.clone()));
      return respuesta;
    } catch (error) {
      const guardada = await copia.match(e.request, { ignoreSearch: true });
      if (guardada) return guardada;
      throw error;
    }
  })());
});
