// La copia que guarda cada dispositivo: se actualiza sola, y abre también con mala cobertura o sin conexión.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerRecetas } from '../web/js/reglas.js';
import { abrirJuego, CHROME } from './juego.js';

const datos = leerRecetas(readFileSync(new URL('../web/datos/recetas.txt', import.meta.url), 'utf8'));

describe('versiones y copia', { skip: !CHROME && 'hace falta Chrome' }, () => {
  const { n, jugar, pulsar, mezclar, texto } = abrirJuego();

  const alAbrir = (source) => n.pedir('Page.addScriptToEvaluateOnNewDocument', { source });
  /** Publica otra versión y hace que el juego mire si la hay. */
  const publicar = async (avisar = () => dispatchEvent(new Event('online')), como = {}) => {
    await n.hasta(() => navigator.serviceWorker.controller);
    await n.enPagina(() => { window.vieja = true; });
    await n.publicar(como);
    await n.enPagina(avisar);
  };
  const recargada = () => n.hasta(() => !window.vieja && document.querySelector('.ficha'));
  const espera = async (ms = 800) => {
    await new Promise((sigue) => { setTimeout(sigue, ms); });
    assert.ok(await n.enPagina(() => window.vieja), 'se ha recargado antes de tiempo');
  };

  test('se recarga sola, también sin salir del juego', async () => {
    const { identifier } = await alAbrir('const intervalo = setInterval; window.setInterval = (f, ms) => intervalo(f, ms === 20000 ? 100 : ms);');
    await jugar();
    await publicar(() => {});
    await recargada();
    assert.match(await n.enPagina(() => fetch('css/base.css').then((r) => r.text())), /otra versión/);
    await n.pedir('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await jugar();
    await publicar(() => document.dispatchEvent(new Event('visibilitychange')));
    await recargada();
    assert.equal((await n.enPagina(() => caches.keys())).length, 1); // la copia de antes se borra
  });

  test('no se recarga con la misma versión, ni con una a medias', async () => {
    await jugar();
    await publicar(undefined, { aMedias: true });
    await espera();
    await n.terminarDePublicar();
    await n.enPagina(() => dispatchEvent(new Event('online')));
    await recargada();
    await n.enPagina(() => { window.vieja = true; dispatchEvent(new Event('online')); });
    await espera();
  });

  test('deja la mesa, la búsqueda, el filtro y la altura como estaban', async () => {
    const pantalla = () => n.enPagina(() => [scrollY, document.querySelector('[name=texto]').value,
      document.querySelector('#filtros [name=estado]:checked').value,
      ...['#aviso', '#huecos', '#abiertas', '#lista', '#marcador', '#saldo'].map((s) => document.querySelector(s).textContent),
      [...document.querySelectorAll('.en-mesa, .reciente')].map((e) => e.className + e.dataset.nombre).join()]);
    const igual = async () => {
      const antes = await pantalla();
      await publicar();
      await recargada();
      assert.deepEqual(await pantalla(), antes);
      return antes;
    };
    await jugar({ tengo: [...datos.elementos.keys()].filter((x) => !['Vapor', 'Trueno'].includes(x)).slice(0, 150) });
    await mezclar('Agua'); // a medias
    await n.enPagina(() => scrollTo(0, 700));
    assert.equal((await igual())[0], 700);
    await mezclar('Fuego'); // con un resultado nuevo
    assert.match((await igual())[3], /¡Nuevo! Vapor/);
    await n.enPagina(() => {
      const { texto } = document.querySelector('#filtros').elements;
      texto.value = 'a';
      texto.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal((await igual())[1], 'a');
  });

  test('espera si hay un dedo puesto, se escribe o hay una ventana abierta', async () => {
    await jugar();
    await pulsar('#abrir-ajustes');
    await publicar();
    await espera();
    await n.enPagina(() => document.querySelector('#ajustes').close());
    await recargada();

    await jugar();
    await n.enPagina(() => document.querySelector('[name=texto]').focus());
    await publicar();
    await espera();
    await n.enPagina(() => document.activeElement.blur());
    await recargada();

    await jugar();
    const dedo = (type, touchPoints) => n.pedir('Input.dispatchTouchEvent', { type, touchPoints });
    await dedo('touchStart', [{ x: 5, y: 400 }]);
    await publicar();
    await espera();
    await dedo('touchEnd', []);
    await recargada();
  });

  test('con una red que no contesta se abre igual de rápido', async () => {
    await jugar();
    await n.hasta(() => navigator.serviceWorker.controller);
    n.colgarServidor();
    try {
      const antes = Date.now();
      await n.recargar();
      assert.ok(Date.now() - antes < 3000);
    } finally {
      n.descolgarServidor();
    }
  });

  test('funciona sin conexión', async () => { // la última: apaga el servidor
    await jugar();
    await n.hasta(() => navigator.serviceWorker.controller);
    await n.pararServidor();
    await n.recargar();
    await mezclar('Agua', 'Fuego');
    assert.match(await texto('#aviso'), /¡Nuevo! Vapor/);
    assert.equal(await n.enPagina((ruta) => fetch(ruta).then((r) => r.ok), 'iconos/propios/tierra.svg'), true);
  });
});
