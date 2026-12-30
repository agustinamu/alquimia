// Las insignias, una por familia completa, y la ventana que celebra una insignia o un secreto.
import { $, crear, plural } from './dom.js';
import { estado } from './estado.js';
import { emblema, icono, tono, tonoDe } from './aspecto.js';
import { verFamilia } from './lista.js';
import { PISTAS_POR_INSIGNIA, SECRETOS } from './reglas.js';

/** La medalla de una familia; si aún no se ha ganado, solo su hueco. */
export function insignia(familia) {
  const ganada = estado.partida.insignias.has(familia);
  return crear('span', { className: `insignia${ganada ? '' : ' por-ganar'}`, style: tono(familia), aria: { hidden: true } },
    ...(ganada ? [icono(emblema(familia))] : []));
}

/** Celebra una insignia recién ganada. */
export function entregar(familia) {
  const { hallados, total } = estado.partida.avance(familia);
  $('premio-insignia').style = tono(familia);
  $('premio-insignia').replaceChildren(insignia(familia));
  $('premio-titulo').textContent = `¡Insignia de ${familia}!`;
  $('premio-texto').textContent = `Familia completa: ${hallados} de ${total}. Ganas ${plural(PISTAS_POR_INSIGNIA)}.`;
  $('premio').classList.remove('secreto');
  $('premio').showModal();
}

/** Celebra un secreto recién encontrado. */
export function revelar(nombre) {
  $('premio-insignia').style = tonoDe(nombre);
  $('premio-insignia').replaceChildren(crear('span', { className: 'insignia', aria: { hidden: true } }, icono(nombre)));
  $('premio-titulo').textContent = '¡Sorpresa! Has descubierto un secreto';
  $('premio-texto').replaceChildren(crear('strong', { textContent: nombre }), estado.datos.elementos.get(nombre).frase);
  $('premio').classList.add('secreto');
  $('premio').showModal();
}

$('ver-secretos').addEventListener('click', () => verFamilia(SECRETOS));
