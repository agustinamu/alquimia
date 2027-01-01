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

/** Celebra las insignias recién ganadas, una detrás de otra. */
export function entregar([familia, ...resto]) {
  const { hallados, total } = estado.partida.avance(familia);
  $('premio-insignia').style = tono(familia);
  $('premio-insignia').replaceChildren(insignia(familia));
  $('premio-titulo').textContent = `¡Insignia de ${familia}!`;
  $('premio-texto').textContent = `Familia completa: ${hallados} de ${total}. Ganas ${plural(PISTAS_POR_INSIGNIA)}.`;
  $('premio').classList.remove('secreto');
  $('premio').showModal();
  if (resto.length) $('premio').addEventListener('close', () => entregar(resto), { once: true });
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

/** Celebra que se ha descubierto todo. Aquí sí se insinúa que puede quedar algún secreto, sin decir cuántos. */
export function despedir() {
  const { partida } = estado;
  $('final-texto').textContent = `Has descubierto los ${partida.avance('').total} elementos.`;
  $('final-insignias').replaceChildren(...partida.premiables.map((f, i) => {
    const medalla = insignia(f);
    medalla.style.setProperty('--turno', i);
    return medalla;
  }));
  $('final-secretos').textContent = partida.quedanSecretos ? 'Aunque dicen que aún queda algún secreto escondido…' : 'Y no queda ni un secreto escondido.';
  $('final-temas').hidden = !partida.sin?.length;
  $('final').showModal();
}

$('ver-secretos').addEventListener('click', () => verFamilia(SECRETOS));
