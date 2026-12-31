// Con qué familias se juega, de las que recetas.txt marca como opcionales. Se pregunta al empezar una partida.
import { $, crear } from './dom.js';
import { estado, guardar, ponerseAlDia } from './estado.js';
import { emblema, icono } from './aspecto.js';

export function abrirSecciones() {
  const { datos, partida } = estado;
  $('casillas').replaceChildren(...datos.opcionales.map((f) => crear('label', {},
    crear('input', { type: 'checkbox', value: f, checked: !partida.sin?.includes(f) }),
    icono(emblema(f)),
    crear('strong', { textContent: f }))));
  $('secciones').returnValue = '';
  $('secciones').showModal();
}

$('secciones').addEventListener('close', () => {
  ponerseAlDia();
  const { partida } = estado;
  const antes = partida.sin ?? [];
  // Si se cierra sin aceptar, se queda como estaba.
  partida.sin = $('secciones').returnValue !== 'si' ? antes
    : [...$('casillas').querySelectorAll('input:not(:checked)')].map((c) => c.value);
  guardar();
  if (partida.sin.join() !== antes.join()) location.reload();
});
$('abrir-secciones').addEventListener('click', () => { $('ajustes').close(); abrirSecciones(); });
