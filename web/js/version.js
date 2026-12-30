// Al abrirse, el juego ya trae lo último. Pero instalado puede quedarse días abierto: al volver a él, y
// cada poco mientras se usa, se mira si se ha publicado otra versión y, si es así, se recarga.
// La partida no se toca.
import { $ } from './dom.js';
import { estado } from './estado.js';

// version.txt lo escribe cada publicación (.github/workflows/deploy.yml). Sin conexión llega la copia: la misma.
const publicada = () => fetch('version.txt', { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
const abierta = publicada();

const CADA = 60_000; // cada cuánto se mira con el juego en pantalla, en milisegundos
const QUIETO = 20_000; // solo se recarga si nadie lo ha tocado en este tiempo
let toque = -QUIETO;
document.addEventListener('pointerdown', () => { toque = performance.now(); });

async function mirar() {
  if (document.hidden) return;
  const [esta, ultima] = await Promise.all([abierta, publicada()]);
  // Con una mezcla a medias, una búsqueda o una ventana abierta, se deja para la próxima vez.
  const ocupado = performance.now() - toque < QUIETO || estado.mezcla.length === 1
    || $('filtros').elements.texto.value || document.querySelector('dialog[open]');
  if (esta && ultima && esta !== ultima && !ocupado) location.reload();
}

document.addEventListener('visibilitychange', mirar);
addEventListener('online', mirar); // al desbloquear el móvil, la red puede tardar en llegar
setInterval(mirar, CADA);
