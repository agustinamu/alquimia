// La mesa: los tres huecos, que se mezclan solos, y el resultado.
import { $, crear } from './dom.js';
import { estado, guardar, ponerseAlDia } from './estado.js';
import { familiaDe, pieza, tono } from './aspecto.js';
import { despedir, entregar, insignia, revelar } from './insignias.js';
import { invitar } from './instalar.js';
import { empezarLista, filtros, marcarFichas, pintarListaSinMover, quitarBusqueda, verFamilia } from './lista.js';
import { pintarMarcador } from './marcador.js';

const HUECOS = 3;
const lista = new Intl.ListFormat('es');
let final = null; // lo que sale con lo que hay en la mesa: lo que devuelve combinar(), o null

/**
 * Añade un elemento. Con dos ya se mezclan solos; el tercero prueba los tres juntos y,
 * si no dan nada, empieza otra mezcla. Así no hay que decir si la mezcla es de 2 o de 3.
 */
function elegir(nombre) {
  estado.nuevos.delete(nombre);
  quitarBusqueda();
  const juntos = estado.mezcla.length < HUECOS ? [...estado.mezcla, nombre] : [nombre];
  ponerEnMesa(juntos);
  if (juntos.length === HUECOS && !final?.resultado) {
    ponerEnMesa([nombre]);
    $('aviso').textContent = `Los tres juntos no dan nada. Sigues con ${nombre}.`;
  }
}

/** Cambia lo que hay sobre la mesa por estos elementos y, si son 2 o 3, los mezcla. */
export function ponerEnMesa(nombres) {
  ponerseAlDia();
  estado.mezcla = nombres.filter((n) => estado.partida.hallados.has(n)); // otra ventana puede haber empezado de cero
  final = estado.mezcla.length >= 2 ? estado.partida.combinar(estado.mezcla) : null;
  if (final) guardar();
  pintarMesa();
  if (final?.nuevo) celebrar();
}

/** Lo que hay en la mesa, para reponerlo tras recargar. */
export const fotoMesa = () => ({ mezcla: estado.mezcla, final, nuevos: [...estado.nuevos] });

/** Si esa mezcla da todavía lo que dio. */
function sigueDando(mezcla, salen) {
  const da = estado.partida.resultados(mezcla);
  return !!salen && !salen.length === !da.length && salen.every((n) => da.includes(n));
}

/** Repone la mesa sin volver a mezclar. Si ha cambiado algo y ya no vale, se queda vacía. */
export function reponerMesa(foto) {
  const { hallados } = estado.partida;
  estado.nuevos = new Set(foto.nuevos.filter((n) => hallados.has(n)));
  const vale = foto.mezcla.every((n) => hallados.has(n))
    && (!foto.final || sigueDando(foto.mezcla, foto.final.salen));
  estado.mezcla = vale ? foto.mezcla : [];
  final = vale ? foto.final : null;
  pintarMesa();
}

// La partida ha cambiado en otra ventana (estado.js).
addEventListener('partida', () => {
  pintarMarcador();
  empezarLista();
  reponerMesa(fotoMesa());
});

addEventListener('guardado', () => { $('sin-guardar').hidden = !estado.sinGuardar; });

function celebrar() {
  for (const n of [...final.salen, ...final.trae]) estado.nuevos.add(n);
  navigator.vibrate?.([25, 60, 25]);
  if (estado.partida.completa) filtros.estado.value = 'todos';
  pintarMarcador();
  pintarListaSinMover();
  invitar();
  // Cada ventana se abre encima de la anterior: la del final, debajo de todas, es la última que se ve.
  if (estado.partida.completa && !estado.partida.esSecreto(final.resultado)) despedir();
  if (final.insignias.length) entregar(final.insignias);
  if (estado.partida.esSecreto(final.resultado)) revelar(final.resultado);
  if (final.salen.length > 1) presentar(final.salen, `Salen a la vez de ${estado.mezcla.join(' + ')}.`);
  if (final.trae.length) presentar(final.trae, `Aparecen al descubrir ${final.resultado}. Ya puedes mezclarlos.`);
}

