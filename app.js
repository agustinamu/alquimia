import { leerRecetas, Partida, DIFICULTADES } from './juego.js';

const GUARDADO = 'alquimia:partida';
const HUECOS = 3;
const $ = (id) => document.getElementById(id);

/** Crea un elemento HTML. El texto siempre entra como texto, nunca como HTML. */
function crear(etiqueta, props = {}, ...hijos) {
  const { datos = {}, aria = {}, ...resto } = props;
  const e = Object.assign(document.createElement(etiqueta), resto);
  Object.assign(e.dataset, datos);
  for (const [k, v] of Object.entries(aria)) e.setAttribute(`aria-${k}`, v);
  e.append(...hijos);
  return e;
}
const plural = (n) => `${n} ${n === 1 ? 'pista' : 'pistas'}`;

let datos;
let partida;
let mezcla = []; // nombres en los huecos
let final = null; // { resultado, nuevo } desde que se pulsa Mezclar hasta el siguiente toque
const nuevos = new Set(); // descubiertos en esta sesión que aún no se han usado
let objetivo = null; // silueta elegida en el diálogo de pistas

const filtros = $('filtros').elements;
// El color de cada familia (tono de oklch, de 0 a 360).
const TONOS = {
  'Básicos': 45, 'Clima y cielo': 240, 'Espacio': 280, 'Tierra y mar': 185, 'Materiales': 75, 'Ideas': 320,
  'Plantas': 145, 'Animales': 60, 'Personas': 350, 'Comida': 28, 'Objetos': 255, 'Lugares': 100,
  'Transporte': 215, 'Tecnología': 170, 'Fantasía': 300, 'Fiestas': 5,
};
// A una familia nueva sin color se le da uno según su posición; el ángulo áureo los separa entre sí.
const tono = (familia) =>
  `--tono: ${TONOS[familia] ?? Math.round(datos.familias.indexOf(familia) * 137.5) % 360}`;
const tonoDe = (nombre) => tono(datos.elementos.get(nombre).familia);
const emoji = (nombre) => datos.elementos.get(nombre).emoji;
const icono = (nombre, clase = '') => {
  const e = emoji(nombre);
  return e.includes('.') // un archivo de iconos/propios/ en vez de un emoji
    ? crear('img', { className: `emoji ${clase}`, src: `iconos/propios/${e}`, alt: '' })
    : crear('span', { className: `emoji ${clase}`, textContent: e, aria: { hidden: true } });
};

function guardar() {
  localStorage.setItem(GUARDADO, JSON.stringify(partida.exportar()));
}

// --- Mezcla ---------------------------------------------------------------

function elegir(nombre) {
  if (final?.resultado) mezcla = []; // tras un acierto se empieza otra; tras un fallo se sigue con esta
  final = null;
  if (mezcla.length === HUECOS) mezcla.pop(); // llena: se cambia el último
  mezcla.push(nombre);
  nuevos.delete(nombre);
  $('lista').querySelector(`[data-nombre="${CSS.escape(nombre)}"]`)?.classList.remove('reciente');
  pintarMezcla();
  if (filtros.texto.value) { filtros.texto.value = ''; pintarLista(); }
}

function mezclar() {
  if (mezcla.length < 2 || partida.conocida(mezcla)) return;
  final = partida.combinar(mezcla);
  guardar();
  if (final.nuevo) {
    nuevos.add(final.resultado);
    navigator.vibrate?.([25, 60, 25]);
  }
  pintarMezcla();
  if (!final.nuevo) return;
  if (partida.completa) filtros.estado.value = 'todos';
  pintarMarcador();
  sinMoverLaLista(pintarLista);
}

