// Arranque: carga la partida, pinta la pantalla y prepara el uso sin conexión.
import { $, crear } from './dom.js';
import { cargar, estado } from './estado.js';
import { filtros, pintarFamiliaElegida, pintarLista } from './lista.js';
import { pintarMarcador } from './marcador.js';
import { pintarMesa } from './mesa.js';
import './familias.js';
import './pistas.js';
import './ajustes.js';

try {
  await cargar();
  filtros.estado.value = estado.partida.completa ? 'todos' : 'utiles';
  pintarMesa();
  pintarMarcador();
  pintarFamiliaElegida();
  pintarLista();
} catch (error) {
  $('lista').replaceChildren(crear('pre', { className: 'error', textContent: error.message }));
  throw error;
}

navigator.storage?.persist?.(); // que el navegador no borre la partida por falta de espacio
navigator.serviceWorker?.register('sw.js');
