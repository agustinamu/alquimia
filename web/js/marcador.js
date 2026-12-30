// Las cifras que están siempre a la vista: lo descubierto y las pistas que quedan.
import { $ } from './dom.js';
import { estado } from './estado.js';

export function pintarMarcador() {
  const { partida } = estado;
  $('marcador').textContent = `${partida.hallados.size}/${partida.total}`;
  $('barra').style.setProperty('--hecho', partida.hallados.size / partida.total);
  pintarSaldo();
}

export function pintarSaldo() {
  const { pistas } = estado.partida;
  const antes = $('saldo').textContent;
  $('saldo').textContent = pistas;
  // Un pequeño salto cuando se gana una pista.
  if (antes && pistas > Number(antes) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('saldo').animate({ scale: [1.7, 1] }, 350);
  }
}
