// Arranque: carga la partida, pinta la pantalla y prepara el uso sin conexión.
import { $, crear } from './dom.js';
import { cargar, estado } from './estado.js';
import { invitar } from './instalar.js';
import { empezarLista } from './lista.js';
import { pintarMarcador } from './marcador.js';
import { pintarMesa } from './mesa.js';
import { abrirSecciones } from './secciones.js';
import './familias.js';
import './pistas.js';
import './elemento.js';
import './ajustes.js';
import './copia.js';
import { retomar } from './version.js';

try {
  await cargar();
  pintarMesa();
  pintarMarcador();
  empezarLista();
  retomar();
  invitar();
  if (!estado.partida.sin) abrirSecciones(); // partida nueva
} catch (error) {
  $('lista').replaceChildren(crear('pre', { className: 'error', textContent: error.message }));
  if (estado.datos && !estado.partida) { // la partida no se puede leer: se ofrece otra
    const boton = (textContent, onclick) => crear('button', { type: 'button', className: 'boton', textContent, onclick });
    $('lista').append(crear('div', { className: 'acciones' },
      boton('Recuperar copia', () => $('recuperar-copia').click()),
      boton('Empezar de cero', () => $('reinicio').showModal())));
  }
  throw error;
}

navigator.storage?.persist?.(); // que el navegador no borre la partida por falta de espacio
