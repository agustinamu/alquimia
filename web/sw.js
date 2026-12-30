// Primero la red, para que los cambios en las recetas lleguen; sin conexión, la última copia.
const COPIA = 'alquimia';
// Todo lo que hay en web/, salvo iconos/propios/, que sale de recetas.txt. Lo vigila pruebas/archivos.test.js.
const ARCHIVOS = [
  './', 'manifest.webmanifest', 'version.txt', 'datos/recetas.txt',
  'css/base.css', 'css/lista.css', 'css/mesa.css', 'css/ventanas.css', 'css/disposicion.css',
  'js/app.js', 'js/ajustes.js', 'js/aspecto.js', 'js/dom.js', 'js/elemento.js', 'js/estado.js', 'js/familias.js', 'js/insignias.js', 'js/instalar.js',
  'js/lista.js', 'js/marcador.js', 'js/mesa.js', 'js/pistas.js', 'js/preferencias.js', 'js/reglas.js', 'js/secciones.js', 'js/siluetas.js', 'js/version.js',
  'fuentes/emojis.woff2', 'fuentes/titulos.woff2',
  'iconos/icono.svg', 'iconos/icono-192.png', 'iconos/icono-512.png',
];

/** Guarda una respuesta; con las recetas, también los dibujos que nombren y aún no estén. */
async function guardar(copia, peticion, respuesta) {
  const recetas = peticion.url.endsWith('/recetas.txt') ? await respuesta.clone().text() : '';
  await copia.put(peticion, respuesta);
  await Promise.all([...recetas.matchAll(/^([^\s/#]\S*\.\w+) /gm)].map(async ([, f]) => {
    const dibujo = `iconos/propios/${f}`;
    if (!await copia.match(dibujo)) await copia.add(dibujo);
  }));
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const copia = await caches.open(COPIA);
    await copia.addAll(ARCHIVOS);
    const recetas = new Request('datos/recetas.txt');
    await guardar(copia, recetas, await copia.match(recetas));
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k.startsWith('alquimia-')).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    try {
      const respuesta = await fetch(e.request, { cache: 'no-cache' }); // pregunta siempre, para no mezclar versiones
      if (respuesta.ok) e.waitUntil(guardar(copia, e.request, respuesta.clone()));
      return respuesta;
    } catch (error) {
      const guardada = await copia.match(e.request, { ignoreSearch: true });
      if (guardada) return guardada;
      throw error;
    }
  })());
});
