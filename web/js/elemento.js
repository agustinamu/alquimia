// La ventanita de un elemento: qué es, cómo se creó y cuánto puede dar aún. Sale al mantenerlo pulsado
// (o con el botón derecho).
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, icono, pieza, tonoDe } from './aspecto.js';

function abrirElemento(nombre) {
  const { partida } = estado;
  const con = partida.origen(nombre);
  const { ya, luego } = partida.porSalir(nombre);
  const incognitas = (cuantas, className) => Array.from({ length: cuantas }, () => crear('i', { className, textContent: '?' }));

  $('elemento-nombre').textContent = nombre;
  $('elemento-dibujo').style = tonoDe(nombre);
  $('elemento-dibujo').replaceChildren(icono(nombre));
  $('elemento-familia').textContent = familiaDe(nombre);
  $('elemento-origen').replaceChildren(...(con
    ? [...(con.length === 1 ? ['Apareció con'] : []), ...con.flatMap((n, i) => [...(i ? ['+'] : []), pieza('span', n, { className: 'ficha' })])]
    : [crear('p', { textContent: estado.datos.iniciales.includes(nombre) ? 'Lo tienes desde el principio.' : 'Con una mezcla que ya no existe.' })]));
  $('elemento-cuantos').textContent = ya + luego ? `Puede dar ${ya + luego} ${ya + luego === 1 ? 'nuevo' : 'nuevos'}` : 'Ya no da nada nuevo';
  $('elemento-incognitas').replaceChildren(...incognitas(ya, ''), ...incognitas(luego, 'luego'));
  $('elemento-nota').textContent = !luego ? '' : `${ya ? 'Los de puntos necesitan' : 'Necesitan'} algo que aún no tienes.`;
  // Se abre con el dedo aún puesto: hasta el próximo toque, soltarlo fuera no debe cerrarla.
  $('elemento').setAttribute('closedby', 'closerequest');
  $('elemento').showModal();
}

// La pulsación larga se mide aquí porque no todos los navegadores avisan de ella con `contextmenu`.
const LARGA = 450; // milisegundos
let espera = 0;
let larga = false; // el dedo sigue puesto tras abrir la ventanita: al soltarlo no debe contar como toque

document.addEventListener('pointerdown', ({ target, pointerType }) => {
  clearTimeout(espera);
  larga = false;
  $('elemento').setAttribute('closedby', 'any');
  const pieza = target.closest('[data-nombre]');
  if (!pieza || pointerType === 'mouse') return;
  espera = setTimeout(() => {
    larga = true;
    abrirElemento(pieza.dataset.nombre);
  }, LARGA);
});
// Al deslizar la lista, el navegador cancela el puntero.
for (const fin of ['pointerup', 'pointercancel']) document.addEventListener(fin, () => clearTimeout(espera));
document.addEventListener('click', (e) => {
  if (!larga || e.pointerType === '') return; // sin puntero: es el teclado
  larga = false;
  e.preventDefault();
  e.stopPropagation();
}, { capture: true });
document.addEventListener('contextmenu', (e) => {
  const pieza = e.target.closest('[data-nombre]');
  if (!pieza && !larga) return;
  e.preventDefault();
  clearTimeout(espera);
  if (!pieza || $('elemento').open) return;
  larga = e.pointerType === 'touch';
  abrirElemento(pieza.dataset.nombre);
});
