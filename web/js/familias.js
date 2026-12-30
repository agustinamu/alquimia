// La ventana de familias: la colección de insignias y cuánto se lleva de cada una. Al tocar una, se ve sola en la lista.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { emblema, icono, tono } from './aspecto.js';
import { insignia } from './insignias.js';
import { filtros, verFamilia } from './lista.js';

function abrirFamilias() {
  const { partida } = estado;
  const { premiables } = partida;
  // Básicos no tiene insignia, porque ya viene completa: lleva solo su dibujo.
  const dibujo = (f) => (premiables.includes(f) ? insignia(f)
    : crear('span', { className: 'insignia sin-premio', aria: { hidden: true } }, f ? icono(emblema(f)) : '✦'));
  const cuadro = (f, { hallados, total }) => {
    const boton = crear('button', {
      type: 'button',
      className: `familia${hallados === total ? ' completa' : ''}`,
      style: `${f ? `${tono(f)}; ` : ''}--hecho: ${hallados / total}`,
      aria: { label: `${f || 'Todas las familias'}: ${hallados} de ${total} descubiertos${partida.insignias.has(f) ? ', insignia ganada' : ''}. Ver`, current: f === filtros.familia.value },
    },
    dibujo(f),
    crear('span', { textContent: f || 'Todas' }),
    crear('span', { className: 'fraccion', textContent: `${hallados}/${total}${hallados === total ? ' ✓' : ''}` }));
    boton.addEventListener('click', () => {
      $('familias').close();
      verFamilia(f);
    });
    return boton;
  };
  $('progreso').replaceChildren(
    cuadro('', { hallados: partida.hallados.size, total: partida.total }),
    ...[...partida.progreso()].map(([f, c]) => cuadro(f, c)));
  $('cuenta-insignias').textContent = `${partida.insignias.size} de ${premiables.length}`;
  $('familias').showModal();
}
$('abrir-familias').addEventListener('click', abrirFamilias);
