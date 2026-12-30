// La lista de elementos descubiertos, con su buscador y sus filtros.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, icono, tono, tonoDe } from './aspecto.js';

export const filtros = $('filtros').elements;

/** La ficha de un elemento en la lista, si se está viendo. */
const ficha = (nombre) => $('lista').querySelector(`[data-nombre="${CSS.escape(nombre)}"]`);

const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function pintarLista() {
  const { datos, partida, mezcla, nuevos } = estado;
  const texto = sinTildes(filtros.texto.value.trim());
  const cuales = filtros.estado.value;
  const orden = filtros.orden.value;

  let nombres = [...partida.hallados.keys()].filter((n) => {
    if (texto) return sinTildes(n).includes(texto); // buscar mira en todo, también en lo agotado
    if (filtros.familia.value && familiaDe(n) !== filtros.familia.value) return false;
    return cuales === 'todos' || partida.agotado(n) === (cuales === 'agotados');
  });
  if (orden === 'recientes') nombres.reverse();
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
    return crear('h2', { style: `${tono(f)}; --hecho: ${hallados / total}` }, `${f} `, crear('small', { textContent: `${hallados}/${total}` }));
  };

  const foco = document.activeElement?.dataset.nombre;
  if (!nombres.length) {
    const todos = crear('button', { type: 'button', className: 'boton', textContent: 'Ver todos' });
    todos.addEventListener('click', () => {
      filtros.texto.value = '';
      filtros.estado.value = 'todos';
      elegirFamilia('');
    });
    $('lista').replaceChildren(crear('div', { className: 'nada' },
      crear('p', { textContent: texto ? 'No tienes ningún elemento con ese nombre.' : 'Aquí no hay ningún elemento.' }), todos));
  } else if (orden === 'familia') {
    const grupos = Map.groupBy(nombres, familiaDe);
    $('lista').replaceChildren(...datos.familias.filter((f) => grupos.has(f)).map((f) =>
      crear('section', {}, titulo(f), rejilla(grupos.get(f)))));
  } else {
    $('lista').replaceChildren(rejilla(nombres));
  }
  if (foco) ficha(foco)?.focus({ preventScroll: true });
}

/** Repinta dejando quieta la primera ficha visible, para que nada salte bajo el dedo. */
export function pintarListaSinMover() {
  const arriba = document.querySelector('.buscador').getBoundingClientRect().bottom;
  const ancla = [...$('lista').querySelectorAll('.ficha')].find((f) => f.getBoundingClientRect().top >= arriba);
  const antes = ancla?.getBoundingClientRect().top;
  pintarLista();
  const ahora = ancla && ficha(ancla.dataset.nombre);
  if (ahora) scrollBy(0, ahora.getBoundingClientRect().top - antes);
}

export function pintarFamiliaElegida() {
  const { partida } = estado;
  const f = filtros.familia.value;
  const c = partida.progreso().get(f);
  $('elegir-familia').style = f ? tono(f) : '';
  $('elegir-familia').replaceChildren(f || 'Todas las familias', ...(f ? [' ', crear('small', { textContent: `${c.hallados}/${c.total}` })] : []));
  // Las cuentas de las pestañas son las de la familia elegida.
  const suyos = [...partida.hallados.keys()].filter((n) => !f || familiaDe(n) === f);
  const agotados = suyos.filter((n) => partida.agotado(n)).length;
  $('cuenta-utiles').textContent = suyos.length - agotados;
  $('cuenta-agotados').textContent = agotados;
  $('cuenta-todos').textContent = suyos.length;
}

/** Filtra la lista por una familia ('' para todas). */
export function elegirFamilia(f) {
  filtros.familia.value = f;
  pintarFamiliaElegida();
  pintarLista();
}

/** Marca en la lista lo que hay sobre la mesa y quita el «nuevo» de lo que ya se ha usado. */
export function marcarFichas() {
  for (const f of $('lista').querySelectorAll('.ficha')) {
    f.classList.toggle('en-mesa', estado.mezcla.includes(f.dataset.nombre));
    f.classList.toggle('reciente', estado.nuevos.has(f.dataset.nombre));
  }
}

$('filtros').addEventListener('input', pintarLista);
filtros.texto.addEventListener('input', pintarLista);
