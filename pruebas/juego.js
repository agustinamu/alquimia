// Lo común de las pruebas que juegan en un navegador. Cada archivo abre el suyo, así que corren a la vez.
import { after, afterEach, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { abrirNavegador, CHROME } from './navegador.js';

export { CHROME };

/** Dentro de un `describe`: abre el navegador para sus pruebas y da con qué jugar y mirar. */
export function abrirJuego() {
  const n = {}; // el navegador, en cuanto se abra
  before(async () => { Object.assign(n, await abrirNavegador()); });
  after(() => n.cerrar?.());
  beforeEach(() => n.tamano(412, 860));
  afterEach(() => assert.deepEqual(n.errores.splice(0), []));

  /** Abre el juego con esta partida: { tengo: [nombres], pistas, dificultad... } y estas preferencias. */
  const jugar = async ({ tengo = [], ...partida } = {}, preferencias = {}) => {
    await n.ir('version'); // una página del mismo sitio, sin el juego
    await n.enPagina((guardar) => {
      localStorage.clear();
      sessionStorage.clear();
      for (const [k, v] of Object.entries(guardar)) localStorage.setItem(`alquimia:${k}`, v);
    }, { ...preferencias, partida: JSON.stringify({ sin: [], hallados: tengo.map((nombre) => ({ nombre })), ...partida }) });
    await n.recargar();
  };
  const pulsar = (selector, texto = '') => n.enPagina((s, t) => {
    const e = [...document.querySelectorAll(s)].find((x) => x.textContent.includes(t));
    if (!e) throw new Error(`No está: ${s} ${t}`);
    e.click();
  }, selector, texto);
  const mezclar = async (...nombres) => { for (const x of nombres) await pulsar(`#lista [data-nombre="${x}"]`); };
  const texto = (s) => n.enPagina((x) => document.querySelector(x)?.textContent.trim(), s);
  const textos = (s) => n.enPagina((x) => [...document.querySelectorAll(x)].map((e) => e.textContent.trim()), s);
  const cuantos = (s) => n.enPagina((x) => document.querySelectorAll(x).length, s);
  const abiertas = () => n.enPagina(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id));

  return { n, jugar, pulsar, mezclar, texto, textos, cuantos, abiertas };
}
