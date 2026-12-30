// Las siluetas de lo que ya se puede descubrir: salen al final de la lista y en la ventana de pistas.
import { crear } from './dom.js';
import { estado } from './estado.js';
import { icono, tonoDe } from './aspecto.js';

const tienePistas = (s) => s.vistos > 0 || s.nombre;

/**
 * Primero las que ya tienen pistas compradas. El resto, por el nombre al revés: un orden estable
 * en el que no se nota nada (el del archivo pondría juntas las de la misma familia).
 */
export function siluetas() {
  const alReves = (s) => [...s.resultado].reverse().join('');
  return estado.partida.siluetas().sort((a, b) =>
    tienePistas(b) - tienePistas(a) || (alReves(a) < alReves(b) ? -1 : 1));
}

/** Lo que se ve depende de la dificultad: en fácil, algo del dibujo, y en medio, la sombra (base.css). */
export function ajustarSiluetas() {
  document.documentElement.dataset.dificultad = estado.partida.dificultad;
}

const dificil = () => estado.partida.dificultad === 'dificil';

/** En difícil solo se sabe su familia, por el color. */
export const colorSilueta = (s) => (dificil() ? tonoDe(s.resultado) : '');

/** La silueta o, en difícil, una «?». Con el nombre comprado, el dibujo entero. */
export function dibujoSilueta(s) {
  if (s.nombre) return icono(s.resultado);
  return dificil()
    ? crear('span', { className: 'incognita', textContent: '?', aria: { hidden: true } })
    : icono(s.resultado, 'silueta');
}

export function fichaSilueta(s, i) {
  const nota = `Mezcla de ${s.con.length}${s.vistos ? ` · ${s.vistos} visto${s.vistos > 1 ? 's' : ''}` : ''}`;
  return crear('button', {
    type: 'button',
    className: 'ficha',
    style: colorSilueta(s),
    datos: { silueta: s.resultado },
    aria: { label: `${s.nombre ? s.resultado : `Silueta ${i + 1}`}, ${nota}` },
  },
  dibujoSilueta(s),
  // Un aro por ingrediente, unidos con «+»; relleno si ya se ha comprado.
  crear('span', { className: 'aros', aria: { hidden: true } }, ...s.con.flatMap((_, j) => [
    ...(j ? ['+'] : []), crear('i', { className: j < s.vistos ? 'visto' : '' })])),
  ...(s.nombre ? [s.resultado] : []));
}
