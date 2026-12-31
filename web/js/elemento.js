// La ventanita de un elemento: qué es, cómo se creó y cuánto puede dar aún. Sale al mantenerlo pulsado
// (o con el botón derecho).
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, icono, pieza, tonoDe } from './aspecto.js';

/** Cómo se creó; si esa receta ya no existe, cómo se crea ahora, salvo que lleve algo aún sin descubrir. */
function origen(nombre) {
  const { datos, partida } = estado;
  // Cada ingrediente abre su propia ventanita: se puede seguir el camino hasta los básicos.
  const paso = (n) => {
    const p = pieza('button', n, { type: 'button', className: 'ficha', datos: { nombre: n }, aria: { label: `Ver ${n}` } });
    p.append(crear('small', { textContent: 'Ver ›' }));
    return p;
  };
  const piezas = (con) => con.flatMap((n, i) => [...(i ? ['+'] : []), paso(n)]);
  const frase = (textContent) => crear('p', { textContent });
  if (datos.iniciales.includes(nombre)) return [frase('Lo tienes desde el principio.')];
  const con = partida.origen(nombre);
  if (con) return [...(con.length === 1 ? ['Apareció con'] : []), ...piezas(con)];
  const ahora = partida.recetaPosible(nombre);
  return ahora ? [frase('Con una mezcla que ha cambiado. Ahora se crea con:'), ...piezas(ahora)] : [frase('Con una mezcla que ya no existe.')];
}

function abrirElemento(nombre) {
  const { partida } = estado;
  const { ya, luego } = partida.porSalir(nombre);
  const incognitas = (cuantas, className) => Array.from({ length: cuantas }, () => crear('i', { className, textContent: '?' }));

  $('elemento-nombre').textContent = nombre;
  $('elemento-dibujo').style = tonoDe(nombre);
  $('elemento-dibujo').replaceChildren(icono(nombre));
  $('elemento-familia').textContent = familiaDe(nombre);
  $('elemento-frase').textContent = estado.datos.elementos.get(nombre).frase;
  $('elemento-origen').replaceChildren(...origen(nombre));
  $('elemento-cuantos').textContent = ya + luego ? `Puede dar ${ya + luego} ${ya + luego === 1 ? 'nuevo' : 'nuevos'}` : 'Ya no da nada nuevo';
  $('elemento-incognitas').replaceChildren(...incognitas(ya, ''), ...incognitas(luego, 'luego'));
  const quien = luego === 1 ? ['El de puntos necesita', 'Necesita'] : ['Los de puntos necesitan', 'Necesitan'];
  $('elemento-nota').textContent = luego ? `${quien[ya ? 0 : 1]} algo que aún no tienes.` : '';
  // Se abre con el dedo aún puesto: hasta el próximo toque, soltarlo fuera no debe cerrarla.
  $('elemento').setAttribute('closedby', 'closerequest');
  if ($('elemento').open) $('elemento').scrollTop = 0;
  else $('elemento').showModal();
}
$('elemento-origen').addEventListener('click', ({ target }) => {
  const paso = target.closest('button');
  if (!paso) return;
  abrirElemento(paso.dataset.nombre);
  $('elemento').querySelector('.cerrar').focus(); // el botón pulsado ya no está
});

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