/** Enseña de golpe varios elementos: los que salen a la vez o los que aparecen al descubrir otro. */
function presentar(nombres, texto) {
  $('llegada-titulo').textContent = `¡Has desbloqueado ${nombres.length} elementos!`;
  $('llegada-texto').textContent = texto;
  $('llegada-piezas').replaceChildren(...nombres.map((n, i) => {
    const p = pieza('span', n, { className: 'ficha' });
    p.style.setProperty('--turno', i);
    return p;
  }));
  $('llegada').showModal();
}

export function pintarMesa() {
  const { partida, mezcla } = estado;
  const piezas = [];
  for (let i = 0; i < HUECOS; i++) {
    const nombre = mezcla[i];
    piezas.push(nombre
      ? pieza('button', nombre, { type: 'button', className: 'hueco', datos: { quitar: i, nombre }, aria: { label: `Quitar ${nombre}` } })
      : crear('span', { className: 'hueco vacio' }));
  }
  piezas.push(crear('span', { className: 'signo', textContent: '=' }));
  if (final?.resultado) {
    piezas.push(pieza('button', final.resultado, {
      type: 'button',
      className: `hueco salida${final.nuevo ? ' nuevo' : ''}`,
      datos: { nombre: final.resultado },
      aria: { label: `Usar ${final.resultado} en otra mezcla` },
    }));
  } else {
    // Si la mezcla ya se conocía, la ✕ sale sin sacudida.
    piezas.push(crear('span', { className: `hueco salida vacio${final && !final.repetida ? ' fallo' : ''}`, textContent: final ? '✕' : '?' }));
  }
  $('huecos').replaceChildren(...piezas);
  marcarFichas();

  const nombres = lista.format(final?.salen ?? []);
  const varios = final?.salen.length > 1;
  let aviso = '';
  let premio = '';
  if (final?.nuevo && partida.esSecreto(final.resultado)) {
    aviso = `¡Has descubierto un secreto! ${final.resultado}`;
    premio = 'grande';
  } else if (partida.completa && (final?.nuevo || !mezcla.length)) {
    aviso = `¡Enhorabuena! Has descubierto los ${partida.avance('').total} elementos.`;
    premio = 'grande';
  } else if (final?.nuevo) {
    const familia = familiaDe(final.resultado);
    const { hallados, total } = partida.avance(familia);
    premio = hallados === total ? 'grande' : 'normal';
    aviso = hallados === total
      ? `¡${nombres}! Familia completa: ${familia} ${hallados}/${total}`
      : `¡Nuevo${varios ? 's' : ''}! ${nombres} · ${familia} ${hallados}/${total}`;
  }
  else if (final?.repetida) aviso = final.resultado ? `Ya la probaste: ${varios ? 'salen' : 'sale'} ${nombres}.` : 'Ya la probaste: no da nada.';
  else if (mezcla.length === 1 && $('lista').querySelector('.probada')) aviso = `En gris, lo que ya has probado con ${mezcla[0]}.`;
  else if (final) aviso = final.resultado ? (varios ? `Salen ${nombres}, que ya los tenías.` : `Sale ${nombres}, que ya lo tenías.`) : 'Juntos no dan nada.';
  $('aviso').textContent = aviso;
  $('mesa').classList.toggle('premio', premio !== '');
  $('mesa').classList.toggle('grande', premio === 'grande');
  $('abiertas').replaceChildren(...(final?.abre ? [cartel(final.abre)] : []));
}

/** El cartel de una familia recién abierta: sigue ahí hasta la próxima mezcla y, al tocarlo, la enseña. */
function cartel(familia) {
  const alPulsar = ({ currentTarget }) => {
    currentTarget.remove();
    verFamilia(familia);
  };
  return crear('button', { type: 'button', style: tono(familia), onclick: alPulsar },
    insignia(familia),
    crear('span', {}, crear('small', { textContent: '¡Nueva familia desbloqueada!' }), crear('strong', { textContent: familia })));
}

$('vaciar').addEventListener('click', () => ponerEnMesa([]));
$('huecos').addEventListener('click', ({ target }) => {
  const boton = target.closest('button');
  if (!boton) return;
  const { quitar, nombre } = boton.dataset; // el resultado no lleva `quitar`: al tocarlo, se usa
  ponerEnMesa(quitar ? estado.mezcla.toSpliced(Number(quitar), 1) : [nombre]);
});
$('lista').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-nombre]');
  if (ficha) elegir(ficha.dataset.nombre);
});
