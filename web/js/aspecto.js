// Cómo se ve cada elemento: su icono y el color de su familia.
import { crear } from './dom.js';
import { estado } from './estado.js';

// El color de cada familia (tono de oklch, de 0 a 360).
const TONOS = {
  'Básicos': 45, 'Clima y cielo': 240, 'Espacio': 280, 'Tierra y mar': 185, 'Materiales': 75, 'Ideas': 320,
  'Plantas': 145, 'Animales': 60, 'Personas': 350, 'Comida': 28, 'Objetos': 255, 'Lugares': 100,
  'Transporte': 215, 'Tecnología': 170, 'Mitos': 122, 'Fantasía': 300, 'Fiestas': 5,
};

export const familiaDe = (nombre) => estado.datos.elementos.get(nombre).familia;

// A una familia nueva sin color se le da uno según su posición; el ángulo áureo los separa entre sí.
export const tono = (familia) =>
  `--tono: ${TONOS[familia] ?? Math.round(estado.datos.familias.indexOf(familia) * 137.5) % 360}`;
export const tonoDe = (nombre) => tono(familiaDe(nombre));

export function icono(nombre, clase = '') {
  const { emoji } = estado.datos.elementos.get(nombre);
  return emoji.includes('.') // un archivo de iconos/propios/ en vez de un emoji
    ? crear('img', { className: `emoji ${clase}`, src: `iconos/propios/${emoji}`, alt: '' })
    : crear('span', { className: `emoji ${clase}`, textContent: emoji, aria: { hidden: true } });
}
