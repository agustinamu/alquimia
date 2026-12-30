// Utilidades para manejar la página.

export const $ = (id) => document.getElementById(id);

/** Crea un elemento HTML. El texto siempre entra como texto, nunca como HTML. */
export function crear(etiqueta, props = {}, ...hijos) {
  const { datos = {}, aria = {}, ...resto } = props;
  const e = Object.assign(document.createElement(etiqueta), resto);
  Object.assign(e.dataset, datos);
  for (const [k, v] of Object.entries(aria)) e.setAttribute(`aria-${k}`, v);
  e.append(...hijos);
  return e;
}

export const plural = (n) => `${n} ${n === 1 ? 'pista' : 'pistas'}`;
