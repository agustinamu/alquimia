// La lista de elementos descubiertos, con su buscador y sus filtros.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, icono, tono, tonoDe } from './aspecto.js';
import { orden, ponerOrden } from './preferencias.js';
import { fichaSilueta, siluetas } from './siluetas.js';

export const filtros = $('filtros').elements;
filtros.orden.value = orden();

/** La ficha de un elemento en la lista, si se está viendo. */
const ficha = (nombre) => $('lista').querySelector(`[data-nombre="${CSS.escape(nombre)}"]`);

const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function pintarLista() {
  const { datos, partida, mezcla, nuevos } = estado;
  const texto = sinTildes(filtros.texto.value.trim());
  const cuales = filtros.estado.value;
  const enOrden = filtros.orden.value;

  let nombres = [...partida.hallados.keys()].filter((n) => {
    if (texto) return sinTildes(n).includes(texto); // buscar mira en todo, también en lo agotado
    if (filtros.familia.value && familiaDe(n) !== filtros.familia.value) return false;
    return cuales === 'todos' || partida.agotado(n) === (cuales === 'agotados');
  });
  if (enOrden === 'recientes') nombres.reverse();
  else nombres.sort((a, b) => a.localeCompare(b, 'es'));

  const rejilla = (lista) => crear('div', { className: 'rejilla' }, ...lista.map((n) =>
    crear('button', {
      type: 'button',
      className: `ficha${partida.agotado(n) ? ' agotada' : ''}${nuevos.has(n) ? ' reciente' : ''}${mezcla.includes(n) ? ' en-mesa' : ''}`,
      style: tonoDe(n),
      datos: { nombre: n },
    }, icono(n), n)));

  const progreso = partida.progreso();
  const titulo = (f) => {
    const { hallados, total } = progreso.get(f);
    const nombre = f === filtros.familia.value ? f
      : crear('button', { type: 'button', textContent: f, datos: { familia: f }, aria: { label: `Ver solo ${f}` } });
    return crear('h2', { style: `${tono(f)}; --hecho: ${hallados / total}` }, nombre, ' ', crear('small', { textContent: `${hallados}/${total}` }));
  };

  const foco = document.activeElement?.dataset.nombre;
  if (!nombres.length && !texto && filtros.familia.value && cuales === 'todos') {
    // Una familia recién abierta: aún no se tiene nada, pero debajo salen sus siluetas.
    $('lista').replaceChildren(crear('section', {}, titulo(filtros.familia.value)));
  } else if (!nombres.length) {
    const todos = crear('button', { type: 'button', className: 'boton', textContent: 'Ver todos' });
    todos.addEventListener('click', () => filtrar('', 'todos'));
    $('lista').replaceChildren(crear('div', { className: 'nada' },
      crear('p', { textContent: texto ? 'No tienes ningún elemento con ese nombre.' : 'Aquí no tienes ningún elemento.' }), todos));
  } else if (enOrden === 'familia') {
    const grupos = Map.groupBy(nombres, familiaDe);
    $('lista').replaceChildren(...datos.familias.filter((f) => grupos.has(f)).map((f) =>
      crear('section', {}, titulo(f), rejilla(grupos.get(f)))));
  } else {
    $('lista').replaceChildren(rejilla(nombres));
  }
  if (!texto && cuales !== 'agotados') $('lista').append(...porDescubrir(filtros.familia.value));
  if (foco) ficha(foco)?.focus({ preventScroll: true });
}

/** Al final de la lista, las siluetas de lo que ya se puede descubrir (de una familia, o de todas). */
function porDescubrir(familia) {
  const { hallados, total } = estado.partida.progreso().get(familia) ?? { hallados: estado.partida.hallados.size, total: estado.partida.total };
  if (hallados === total) return [];
  const lista = siluetas().filter((s) => !familia || familiaDe(s.resultado) === familia);
  return [crear('section', {},
    crear('h2', {}, 'Por descubrir ', crear('small', { textContent: lista.length })),
    lista.length
      ? crear('div', { className: 'rejilla siluetas' }, ...lista.map(fichaSilueta))
      : crear('p', { className: 'nota', textContent: `Quedan ${total - hallados} en esta familia, pero aún te falta algún ingrediente.` }))];
}

