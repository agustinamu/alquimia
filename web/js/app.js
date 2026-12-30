// Arranque: carga la partida, pinta la pantalla y prepara el uso sin conexión.
import { $, crear } from './dom.js';
import { cargar, estado } from './estado.js';
import { invitar } from './instalar.js';
import { filtrar } from './lista.js';
import { pintarMarcador } from './marcador.js';
import { pintarMesa } from './mesa.js';
import { abrirSecciones } from './secciones.js';
import './familias.js';
import './pistas.js';
import './elemento.js';
import './ajustes.js';
import './version.js';

try {
  await cargar();
  pintarMesa();
  pintarMarcador();
  filtrar('', 'utiles');
  invitar();
  if (!estado.partida.sin) abrirSecciones(); // partida nueva
} catch (error) {
  $('lista').replaceChildren(crear('pre', { className: 'error', textContent: error.message }));
  throw error;
}

navigator.storage?.persist?.(); // que el navegador no borre la partida por falta de espacio
navigator.serviceWorker?.register('sw.js');
