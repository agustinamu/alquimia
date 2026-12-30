// Las cifras que están siempre a la vista: lo descubierto y las pistas que quedan.
import { $ } from './dom.js';
import { estado } from './estado.js';

export function pintarMarcador() {
  const { partida } = estado;
  const { hallados, total } = partida.avance('');
  $('marcador').textContent = `${hallados}/${total}`;
  $('barra').style.setProperty('--hecho', hallados / total);

  const { pistas } = partida;
  const antes = $('saldo').textContent;
  $('saldo').textContent = pistas;
  // Un pequeño salto cuando se ganan pistas.
  if (antes && pistas > Number(antes) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('saldo').animate({ scale: [1.7, 1] }, 350);
  }
}
