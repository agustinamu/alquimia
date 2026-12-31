// Los ajustes: dificultad, pistas, aspecto y empezar de cero.
import { $, crear, plural } from './dom.js';
import { empezarDeCero, estado, guardar, ponerseAlDia } from './estado.js';
import { pintarLista } from './lista.js';
import { ponerFamiliaVista, ponerMostrar, ponerPreguntar, ponerTema, preguntar, tema } from './preferencias.js';
import { DIFICULTADES } from './reglas.js';

function pintarAjustes() {
  $('dificultades').replaceChildren($('dificultades').firstElementChild, ...Object.entries(DIFICULTADES).map(([id, d]) => {
    const ritmo = `${plural(d.gana)} ${d.cada === 1 ? 'por descubrimiento' : `cada ${d.cada} descubrimientos`}`;
    return crear('label', {},
      crear('input', { type: 'radio', name: 'dificultad', value: id, checked: id === estado.partida.dificultad }),
      crear('span', {}, crear('strong', { textContent: d.nombre }),
        crear('small', { textContent: `Ganas ${ritmo}.` })));
  }));
  $('preguntar').checked = preguntar();
  $('temas').querySelector(`[value="${tema()}"]`).checked = true;
}
$('dificultades').addEventListener('change', ({ target }) => {
  ponerseAlDia();
  estado.partida.dificultad = target.value;
  guardar();
  pintarLista();
});
$('preguntar').addEventListener('change', ({ target }) => ponerPreguntar(target.checked));
$('temas').addEventListener('change', ({ target }) => ponerTema(target.value));
$('abrir-ajustes').addEventListener('click', () => { pintarAjustes(); $('ajustes').showModal(); });
$('abrir-reinicio').addEventListener('click', () => { $('ajustes').close(); $('reinicio').showModal(); });
$('reinicio').addEventListener('close', () => {
  if ($('reinicio').returnValue !== 'si') return;
  empezarDeCero();
  ponerFamiliaVista('');
  ponerMostrar('utiles');
  location.reload();
});
