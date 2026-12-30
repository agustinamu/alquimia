// El panel de familias: cuánto se lleva descubierto de cada una, y elegir cuál ver.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { tono } from './aspecto.js';
import { insignia } from './insignias.js';
import { elegirFamilia, filtros } from './lista.js';

function abrirFamilias() {
  const { partida } = estado;
  const { premiables } = partida;
  const fila = (f, { hallados, total }) => {
    const boton = crear('button', {
      type: 'button',
      className: `familia${hallados === total ? ' completa' : ''}`,
      style: `${f ? `${tono(f)}; ` : ''}--hecho: ${hallados / total}`,
      aria: { label: `${f || 'Todas las familias'}: ${hallados} de ${total} descubiertos${partida.insignias.has(f) ? ', insignia ganada' : ''}. Ver`, current: f === filtros.familia.value },
    },
    ...(premiables.includes(f) ? [insignia(f)] : []),
    crear('span', { textContent: f || 'Todas las familias' }),
    crear('span', { className: 'fraccion', textContent: `${hallados}/${total}${hallados === total ? ' ✓' : ''}` }));
    boton.addEventListener('click', () => {
      filtros.texto.value = '';
      filtros.estado.value = f || partida.completa ? 'todos' : 'utiles'; // de una familia se enseña todo lo que se tiene
      $('familias').close();
      elegirFamilia(f);
    });
    return boton;
  };
  $('progreso').replaceChildren(
    fila('', { hallados: partida.hallados.size, total: partida.total }),
    ...[...partida.progreso()].map(([f, c]) => fila(f, c)));
  $('cuenta-insignias').textContent = `${partida.insignias.size} de ${premiables.length}`;
  $('familias').showModal();
}
$('abrir-familias').addEventListener('click', abrirFamilias);
$('elegir-familia').addEventListener('click', abrirFamilias);
