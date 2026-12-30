// Cómo se ve cada elemento: su icono y el color de su familia.
import { crear } from './dom.js';
import { estado } from './estado.js';

// De cada familia, su color (tono de oklch, de 0 a 360) y el elemento que sale en su insignia.
export const FAMILIAS = {
  'Básicos': { tono: 45, emblema: 'Fuego' },
  'Clima y cielo': { tono: 240, emblema: 'Arcoíris' },
  'Espacio': { tono: 280, emblema: 'Planeta' },
  'Tierra y mar': { tono: 185, emblema: 'Volcán' },
  'Materiales': { tono: 75, emblema: 'Diamante' },
  'Ideas': { tono: 320, emblema: 'Amor' },
  'Plantas': { tono: 145, emblema: 'Girasol' },
  'Animales': { tono: 60, emblema: 'León' },
  'Personas': { tono: 350, emblema: 'Rey' },
  'Comida': { tono: 28, emblema: 'Pizza' },
  'Objetos': { tono: 255, emblema: 'Espada' },
  'Lugares': { tono: 100, emblema: 'Castillo' },
  'Transporte': { tono: 215, emblema: 'Cohete' },
  'Tecnología': { tono: 170, emblema: 'Robot' },
  'Mitos': { tono: 122, emblema: 'Dragón' },
  'Fantasía': { tono: 300, emblema: 'Mago' },
  'Fiestas': { tono: 5, emblema: 'Fiesta' },
};

export const familiaDe = (nombre) => estado.datos.elementos.get(nombre).familia;

// A una familia nueva sin color se le da uno según su posición; el ángulo áureo los separa entre sí.
export const tono = (familia) =>
  `--tono: ${FAMILIAS[familia]?.tono ?? Math.round(estado.datos.familias.indexOf(familia) * 137.5) % 360}`;
export const tonoDe = (nombre) => tono(familiaDe(nombre));

/** El elemento que representa a una familia; si no se ha elegido, el primero. */
export const emblema = (familia) => FAMILIAS[familia]?.emblema
  ?? [...estado.datos.elementos.values()].find((e) => e.familia === familia).nombre;

export function icono(nombre, clase = '') {
  const { emoji } = estado.datos.elementos.get(nombre);
  return emoji.includes('.') // un archivo de iconos/propios/ en vez de un emoji
    ? crear('img', { className: `emoji ${clase}`, src: `iconos/propios/${emoji}`, alt: '' })
    : crear('span', { className: `emoji ${clase}`, textContent: emoji, aria: { hidden: true } });
}

/** Un elemento con su dibujo, su nombre y el color de su familia. */
export const pieza = (etiqueta, nombre, props) => crear(etiqueta, { style: tonoDe(nombre), ...props }, icono(nombre), nombre);