/** Repinta dejando quieta la primera ficha visible, para que nada salte bajo el dedo. */
export function pintarListaSinMover() {
  const arriba = $('barra').getBoundingClientRect().bottom;
  const fichas = () => [...$('lista').querySelectorAll('.ficha')];
  const alto = (f) => f.getBoundingClientRect().top;
  const cual = (f) => f.dataset.nombre ?? `silueta ${f.dataset.silueta}`;
  const antes = new Map(fichas().filter((f) => alto(f) >= arriba).map((f) => [cual(f), alto(f)]));
  pintarLista();
  const sigue = new Map(fichas().map((f) => [cual(f), f]));
  const ancla = [...antes.keys()].find((c) => sigue.has(c)); // una silueta recién descubierta ya no está
  if (ancla) scrollBy(0, alto(sigue.get(ancla)) - antes.get(ancla));
}

/** Lo que se enseña si no se filtra: lo pendiente, o todo cuando ya no queda nada. */
const sinFiltro = () => (estado.partida.completa ? 'todos' : 'utiles');
const NOMBRES = { utiles: 'Pendientes', agotados: 'Agotados', todos: 'Todos' };

/** Pone al día las cuentas del filtro (las de la familia elegida) y el botón para quitarlo. */
export function pintarFiltro() {
  const { partida } = estado;
  const f = filtros.familia.value;
  const cuales = filtros.estado.value;
  const suyos = [...partida.hallados.keys()].filter((n) => !f || familiaDe(n) === f);
  const agotados = suyos.filter((n) => partida.agotado(n)).length;
  $('cuenta-utiles').textContent = suyos.length - agotados;
  $('cuenta-agotados').textContent = agotados;
  $('cuenta-todos').textContent = suyos.length;

  // De una familia se enseña todo, así que solo se dice si se ha elegido otra cosa.
  const activo = [f, cuales !== (f ? 'todos' : sinFiltro()) && NOMBRES[cuales]].filter(Boolean).join(' · ');
  $('quitar-filtro').hidden = !activo;
  $('abrir-filtros').classList.toggle('activo', Boolean(activo));
  $('abrir-filtros').setAttribute('aria-label', activo ? `Filtros, activo: ${activo}` : 'Filtros');
  $('quitar-filtro').style = f ? tono(f) : '';
  $('quitar-filtro').textContent = `${activo} ✕`;
  $('quitar-filtro').setAttribute('aria-label', `Quitar el filtro: ${activo}`);
}

/** Filtra la lista por una familia ('' para todas) y, si se dice, por estado. */
export function filtrar(familia, cuales = familia ? 'todos' : sinFiltro()) {
  filtros.texto.value = '';
  filtros.familia.value = familia;
  filtros.estado.value = cuales;
  pintarFiltro();
  pintarLista();
}

/** Enseña solo una familia: todo lo que se tiene de ella, salvo que se hayan pedido los agotados. */
export function verFamilia(familia) {
  filtrar(familia, filtros.estado.value === 'agotados' ? 'agotados' : undefined);
  scrollTo(0, 0);
}

/** Marca en la lista lo que hay sobre la mesa y quita el «nuevo» de lo que ya se ha usado. */
export function marcarFichas() {
  for (const f of $('lista').querySelectorAll('.ficha')) {
    f.classList.toggle('en-mesa', estado.mezcla.includes(f.dataset.nombre));
    f.classList.toggle('reciente', estado.nuevos.has(f.dataset.nombre));
  }
}

$('abrir-filtros').addEventListener('click', () => $('ventana-filtros').showModal());
$('filtros').addEventListener('input', () => { ponerOrden(filtros.orden.value); pintarFiltro(); pintarLista(); });
filtros.texto.addEventListener('input', pintarLista);
$('lista').addEventListener('click', ({ target }) => {
  const titulo = target.closest('[data-familia]');
  if (!titulo) return;
  verFamilia(titulo.dataset.familia);
  $('quitar-filtro').focus({ preventScroll: true });
});
$('quitar-filtro').addEventListener('click', () => {
  const familia = filtros.familia.value;
  filtrar('');
  // Se vuelve a la altura de la familia que se estaba viendo.
  $('lista').querySelector(`[data-familia="${CSS.escape(familia)}"]`)?.closest('h2').scrollIntoView();
});
