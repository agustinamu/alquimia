// Arranque: carga la partida, pinta la pantalla y prepara el uso sin conexión.
import { $, crear } from './dom.js';
import { cargar } from './estado.js';
import { filtrar } from './lista.js';
import { pintarMarcador } from './marcador.js';
import { pintarMesa } from './mesa.js';
import { ajustarSiluetas } from './siluetas.js';
import './familias.js';
import './pistas.js';
import './elemento.js';
import './ajustes.js';

try {
  await cargar();
  ajustarSiluetas();
  pintarMesa();
  pintarMarcador();
  filtrar('', 'todos');
} catch (error) {
  $('lista').replaceChildren(crear('pre', { className: 'error', textContent: error.message }));
  throw error;
}

navigator.storage?.persist?.(); // que el navegador no borre la partida por falta de espacio
navigator.serviceWorker?.register('sw.js');
