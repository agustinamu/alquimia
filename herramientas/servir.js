// Servidor para desarrollar: sirve web/ en la red de casa y recarga los navegadores abiertos al cambiar algo.
// La recarga se añade aquí, al servir la página: en web/ no hay nada de esto.
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Las pruebas sirven otra carpeta, ya preparada para publicar: esa va tal cual, sin la recarga.
const { CARPETA } = process.env;
const WEB = CARPETA ?? fileURLToPath(new URL('../web/', import.meta.url));
const PUERTO = Number(process.env.PUERTO ?? 8080);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

let version = Date.now(); // cambia al arrancar y con cada cambio en web/
let espera;
watch(WEB, { recursive: true }, () => {
  clearTimeout(espera); // varios archivos guardados a la vez son una sola recarga
  espera = setTimeout(() => { version = Date.now(); }, 200);
});

// La página pregunta cada poco en vez de quedarse conectada: un navegador solo admite 6 conexiones
// a la vez con el mismo servidor y, con varias pestañas abiertas, las siguientes no cargaban.
const recarga = () => `<script>
  setInterval(async () => {
    if (document.hidden) return; // en segundo plano no gasta batería
    const version = await fetch('/version').then((r) => r.text()).catch(() => null); // null: servidor parado
    if (version && version !== '${version}') location.reload();
  }, 1500);
</script>`;

createServer(async (peticion, respuesta) => {
  try {
    const ruta = decodeURIComponent(new URL(peticion.url, 'http://local').pathname);
    if (ruta === '/version') {
      respuesta.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      return respuesta.end(String(version));
    }
    const archivo = join(WEB, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    if (!archivo.startsWith(WEB) || archivo.includes(`${sep}.`)) throw new Error('fuera de web/');
    let cuerpo = await readFile(archivo);
    if (extname(archivo) === '.html' && !CARPETA) cuerpo = cuerpo.toString().replace('</body>', `${recarga()}\n</body>`);
    // no-cache: el navegador pregunta siempre, para no mezclar archivos viejos y nuevos.
    respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    respuesta.end(cuerpo);
  } catch {
    respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end('No existe');
  }
}).listen(PUERTO, () => console.log(`Alquimia en http://localhost:${PUERTO}`));
