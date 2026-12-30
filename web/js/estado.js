// Lo que comparten las pantallas: los datos, la partida y dónde se guarda.
import { leerRecetas, Partida } from './reglas.js';

const GUARDADO = 'alquimia:partida';

export const estado = {
  datos: null, // lo que hay en recetas.txt
  partida: null,
  mezcla: [], // nombres en los huecos de la mesa
  nuevos: new Set(), // descubiertos en esta sesión que aún no se han usado
};

export async function cargar() {
  const respuesta = await fetch('datos/recetas.txt');
  if (!respuesta.ok) throw new Error(`No se pudo leer recetas.txt (${respuesta.status})`);
  estado.datos = leerRecetas(await respuesta.text());
  estado.partida = new Partida(estado.datos, { guardado: JSON.parse(localStorage.getItem(GUARDADO)) });
}

export function guardar() {
  localStorage.setItem(GUARDADO, JSON.stringify(estado.partida.exportar()));
}

/** Cambia la partida por una sin empezar. */
export function empezarDeCero(dificultad) {
  estado.partida = new Partida(estado.datos, { dificultad });
  guardar();
}
