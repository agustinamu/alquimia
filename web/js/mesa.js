// La mesa: los tres huecos, el botón Mezclar y el resultado.
import { $, crear } from './dom.js';
import { estado, guardar } from './estado.js';
import { familiaDe, icono, tonoDe } from './aspecto.js';
import { entregar } from './insignias.js';
import { filtros, marcarFichas, pintarFamiliaElegida, pintarLista, pintarListaSinMover } from './lista.js';
import { pintarMarcador } from './marcador.js';

const HUECOS = 3;
let final = null; // { resultado, nuevo, insignia } desde que se pulsa Mezclar hasta el siguiente toque

function elegir(nombre) {
  // Tras un acierto se empieza otra; tras un fallo se sigue con esta. Si está llena, se cambia el último.
  const actual = final?.resultado ? [] : estado.mezcla;
  estado.nuevos.delete(nombre);
  ponerEnMesa([...actual.slice(0, HUECOS - 1), nombre]);
  if (filtros.texto.value) { filtros.texto.value = ''; pintarLista(); }
}

/** Cambia lo que hay sobre la mesa por estos elementos. */
export function ponerEnMesa(nombres) {
  estado.mezcla = nombres;
  final = null;
  pintarMesa();
}

function mezclar() {
  const { partida, mezcla, nuevos } = estado;
  if (mezcla.length < 2 || partida.conocida(mezcla)) return;
  final = partida.combinar(mezcla);
  guardar();
  if (final.nuevo) {
    nuevos.add(final.resultado);
    navigator.vibrate?.([25, 60, 25]);
  }
  pintarMesa();
  if (!final.nuevo) return;
  if (partida.completa) filtros.estado.value = 'todos';
  pintarMarcador();
  pintarFamiliaElegida();
  pintarListaSinMover();
  if (final.insignia) entregar(final.insignia);
}

export function pintarMesa() {
  const { partida, mezcla } = estado;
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
  marcarFichas();
  // aria-disabled y no disabled, para no perder el foco del teclado al pulsar.
  $('mezclar').setAttribute('aria-disabled', mezcla.length < 2 || !!sabido);

  let aviso = 'Pon 2 o 3 elementos y pulsa Mezclar.';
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
  else if (final?.resultado) aviso = `Sale ${final.resultado}, que ya lo tenías.`;
  else if (final) aviso = 'Esa mezcla no da nada.';
  else if (sabido) aviso = sabido.resultado ? `Ya la probaste: sale ${sabido.resultado}.` : 'Ya la probaste: no da nada.';
  $('aviso').textContent = aviso;
  $('mesa').dataset.premio = premio;
}

$('mezclar').addEventListener('click', mezclar);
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
