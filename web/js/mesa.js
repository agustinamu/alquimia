// La mesa: los tres huecos, que se mezclan solos, y el resultado.
import { $, crear } from './dom.js';
import { estado, guardar } from './estado.js';
import { familiaDe, icono, tono, tonoDe } from './aspecto.js';
import { entregar, insignia } from './insignias.js';
import { filtros, marcarFichas, pintarFiltro, pintarLista, pintarListaSinMover, verFamilia } from './lista.js';
import { pintarMarcador } from './marcador.js';

const HUECOS = 3;
let final = null; // lo que sale con lo que hay en la mesa: { resultado, nuevo, insignia, abre, repetida }

/**
 * Añade un elemento. Con dos ya se mezclan solos; el tercero prueba los tres juntos y,
 * si no dan nada, empieza otra mezcla. Así no hay que decir si la mezcla es de 2 o de 3.
 */
function elegir(nombre) {
  estado.nuevos.delete(nombre);
  if (filtros.texto.value) { filtros.texto.value = ''; pintarLista(); }
  const juntos = estado.mezcla.length < HUECOS ? [...estado.mezcla, nombre] : [nombre];
  ponerEnMesa(juntos);
  if (juntos.length === HUECOS && !final.resultado) {
    ponerEnMesa([nombre]);
    $('aviso').textContent = `Los tres juntos no dan nada. Sigues con ${nombre}.`;
  }
}

/** Cambia lo que hay sobre la mesa por estos elementos y, si son 2 o 3, los mezcla. */
export function ponerEnMesa(nombres) {
  estado.mezcla = nombres;
  final = nombres.length >= 2 ? mezclar(nombres) : null;
  pintarMesa();
  if (final?.nuevo) celebrar();
}

function mezclar(nombres) {
  const conocida = estado.partida.conocida(nombres);
  if (conocida) return { ...conocida, repetida: true };
  const salida = estado.partida.combinar(nombres);
  guardar();
  return salida;
}

function celebrar() {
  estado.nuevos.add(final.resultado);
  navigator.vibrate?.([25, 60, 25]);
  if (estado.partida.completa) filtros.estado.value = 'todos';
  pintarMarcador();
  pintarFiltro();
  pintarListaSinMover();
  if (final.insignia) entregar(final.insignia);
}

export function pintarMesa() {
  const { partida, mezcla } = estado;
  const piezas = [];
  for (let i = 0; i < HUECOS; i++) {
    const nombre = mezcla[i];
    piezas.push(nombre
      ? crear('button', { type: 'button', className: 'hueco', style: tonoDe(nombre), datos: { quitar: i, nombre }, aria: { label: `Quitar ${nombre}` } }, icono(nombre), nombre)
      : crear('span', { className: 'hueco vacio' }));
  }
  piezas.push(crear('span', { className: 'signo', textContent: '=' }));
  if (final?.resultado) {
    piezas.push(crear('button', {
      type: 'button',
      className: `hueco salida${final.nuevo ? ' nuevo' : ''}`,
      style: tonoDe(final.resultado),
      datos: { usar: final.resultado, nombre: final.resultado },
      aria: { label: `Usar ${final.resultado} en otra mezcla` },
    }, icono(final.resultado), final.resultado));
  } else {
    // Si la mezcla ya se conocía, la ✕ sale sin sacudida.
    piezas.push(crear('span', { className: `hueco salida vacio${final && !final.repetida ? ' fallo' : ''}`, textContent: final ? '✕' : '?' }));
  }
  $('huecos').replaceChildren(...piezas);
  marcarFichas();

  let aviso = '';
  let premio = '';
  if (partida.completa && (final?.nuevo || !mezcla.length)) {
    aviso = `¡Enhorabuena! Has descubierto los ${partida.total} elementos.`;
    premio = 'grande';
  } else if (final?.nuevo) {
    const familia = familiaDe(final.resultado);
    const { hallados, total } = partida.progreso().get(familia);
    premio = hallados === total ? 'grande' : 'normal';
    aviso = hallados === total
      ? `¡${final.resultado}! Familia completa: ${familia} ${hallados}/${total}`
      : `¡Nuevo! ${final.resultado} · ${familia} ${hallados}/${total}`;
  }
  else if (final?.repetida) aviso = final.resultado ? `Ya la probaste: sale ${final.resultado}.` : 'Ya la probaste: no da nada.';
  else if (final) aviso = final.resultado ? `Sale ${final.resultado}, que ya lo tenías.` : 'Juntos no dan nada.';
  $('aviso').textContent = aviso;
  $('mesa').dataset.premio = premio;
  $('abiertas').replaceChildren(...(final?.abre ?? []).map(cartel));
}

/** El cartel de una familia recién abierta: sigue ahí hasta la próxima mezcla y, al tocarlo, la enseña. */
function cartel(familia) {
  const boton = crear('button', { type: 'button', style: tono(familia) },
    insignia(familia),
    crear('span', {}, crear('small', { textContent: '¡Nueva familia desbloqueada!' }), crear('strong', { textContent: familia })));
  boton.addEventListener('click', () => {
    boton.remove();
    verFamilia(familia);
  });
  return boton;
}

$('vaciar').addEventListener('click', () => ponerEnMesa([]));
$('huecos').addEventListener('click', ({ target }) => {
  const boton = target.closest('button');
  if (!boton) return;
  const { usar, quitar } = boton.dataset;
  ponerEnMesa(usar ? [usar] : estado.mezcla.toSpliced(Number(quitar), 1));
});
$('lista').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-nombre]');
  if (ficha) elegir(ficha.dataset.nombre);
});
$('filtros').addEventListener('submit', (e) => { // Intro en el buscador elige el primero
  e.preventDefault();
  const primero = filtros.texto.value.trim() && $('lista').querySelector('.ficha');
  if (primero) elegir(primero.dataset.nombre);
});
