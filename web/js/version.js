// El juego se abre desde su copia (sw.js). Mientras está en pantalla se mira cada poco si se ha publicado otra
// versión: se baja aparte y, cuando está entera, se recarga y se deja todo como estaba.
import { estado } from './estado.js';
import { filtros, pintarLista } from './lista.js';
import { fotoMesa, reponerMesa } from './mesa.js';

const CADA = 20_000; // milisegundos
const FOTO = 'alquimia:foto';

const trabajador = navigator.serviceWorker; // no lo hay sin https
const registro = trabajador?.register('sw.js');
let conCopia = Boolean(trabajador?.controller); // en la primera visita aún no hay copia
let otra = false; // hay otra versión esperando
let dedos = 0; // los que tocan la pantalla

trabajador?.addEventListener('controllerchange', () => {
  otra = conCopia;
  conCopia = true;
  recargar();
});

async function mirar() {
  if (document.hidden) return;
  try {
    await (await registro)?.update();
  } catch { /* sin conexión, o una publicación a medias: ya se mirará otra vez */ }
}

/** Recarga si hay otra versión; con un dedo puesto, escribiendo o con una ventana abierta, espera a que se acabe; sin poder guardar, no recarga. */
function recargar() {
  if (!otra || estado.sinGuardar || dedos || document.activeElement === filtros.texto || document.querySelector('dialog[open]')) return;
  sessionStorage.setItem(FOTO, JSON.stringify({
    ...fotoMesa(), texto: filtros.texto.value, cuales: filtros.estado.value, alto: scrollY,
  }));
  location.reload();
}

/** Tras recargar por otra versión, deja la pantalla como estaba. */
export function retomar() {
  const foto = JSON.parse(sessionStorage.getItem(FOTO));
  sessionStorage.removeItem(FOTO);
  if (!foto) return;
  reponerMesa(foto);
  filtros.texto.value = foto.texto;
  if (!estado.partida.completa) filtros.estado.value = foto.cuales;
  pintarLista();
  scrollTo(0, foto.alto);
}

document.addEventListener('visibilitychange', mirar);
addEventListener('online', mirar); // al desbloquear el móvil, la red puede tardar en llegar
setInterval(mirar, CADA);

// Lo que hacía esperar se ha acabado. Se deja un momento para que antes actúe el toque o el cierre.
const enseguida = () => setTimeout(recargar, 300);
for (const toque of ['touchstart', 'touchend', 'touchcancel']) {
  addEventListener(toque, (e) => { dedos = e.touches.length; enseguida(); }, { passive: true });
}
addEventListener('close', enseguida, true); // no sube desde la ventana: se oye al bajar
filtros.texto.addEventListener('blur', enseguida);
