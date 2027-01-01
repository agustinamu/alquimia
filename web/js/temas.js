// Con qué temas se juega, de los que recetas.txt reparte entre las familias. Se pregunta al empezar una partida.
import { $, crear } from './dom.js';
import { estado, guardar, ponerseAlDia } from './estado.js';
import { emblema, icono } from './aspecto.js';
import { INGREDIENTES, Partida } from './reglas.js';

const casillas = () => [...$('casillas').querySelectorAll('input')];
const sinMarcar = () => casillas().filter((c) => !c.checked).map((c) => c.value);

export function abrirTemas() {
  const { datos, partida } = estado;
  $('casillas').replaceChildren(...[...datos.temas].map(([tema, familias]) => crear('label', {},
    crear('input', { type: 'checkbox', value: tema, checked: !partida.sin?.includes(tema) }),
    crear('span', {},
      crear('strong', { textContent: tema }),
      ...(familias.length > 1 ? [crear('small', { textContent: familias.join(', ') })] : [])),
    crear('span', { className: 'emblemas' }, ...familias.slice(0, 2).map((f) => icono(emblema(f)))))));
  contar();
  $('elegir-temas').returnValue = '';
  $('elegir-temas').showModal();
}

/** Dice cuánto se va a jugar con lo marcado, y cuánto hay que pedir prestado a otros temas. */
function contar() {
  const sin = sinMarcar();
  const ninguno = sin.length === casillas().length;
  const p = new Partida(estado.datos, { sin });
  const { total } = p.avance('');
  const prestados = p.progreso().get(INGREDIENTES)?.total;
  $('temas-cuenta').textContent = ninguno ? 'Marca al menos un tema.'
    : !prestados ? `El juego entero: ${total} elementos.`
      : `${total} elementos por descubrir, con la ayuda de ${prestados} ingredientes de otros temas.`;
  $('elegir-temas').querySelector('[value="si"]').disabled = ninguno;
  $('temas-todos').textContent = sin.length ? 'Marcar todos' : 'Quitar todos';
}

$('casillas').addEventListener('change', contar);
$('temas-todos').addEventListener('click', () => {
  const marcar = sinMarcar().length > 0;
  for (const c of casillas()) c.checked = marcar;
  contar();
});
$('elegir-temas').addEventListener('close', () => {
  ponerseAlDia();
  const { partida } = estado;
  const antes = partida.sin ?? [];
  // Si se cierra sin aceptar, se queda como estaba.
  partida.sin = $('elegir-temas').returnValue === 'si' ? sinMarcar() : antes;
  if (guardar() && partida.sin.join() !== antes.join()) location.reload();
});
$('abrir-temas').addEventListener('click', () => { $('ajustes').close(); abrirTemas(); });
