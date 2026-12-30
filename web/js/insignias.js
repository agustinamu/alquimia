// Las insignias: una por familia completa, con el dibujo de un elemento suyo.
import { $, crear, plural } from './dom.js';
import { estado } from './estado.js';
import { emblema, icono, tono } from './aspecto.js';
import { PISTAS_POR_INSIGNIA } from './reglas.js';

/** La medalla de una familia; si aún no se ha ganado, solo su hueco. */
export function insignia(familia) {
  const ganada = estado.partida.insignias.has(familia);
  return crear('span', { className: `insignia${ganada ? '' : ' por-ganar'}`, style: tono(familia), aria: { hidden: true } },
    ...(ganada ? [icono(emblema(familia))] : []));
}

/** Celebra una insignia recién ganada. */
export function entregar(familia) {
  const { hallados, total } = estado.partida.progreso().get(familia);
  $('premio-insignia').style = tono(familia);
  $('premio-insignia').replaceChildren(insignia(familia));
  $('premio-titulo').textContent = `¡Insignia de ${familia}!`;
  $('premio-texto').textContent = `Familia completa: ${hallados} de ${total}. Ganas ${plural(PISTAS_POR_INSIGNIA)}.`;
  $('premio').showModal();
}
