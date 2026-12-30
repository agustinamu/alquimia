// Las siluetas de lo que ya se puede descubrir: salen al final de la lista y en la ventana de pistas.
import { crear } from './dom.js';
import { estado } from './estado.js';
import { icono } from './aspecto.js';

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

export function fichaSilueta(s, i) {
  const nota = `Mezcla de ${s.con.length}${s.vistos ? ` · ${s.vistos} visto${s.vistos > 1 ? 's' : ''}` : ''}`;
  return crear('button', {
    type: 'button',
    className: 'ficha',
    datos: { silueta: s.resultado },
    aria: { label: `${s.nombre ? s.resultado : `Silueta ${i + 1}`}, ${nota}` },
  },
  icono(s.resultado, 'silueta'),
  // Un aro por ingrediente; relleno si ya se ha comprado.
  crear('span', { className: 'aros', aria: { hidden: true } }, ...s.con.map((_, j) => crear('i', { className: j < s.vistos ? 'visto' : '' }))),
  ...(s.nombre ? [s.resultado] : []),
  crear('small', { textContent: s.con.length }));
}
