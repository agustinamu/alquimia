// La ventana de familias: la colección de insignias y cuánto se lleva de cada una. Al tocar una, se ve sola en la lista.
import { $, crear, plural } from './dom.js';
import { estado } from './estado.js';
import { emblema, icono, tono } from './aspecto.js';
import { insignia } from './insignias.js';
import { filtros, verFamilia } from './lista.js';
import { PISTAS_POR_INSIGNIA, SECRETOS } from './reglas.js';

function abrirFamilias() {
  const { partida } = estado;
  const { premiables } = partida;
  // Básicos no tiene insignia, porque ya viene completa: lleva solo su dibujo.
  const dibujo = (f) => (premiables.includes(f) ? insignia(f)
    : crear('span', { className: 'insignia sin-premio', aria: { hidden: true } }, f ? icono(emblema(f)) : '✦'));
  const cuadro = (f, { hallados, total }) => crear('button', {
    type: 'button',
    className: `familia${hallados === total ? ' completa' : ''}`,
    style: `${f ? `${tono(f)}; ` : ''}--hecho: ${hallados / total}`,
    onclick: () => { $('familias').close(); verFamilia(f); },
    aria: { label: `${f || 'Todas las familias'}: ${hallados} de ${total} descubiertos${partida.insignias.has(f) ? ', insignia ganada' : ''}. Ver`, current: f === filtros.familia.value },
  },
  dibujo(f),
  crear('span', { textContent: f || 'Todas' }),
  crear('span', { className: 'fraccion', textContent: `${hallados}/${total}${hallados === total ? ' ✓' : ''}` }));
  // Los secretos solo salen si se ha encontrado alguno, y sin decir cuántos hay.
  const { secretos } = partida;
  const cuadroSecretos = () => crear('button', {
    type: 'button',
    className: 'familia',
    style: `${tono(SECRETOS)}; --hecho: 1`,
    onclick: () => { $('familias').close(); verFamilia(SECRETOS); },
    aria: { label: `Secretos: ${secretos.length} encontrados. Ver`, current: filtros.familia.value === SECRETOS },
  },
  crear('span', { className: 'insignia sin-premio', aria: { hidden: true } }, icono(secretos[0])),
  crear('span', { textContent: SECRETOS }),
  crear('span', { className: 'fraccion', textContent: secretos.length }));
  $('progreso').replaceChildren(
    cuadro('', partida.avance('')),
    ...[...partida.progreso()].map(([f, c]) => cuadro(f, c)),
    ...(secretos.length ? [cuadroSecretos()] : []));
  $('cuenta-insignias').textContent = `${partida.insignias.size} de ${premiables.length}`;
  $('pistas-insignia').textContent = plural(PISTAS_POR_INSIGNIA);
  $('familias').showModal();
}
$('abrir-familias').addEventListener('click', abrirFamilias);
