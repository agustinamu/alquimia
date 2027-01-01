// Lo que comparten las pantallas: los datos, la partida y dónde se guarda.
import { leerRecetas, Partida } from './reglas.js';

// La partida se guarda dos veces: si una se estropea, queda la otra.
const GUARDADO = 'alquimia:partida';
const COPIA = 'alquimia:partida-copia';

export const estado = {
  datos: null, // lo que hay en recetas.txt
  partida: null,
  mezcla: [], // nombres en los huecos de la mesa
  nuevos: new Set(), // descubiertos en esta sesión que aún no se han usado
  sinGuardar: false, // el navegador no ha dejado guardar lo último, por ejemplo por falta de sitio
};

let ultimo = null; // lo último que esta ventana ha leído o guardado

export async function cargar() {
  const respuesta = await fetch('datos/recetas.txt');
  if (!respuesta.ok) throw new Error(`No se pudo leer recetas.txt (${respuesta.status})`);
  estado.datos = leerRecetas(await respuesta.text());
  leer();
  addEventListener('storage', ponerseAlDia);
  document.addEventListener('visibilitychange', ponerseAlDia);
}

function leer() {
  ultimo = localStorage.getItem(GUARDADO);
  const textos = [ultimo, localStorage.getItem(COPIA)].filter((t) => t !== null);
  for (const texto of textos) {
    try {
      estado.partida = new Partida(estado.datos, JSON.parse(texto));
      return;
    } catch { /* estropeada: se prueba con la otra */ }
  }
  // No se empieza otra sin preguntar: al guardarla se perdería del todo la que hay.
  if (textos.length) throw new Error('No se puede leer la partida guardada.');
  estado.partida = new Partida(estado.datos);
}

/**
 * Si otra ventana del juego ha guardado, se sigue con su partida, y mesa.js la enseña. Hay que llamarla antes
 * de cambiar la partida: si no, al guardar se perdería lo descubierto en la otra.
 */
export function ponerseAlDia() {
  if (localStorage.getItem(GUARDADO) === ultimo) return;
  leer();
  dispatchEvent(new Event('partida'));
}

/** Devuelve si se ha podido guardar. Si no, se sigue jugando con lo que hay en memoria y mesa.js lo avisa. */
function escribir(guardado) {
  const texto = JSON.stringify(guardado);
  try {
    localStorage.setItem(GUARDADO, texto);
    ultimo = texto;
    localStorage.setItem(COPIA, texto);
    estado.sinGuardar = false;
  } catch {
    estado.sinGuardar = true;
  }
  dispatchEvent(new Event('guardado'));
  return !estado.sinGuardar;
}

export const guardar = (partida = estado.partida) => escribir(partida.exportar());

/** Borra la partida guardada, menos la dificultad. Después hay que recargar la página. */
export const empezarDeCero = () => escribir({ dificultad: estado.partida?.dificultad });
