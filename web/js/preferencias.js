// Lo que cada uno elige para su dispositivo. No es parte de la partida: empezar de cero no lo cambia.
const TEMA = 'alquimia:tema';
const PREGUNTAR = 'alquimia:preguntar';
const ORDEN = 'alquimia:orden';
export const AUTOMATICO = 'light dark'; // el tema que tenga el dispositivo
const FONDO = { light: '#eef0f4', dark: '#12161d' }; // --fondo, para la barra del navegador

export const tema = () => localStorage.getItem(TEMA) ?? AUTOMATICO;

export function ponerTema(nuevo) {
  if (nuevo === AUTOMATICO) localStorage.removeItem(TEMA);
  else localStorage.setItem(TEMA, nuevo);
  aplicarTema();
}

/** base.css lee el tema de la etiqueta <meta>; index.html ya la pone al cargar, para que no haya un destello. */
function aplicarTema() {
  document.querySelector('meta[name="color-scheme"]').content = tema();
  for (const [propio, color] of Object.entries(FONDO)) {
    document.querySelector(`meta[name="theme-color"][media*="${propio}"]`).content = FONDO[tema()] ?? color;
  }
}
aplicarTema();
addEventListener('storage', aplicarTema); // cambiado en otra pestaña

/** Si hay que preguntar antes de gastar una pista. */
export const preguntar = () => localStorage.getItem(PREGUNTAR) === 'si';
export const ponerPreguntar = (si) => localStorage.setItem(PREGUNTAR, si ? 'si' : 'no');

/** Cómo se ordena la lista: 'familia', 'nombre' o 'recientes'. */
export const orden = () => localStorage.getItem(ORDEN) ?? 'familia';
export const ponerOrden = (nuevo) => localStorage.setItem(ORDEN, nuevo);