function pintarMezcla() {
  const sabido = final ?? (mezcla.length >= 2 ? partida.conocida(mezcla) : null);
  const piezas = [];
  for (let i = 0; i < HUECOS; i++) {
    const nombre = mezcla[i];
    piezas.push(nombre
      ? crear('button', { type: 'button', className: 'hueco', style: tonoDe(nombre), datos: { quitar: i }, aria: { label: `Quitar ${nombre}` } }, icono(nombre), nombre)
      : crear('span', { className: 'hueco vacio' }));
  }
  piezas.push(crear('span', { className: 'signo', textContent: '=' }));
  if (sabido?.resultado) {
    piezas.push(crear('button', {
      type: 'button',
      className: `hueco salida${final?.nuevo ? ' nuevo' : ''}`,
      style: tonoDe(sabido.resultado),
      datos: { usar: sabido.resultado },
      aria: { label: `Usar ${sabido.resultado} en otra mezcla` },
    }, icono(sabido.resultado), sabido.resultado));
  } else {
    // «fallo» solo al pulsar Mezclar: si la mezcla ya se conocía, la ✕ sale sin sacudida.
    piezas.push(crear('span', { className: `hueco salida vacio${final ? ' fallo' : ''}`, textContent: sabido ? '✕' : '?' }));
  }
  $('huecos').replaceChildren(...piezas);
  for (const f of $('lista').querySelectorAll('.ficha')) f.classList.toggle('en-mesa', mezcla.includes(f.dataset.nombre));
  // aria-disabled y no disabled, para no perder el foco del teclado al pulsar.
  $('mezclar').setAttribute('aria-disabled', mezcla.length < 2 || !!sabido);

  let aviso = 'Pon 2 o 3 elementos y pulsa Mezclar.';
  let premio = '';
  if (partida.completa && (final?.nuevo || !mezcla.length)) {
    aviso = `¡Enhorabuena! Has descubierto los ${partida.total} elementos.`;
    premio = 'grande';
  } else if (final?.nuevo) {
    const { familia } = datos.elementos.get(final.resultado);
    const { hallados, total } = partida.progreso().get(familia);
    premio = hallados === total ? 'grande' : 'normal';
    aviso = hallados === total
      ? `¡${final.resultado}! Familia completa: ${familia} ${hallados}/${total}`
      : `¡Nuevo! ${final.resultado} · ${familia} ${hallados}/${total}`;
  }
  else if (final?.resultado) aviso = `Sale ${final.resultado}, que ya lo tenías.`;
  else if (final) aviso = 'Esa mezcla no da nada.';
  else if (sabido) aviso = sabido.resultado ? `Ya la probaste: sale ${sabido.resultado}.` : 'Ya la probaste: no da nada.';
  $('aviso').textContent = aviso;
  $('mesa').dataset.premio = premio;
}

$('mezclar').addEventListener('click', mezclar);
$('vaciar').addEventListener('click', () => {
  mezcla = [];
  final = null;
  pintarMezcla();
});
$('huecos').addEventListener('click', ({ target }) => {
  const boton = target.closest('button');
  if (!boton) return;
  if (boton.dataset.usar) {
    mezcla = [boton.dataset.usar];
  } else {
    mezcla.splice(Number(boton.dataset.quitar), 1);
  }
  final = null;
  pintarMezcla();
});

// --- Lista ----------------------------------------------------------------

