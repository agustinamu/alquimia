// Lo que cada uno elige para su dispositivo. No es parte de la partida: empezar de cero no lo cambia.
const TEMA = 'alquimia:tema';
const PREGUNTAR = 'alquimia:preguntar';
const ORDEN = 'alquimia:orden';
const INVITADO = 'alquimia:invitado';
const MOSTRAR = 'alquimia:mostrar';
const FAMILIA = 'alquimia:familia';

/** 'light', 'dark' o 'light dark', que es el que tenga el dispositivo. */
export const tema = () => localStorage.getItem(TEMA) ?? 'light dark';

export function ponerTema(nuevo) {
  localStorage.setItem(TEMA, nuevo);
  aplicarTema();
}

// El color de la barra del navegador en cada tema, que está en index.html.
const barra = (t) => document.querySelector(`meta[name="theme-color"][media*="${t}"]`);
const COLORES = { light: barra('light').content, dark: barra('dark').content };

/** base.css lee el tema de la etiqueta <meta>; index.html ya la pone al cargar, para que no haya un destello. */
function aplicarTema() {
  document.querySelector('meta[name="color-scheme"]').content = tema();
  for (const t of Object.keys(COLORES)) barra(t).content = COLORES[tema()] ?? COLORES[t];
}
aplicarTema();
addEventListener('storage', aplicarTema); // cambiado en otra pestaña

/** Si hay que preguntar antes de gastar una pista. */
export const preguntar = () => localStorage.getItem(PREGUNTAR) === 'si';
export const ponerPreguntar = (si) => localStorage.setItem(PREGUNTAR, si ? 'si' : 'no');

/** Si ya contestó a la invitación a instalar el juego. */
export const invitado = () => localStorage.getItem(INVITADO) === 'si';
export const ponerInvitado = () => localStorage.setItem(INVITADO, 'si');

/** Cómo se ordena la lista: 'familia', 'nombre' o 'recientes'. */
export const orden = () => localStorage.getItem(ORDEN) ?? 'familia';
export const ponerOrden = (nuevo) => localStorage.setItem(ORDEN, nuevo);

/** Qué se ve en la lista: 'todos', 'utiles' (pendientes) o 'agotados'. */
export const mostrar = () => localStorage.getItem(MOSTRAR) ?? 'utiles';
export const ponerMostrar = (nuevo) => localStorage.setItem(MOSTRAR, nuevo);

/** La familia que se está viendo, o ''. Aguanta una recarga, pero al cerrar el juego se vuelve a todas. */
export const familiaVista = () => sessionStorage.getItem(FAMILIA) ?? '';
export const ponerFamiliaVista = (nueva) => sessionStorage.setItem(FAMILIA, nueva);
