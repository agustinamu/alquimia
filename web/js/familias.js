// El panel de familias: cuánto se lleva descubierto de cada una, y elegir cuál ver.
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { familiaDe, tono } from './aspecto.js';
import { elegirFamilia, filtros } from './lista.js';

function abrirFamilias() {
  const { partida } = estado;
  const fila = (f, { hallados, total }) => {
    const boton = crear('button', {
      type: 'button',
      className: `familia${hallados === total ? ' completa' : ''}`,
      style: `${f ? `${tono(f)}; ` : ''}--hecho: ${hallados / total}`,
      aria: { label: `${f || 'Todas las familias'}: ${hallados} de ${total} descubiertos. Ver`, current: f === filtros.familia.value },
    },
    crear('span', { textContent: f || 'Todas las familias' }),
    crear('span', { className: 'fraccion', textContent: `${hallados}/${total}${hallados === total ? ' ✓' : ''}` }));
    boton.addEventListener('click', () => {
      filtros.texto.value = '';
      // Si lo que hay de esa familia no entra en el filtro actual, se enseña todo.
      const visible = (n) => filtros.estado.value === 'todos' || partida.agotado(n) === (filtros.estado.value === 'agotados');
      if (![...partida.hallados.keys()].some((n) => (!f || familiaDe(n) === f) && visible(n))) filtros.estado.value = 'todos';
      $('familias').close();
      elegirFamilia(f);
    });
    return boton;
  };
  $('progreso').replaceChildren(
    fila('', { hallados: partida.hallados.size, total: partida.total }),
    ...[...partida.progreso()].map(([f, c]) => fila(f, c)));
  $('familias').showModal();
}
$('abrir-familias').addEventListener('click', abrirFamilias);
$('elegir-familia').addEventListener('click', abrirFamilias);