const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function pintarLista() {
  const texto = sinTildes(filtros.texto.value.trim());
  const estado = filtros.estado.value;
  const orden = filtros.orden.value;

  let nombres = [...partida.hallados.keys()].filter((n) => {
    if (texto) return sinTildes(n).includes(texto); // buscar mira en todo, también en lo agotado
    if (filtros.familia.value && datos.elementos.get(n).familia !== filtros.familia.value) return false;
    return estado === 'todos' || partida.agotado(n) === (estado === 'agotados');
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
    const grupos = Map.groupBy(nombres, (n) => datos.elementos.get(n).familia);
    $('lista').replaceChildren(...datos.familias.filter((f) => grupos.has(f)).map((f) =>
      crear('section', {}, titulo(f), rejilla(grupos.get(f)))));
  } else {
    $('lista').replaceChildren(rejilla(nombres));
  }
  if (foco) $('lista').querySelector(`[data-nombre="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}

/** Repinta dejando quieta la primera ficha visible, para que nada salte bajo el dedo. */
function sinMoverLaLista(repintar) {
  const arriba = document.querySelector('.buscador').getBoundingClientRect().bottom;
  const ancla = [...$('lista').querySelectorAll('.ficha')].find((f) => f.getBoundingClientRect().top >= arriba);
  const antes = ancla?.getBoundingClientRect().top;
  repintar();
  const ahora = ancla && $('lista').querySelector(`[data-nombre="${CSS.escape(ancla.dataset.nombre)}"]`);
  if (ahora) scrollBy(0, ahora.getBoundingClientRect().top - antes);
}

function pintarMarcador() {
  $('marcador').textContent = `${partida.hallados.size}/${partida.total}`;
  $('barra').style.setProperty('--hecho', partida.hallados.size / partida.total);
  pintarSaldo();
  pintarFamiliaElegida();
}

function pintarSaldo() {
  const antes = $('saldo').textContent;
  $('saldo').textContent = partida.pistas;
  // Un pequeño salto cuando se gana una pista.
  if (antes && partida.pistas > Number(antes) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('saldo').animate({ scale: [1.7, 1] }, 350);
  }
}

function pintarFamiliaElegida() {
  const f = filtros.familia.value;
  const c = partida.progreso().get(f);
  $('elegir-familia').style = f ? tono(f) : '';
  $('elegir-familia').replaceChildren(f || 'Todas las familias', ...(f ? [' ', crear('small', { textContent: `${c.hallados}/${c.total}` })] : []));
  // Las cuentas de las pestañas son las de la familia elegida.
  const suyos = [...partida.hallados.keys()].filter((n) => !f || datos.elementos.get(n).familia === f);
  const agotados = suyos.filter((n) => partida.agotado(n)).length;
  $('cuenta-utiles').textContent = suyos.length - agotados;
  $('cuenta-agotados').textContent = agotados;
  $('cuenta-todos').textContent = suyos.length;
}

/** Filtra la lista por una familia ('' para todas). */
function elegirFamilia(f) {
  filtros.familia.value = f;
  pintarFamiliaElegida();
  pintarLista();
}

$('lista').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-nombre]');
  if (ficha) elegir(ficha.dataset.nombre);
});
$('filtros').addEventListener('input', pintarLista);
filtros.texto.addEventListener('input', pintarLista);
$('filtros').addEventListener('submit', (e) => { // Intro en el buscador elige el primero
  e.preventDefault();
  const primero = filtros.texto.value.trim() && $('lista').querySelector('.ficha');
  if (primero) elegir(primero.dataset.nombre);
});

// --- Familias -------------------------------------------------------------

function abrirFamilias() {
  const fila = (f, { hallados, total }) => {
    const boton = crear('button', {
      type: 'button',
      className: `familia${hallados === total ? ' completa' : ''}`,
      style: `${f ? `${tono(f)}; ` : ''}--hecho: ${hallados / total}`,
      aria: { label: `${f || 'Todas las familias'}: ${hallados} de ${total} descubiertos. Ver`, current: f === filtros.familia.value },
    },
    crear('span', { textContent: f || 'Todas las familias' }),
    crear('span', { className: 'fraccion', textContent: `${hallados}/${total}${hallados === total ? ' ✓' : ''}` }));
    boton.addEventListener('click', () => {
      filtros.texto.value = '';
      // Si lo que hay de esa familia no entra en el filtro actual, se enseña todo.
      const visible = (n) => filtros.estado.value === 'todos' || partida.agotado(n) === (filtros.estado.value === 'agotados');
      if (![...partida.hallados.keys()].some((n) => (!f || datos.elementos.get(n).familia === f) && visible(n))) filtros.estado.value = 'todos';
      $('familias').close();
      elegirFamilia(f);
    });
    return boton;
  };
  $('progreso').replaceChildren(
    fila('', { hallados: partida.hallados.size, total: partida.total }),
    ...[...partida.progreso()].map(([f, c]) => fila(f, c)));
  $('familias').showModal();
}
$('abrir-familias').addEventListener('click', abrirFamilias);
$('elegir-familia').addEventListener('click', abrirFamilias);

// --- Pistas ---------------------------------------------------------------

function pintarPistas() {
  // Primero las que ya tienen pistas compradas. El resto, por el nombre al revés: un orden estable
  // en el que no se nota nada (el del archivo pondría juntas las de la misma familia).
  const alReves = (s) => [...s.resultado].reverse().join('');
  const tienePistas = (s) => s.vistos > 0 || s.nombre;
  const lista = partida.siluetas().sort((a, b) =>
    tienePistas(b) - tienePistas(a) || (alReves(a) < alReves(b) ? -1 : 1));
  pintarSaldo();
  $('saldo-dialogo').textContent = plural(partida.pistas);

  $('siluetas').replaceChildren(...lista.map((s, i) => {
    const nota = `Mezcla de ${s.con.length}${s.vistos ? ` · ${s.vistos} visto${s.vistos > 1 ? 's' : ''}` : ''}`;
    const boton = crear('button', {
      type: 'button',
      className: `ficha${tienePistas(s) ? ' con-pistas' : ''}`,
      aria: {
        pressed: s.resultado === objetivo,
        label: `${s.nombre ? s.resultado : `Silueta ${i + 1}`}, ${nota}`,
      },
    },
    icono(s.resultado, 'silueta'),
    // Un aro por ingrediente; relleno si ya se ha comprado.
    crear('span', { className: 'aros', aria: { hidden: true } }, ...s.con.map((_, j) => crear('i', { className: j < s.vistos ? 'visto' : '' }))),
    ...(s.nombre ? [s.resultado] : []),
    crear('small', { textContent: nota }));
    boton.addEventListener('click', () => {
      objetivo = s.resultado;
      pintarPistas();
      $('siluetas').children[i].focus({ preventScroll: true });
    });
    return boton;
  }));

  const s = lista.find((x) => x.resultado === objetivo);
  $('detalle').className = s ? 'pizarra' : '';
  $('detalle').replaceChildren(...(s ? detalle(s) : [crear('p', {
    textContent: lista.length
      ? `Con lo que tienes ya puedes hacer ${lista.length === 1 ? 'este elemento' : `estos ${lista.length} elementos`}. Elige una silueta para comprar pistas sobre ella.`
      : 'No queda nada por descubrir.',
  })]));
}

function detalle(s) {
  const familia = partida.reglas.familiaVisible ? datos.elementos.get(s.resultado).familia : null;
  const comprar = (que, texto) => {
    const b = crear('button', { type: 'button', className: 'boton', textContent: `${texto} · 1 pista`, disabled: partida.pistas < 1 });
    b.addEventListener('click', () => {
      partida.comprar(s.resultado, que);
      guardar();
      pintarPistas();
      $('detalle').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    });
    return b;
  };
  const probar = crear('button', { type: 'button', className: 'boton principal', textContent: 'Probar' });
  probar.addEventListener('click', () => {
    final = null;
    mezcla = s.con.slice(0, s.vistos);
    $('pistas').close();
    pintarMezcla();
  });

  return [
    crear('div', { className: 'huecos' },
      ...s.con.map((n, i) => (i < s.vistos
        ? crear('span', { className: 'hueco', style: tonoDe(n) }, icono(n), n)
        : crear('span', { className: 'hueco vacio', textContent: '?' }))),
      crear('span', { className: 'signo', textContent: '=' }),
      crear('span', { className: 'hueco salida' }, icono(s.resultado, 'silueta'), s.nombre ? s.resultado : '¿?')),
    ...(familia ? [crear('p', { textContent: `Familia: ${familia}` })] : []),
    crear('div', { className: 'acciones' },
      ...(s.vistos < s.con.length ? [comprar('ingrediente', 'Ver un ingrediente')] : []),
      ...(s.nombre ? [] : [comprar('nombre', 'Ver el nombre')]),
      ...(s.vistos ? [probar] : [])),
  ];
}

$('abrir-pistas').addEventListener('click', () => {
  objetivo = null;
  pintarPistas();
  $('pistas').showModal();
});

// --- Ajustes --------------------------------------------------------------

function pintarAjustes() {
  $('dificultades').replaceChildren($('dificultades').firstElementChild, ...Object.entries(DIFICULTADES).map(([id, d]) => {
    const ritmo = `${plural(d.gana)} ${d.cada === 1 ? 'por descubrimiento' : `cada ${d.cada} descubrimientos`}`;
    return crear('label', {},
      crear('input', { type: 'radio', name: 'dificultad', value: id, checked: id === partida.dificultad }),
      crear('span', {}, crear('strong', { textContent: d.nombre }),
        crear('small', { textContent: `Empiezas con ${d.inicio} y ganas ${ritmo}.${d.familiaVisible ? ' Las siluetas dicen su familia.' : ''}` })));
  }));
}
$('dificultades').addEventListener('change', ({ target }) => {
  // Si aún no se ha jugado nada, se reparte también el saldo inicial de esa dificultad.
  if (!partida.aciertos && !partida.compradas.size) partida = new Partida(datos, { dificultad: target.value });
  else partida.dificultad = target.value;
  guardar();
  pintarMarcador();
});
$('abrir-ajustes').addEventListener('click', () => { pintarAjustes(); $('ajustes').showModal(); });
$('abrir-reinicio').addEventListener('click', () => { $('ajustes').close(); $('reinicio').showModal(); });
$('reinicio').addEventListener('close', () => {
  const respuesta = $('reinicio').returnValue;
  $('reinicio').returnValue = '';
  if (respuesta !== 'si') return;
  partida = new Partida(datos, { dificultad: partida.dificultad });
  mezcla = [];
  final = null;
  nuevos.clear();
  filtros.estado.value = 'utiles';
  guardar();
  pintarTodo();
});

// --- Arranque -------------------------------------------------------------

function pintarTodo() {
  pintarMezcla();
  pintarMarcador();
  pintarLista();
}

try {
  const respuesta = await fetch('recetas.txt');
  if (!respuesta.ok) throw new Error(`No se pudo leer recetas.txt (${respuesta.status})`);
  datos = leerRecetas(await respuesta.text());
  partida = new Partida(datos, { guardado: JSON.parse(localStorage.getItem(GUARDADO)) });
  if (partida.completa) filtros.estado.value = 'todos';
  pintarTodo();
} catch (error) {
  $('lista').replaceChildren(crear('pre', { className: 'error', textContent: error.message }));
  throw error;
}

navigator.storage?.persist?.(); // que el navegador no borre la partida por falta de espacio
navigator.serviceWorker?.register('sw.js');
