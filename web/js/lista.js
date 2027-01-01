// La lista de elementos descubiertos, con su buscador y sus filtros.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, pieza, tono } from './aspecto.js';
import { SECRETOS } from './reglas.js';
import { familiaVista, mostrar, orden, ponerFamiliaVista, ponerMostrar, ponerOrden } from './preferencias.js';
import { fichaSilueta, siluetas } from './siluetas.js';

export const filtros = $('filtros').elements;
filtros.orden.value = orden();

/** La ficha de un elemento en la lista, si se está viendo. */
const ficha = (nombre) => $('lista').querySelector(`[data-nombre="${CSS.escape(nombre)}"]`);

const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Pinta la lista y lo que depende de ella: las cuentas de los filtros y las marcas de las fichas. */
export function pintarLista() {
  const { partida } = estado;
  const { datos, utiles } = partida;
  const texto = sinTildes(filtros.texto.value.trim());
  const cuales = filtros.estado.value;
  const enOrden = filtros.orden.value;

  let nombres = [...partida.hallados.keys()].filter((n) => {
    if (texto) return sinTildes(n).includes(texto); // buscar mira en todo, también en lo agotado
    if (filtros.familia.value && familiaDe(n) !== filtros.familia.value) return false;
    return cuales === 'todos' || utiles.has(n) === (cuales === 'utiles');
  });
  if (enOrden === 'recientes') nombres.reverse();
  else nombres.sort((a, b) => a.localeCompare(b, 'es'));

  const rejilla = (lista) => crear('div', { className: 'rejilla' }, ...lista.map((n) =>
    pieza('button', n, { type: 'button', className: `ficha${utiles.has(n) ? '' : ' agotada'}`, datos: { nombre: n } })));

  const progreso = partida.progreso();
  const titulo = (f) => {
    // De los secretos no se dice cuántos hay.
    const { hallados, total } = progreso.get(f) ?? { hallados: partida.secretos.length };
    const nombre = f === filtros.familia.value ? f
      : crear('button', { type: 'button', textContent: f, datos: { familia: f }, aria: { label: `Ver solo ${f}` } });
    return crear('h2', { style: `${tono(f)}; --hecho: ${total ? hallados / total : 1}` }, nombre, ' ', crear('small', { textContent: total ? `${hallados}/${total}` : hallados }));
  };

  const foco = document.activeElement?.dataset.nombre;
  if (!nombres.length && !texto && filtros.familia.value && cuales !== 'agotados') {
    // Una familia sin abrir, o sin nada pendiente.
    $('lista').replaceChildren(crear('section', {}, titulo(filtros.familia.value)));
  } else if (!nombres.length) {
    const todos = crear('button', { type: 'button', className: 'boton', textContent: 'Ver todos', onclick: () => { ponerMostrar('todos'); filtrar(''); } });
    $('lista').replaceChildren(crear('div', { className: 'nada' },
      crear('p', { textContent: texto ? 'No tienes ningún elemento con ese nombre.' : 'Aquí no tienes ningún elemento.' }), todos));
  } else if (enOrden === 'familia') {
    const grupos = Map.groupBy(nombres, familiaDe);
    $('lista').replaceChildren(...[...datos.familias, SECRETOS].filter((f) => grupos.has(f)).map((f) =>
      crear('section', {}, titulo(f), rejilla(grupos.get(f)))));
  } else {
    $('lista').replaceChildren(rejilla(nombres));
  }
  if (!texto && cuales !== 'agotados') $('lista').append(...porDescubrir(filtros.familia.value));
  pintarFiltro();
  marcarFichas();
  if (foco) ficha(foco)?.focus({ preventScroll: true });
}

