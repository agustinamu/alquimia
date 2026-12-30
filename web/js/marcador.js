// La cifra que está siempre a la vista: lo descubierto.
import { $ } from './dom.js';
import { estado } from './estado.js';

export function pintarMarcador() {
  const { partida } = estado;
  $('marcador').textContent = `${partida.hallados.size}/${partida.total}`;
  $('barra').style.setProperty('--hecho', partida.hallados.size / partida.total);
}
