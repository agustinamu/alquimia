// Cómo se ve cada elemento: su icono y el color de su familia.
import { crear } from './dom.js';
import { estado } from './estado.js';

// De cada familia, su color (tono de oklch, de 0 a 360) y el elemento que sale en su insignia.
export const FAMILIAS = {
  'Básicos': { tono: 45, emblema: 'Fuego' },
  'Clima': { tono: 240, emblema: 'Arcoíris' },
  'Cielo y espacio': { tono: 280, emblema: 'Saturno' },
  'Tierra y mar': { tono: 185, emblema: 'Volcán' },
  'Materiales': { tono: 75, emblema: 'Diamante' },
  'Ideas': { tono: 320, emblema: 'Amor' },
  'Plantas y hongos': { tono: 145, emblema: 'Girasol' },
  'Animales y microbios': { tono: 60, emblema: 'León' },
  'Prehistoria': { tono: 200, emblema: 'Tiranosaurio' },
  'Personas': { tono: 350, emblema: 'Astronauta' },
  'Comida': { tono: 28, emblema: 'Pizza' },
  'Objetos': { tono: 255, emblema: 'Reloj' },
  'Lugares': { tono: 100, emblema: 'Castillo' },
  'Transporte': { tono: 215, emblema: 'Cohete' },
  'Tecnología': { tono: 170, emblema: 'Robot' },
  'Mitos': { tono: 122, emblema: 'Fénix' },
  'Monstruos': { tono: 15, emblema: 'Dragón' },
  'Secretos': { tono: 300 },
  'Ingredientes': { tono: 335, emblema: 'Agua' }, // lo prestado de otros temas
};

// La de la partida: lo prestado de otros temas va en «Ingredientes».
export const familiaDe = (nombre) => estado.partida.datos.elementos.get(nombre).familia;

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