/** Al final de la lista, las siluetas de lo que ya se puede descubrir (de una familia, o de todas). */
function porDescubrir(familia) {
  if (familia === SECRETOS) return [];
  const { hallados, total } = estado.partida.avance(familia);
  if (hallados === total) return [];
  const falta = hallados
    ? `Quedan ${total - hallados} en esta familia, pero aún te falta algún ingrediente.`
    : 'Para empezar esta familia aún te falta algún ingrediente.';
  const lista = siluetas().filter((s) => !familia || familiaDe(s.resultado) === familia);
  return [crear('section', {},
    crear('h2', {}, 'Por descubrir ', crear('small', { textContent: lista.length })),
    lista.length
      ? crear('div', { className: 'rejilla siluetas' }, ...lista.map(fichaSilueta))
      : crear('p', { className: 'nota', textContent: falta }))];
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

// El embudo se colorea si no se ven los pendientes, que es como empieza el juego.
const NOMBRES = { todos: 'Todos', agotados: 'Agotados' };

/** Pone al día las cuentas del filtro (las de la familia elegida), el color del embudo y la etiqueta de la familia. */
function pintarFiltro() {
  const { hallados, utiles } = estado.partida;
  const f = filtros.familia.value;
  const suyos = [...hallados.keys()].filter((n) => !f || familiaDe(n) === f);
  const pendientes = suyos.filter((n) => utiles.has(n)).length;
  $('cuenta-utiles').textContent = pendientes;
  $('cuenta-agotados').textContent = suyos.length - pendientes;
  $('cuenta-todos').textContent = suyos.length;

  const activo = NOMBRES[filtros.estado.value];
  $('abrir-filtros').classList.toggle('activo', Boolean(activo));
  $('abrir-filtros').setAttribute('aria-label', activo ? `Filtros, activo: ${activo}` : 'Filtros');

  $('quitar-filtro').hidden = !f;
  $('quitar-filtro').style = f ? tono(f) : '';
  $('quitar-filtro').textContent = `${f} ✕`;
  $('quitar-filtro').setAttribute('aria-label', `Dejar de ver solo ${f}`);
}

let volviendo = false; // se ha pedido al navegador volver atrás y aún no lo ha hecho

/** Ver una familia es un paso en el historial: así «atrás» vuelve a todas en vez de salir del juego. */
function apuntar(familia) {
  if (volviendo) return; // se apunta al llegar
  const habia = history.state?.familia;
  if (familia && habia) history.replaceState({ familia }, '');
  else if (familia) {
    history.scrollRestoration = 'manual'; // la altura la pone verTodas()
    history.pushState({ familia }, '');
  } else if (habia) {
    volviendo = true;
    history.back();
  }
}

/** Filtra la lista por una familia ('' para todas) y por estado: el elegido en los filtros, si no se dice otro. */
function filtrar(familia, cuales = mostrar()) {
  ponerFamiliaVista(familia);
  apuntar(familia);
  filtros.texto.value = '';
  filtros.familia.value = familia;
  filtros.estado.value = cuales;
  pintarLista();
}

/** Al abrir el juego: como se dejó. Con todo descubierto ya no hay pendientes, así que se ve todo. */
export function empezarLista() {
  filtrar(siVale(familiaVista()), estado.partida.completa ? 'todos' : undefined);
}

/** La familia, o '' si ya no se puede ver: puede ser de un tema que se ha quitado. */
function siVale(familia) {
  const { datos, secretos } = estado.partida;
  return (familia === SECRETOS ? secretos.length : datos.familias.includes(familia)) ? familia : '';
}

export function quitarBusqueda() {
  if (!filtros.texto.value) return;
  filtros.texto.value = '';
  pintarLista();
}

/** Enseña solo una familia, desde arriba; entera si en ella no queda nada pendiente. */
export function verFamilia(familia) {
  const { hallados, utiles } = estado.partida;
  const suyos = [...hallados.keys()].filter((n) => familiaDe(n) === familia);
  filtrar(familia, suyos.length && !suyos.some((n) => utiles.has(n)) ? 'todos' : undefined);
  scrollTo(0, 0);
}

/** Marca en la lista lo que hay sobre la mesa y lo que ya se ha probado con ello, y quita el «nuevo» de lo ya usado. */
export function marcarFichas() {
  for (const f of $('lista').querySelectorAll('.ficha')) {
    const { nombre } = f.dataset;
    const probada = estado.partida.probada([...estado.mezcla, nombre]);
    f.classList.toggle('en-mesa', estado.mezcla.includes(nombre));
    f.classList.toggle('reciente', estado.nuevos.has(nombre));
    f.classList.toggle('probada', probada);
    f.ariaDescription = probada ? 'Ya probado' : null;
  }
}

$('abrir-filtros').addEventListener('click', () => $('ventana-filtros').showModal());
$('filtros').addEventListener('input', ({ target }) => {
  if (target.name === 'orden') ponerOrden(target.value);
  else if (target.name === 'estado') ponerMostrar(target.value);
  else return; // el buscador va aparte
  pintarLista();
});
$('filtros').addEventListener('submit', (e) => { // Intro en el buscador elige el primero
  e.preventDefault();
  if (filtros.texto.value.trim()) $('lista').querySelector('.ficha')?.click();
});
filtros.texto.addEventListener('input', pintarLista);
$('lista').addEventListener('click', ({ target }) => {
  const titulo = target.closest('[data-familia]');
  if (!titulo) return;
  verFamilia(titulo.dataset.familia);
  $('quitar-filtro').focus({ preventScroll: true });
});
/** Vuelve a todas las familias, a la altura de la que se estaba viendo. */
function verTodas() {
  const familia = filtros.familia.value;
  filtrar('');
  $('lista').querySelector(`[data-familia="${CSS.escape(familia)}"]`)?.closest('h2').scrollIntoView();
}
$('quitar-filtro').addEventListener('click', verTodas);
addEventListener('popstate', ({ state }) => {
  if (volviendo) {
    volviendo = false;
    apuntar(filtros.familia.value); // por si entretanto se ha elegido otra
  } else if (state?.familia) verFamilia(siVale(state.familia));
  else verTodas();
});
