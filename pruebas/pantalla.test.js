// Juega en un navegador de verdad: lo que se toca, lo que se ve y lo que se guarda.
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerRecetas, Partida } from '../web/js/reglas.js';
import { abrirNavegador, CHROME } from './navegador.js';

const datos = leerRecetas(readFileSync(new URL('../web/datos/recetas.txt', import.meta.url), 'utf8'));
const TOTAL = new Partida(datos).avance('').total;
const deFamilia = (f) => [...datos.elementos.values()].filter((e) => e.familia === f).map((e) => e.nombre);

describe('pantalla', { skip: !CHROME && 'hace falta Chrome' }, () => {
  let n;
  before(async () => { n = await abrirNavegador(); });
  after(() => n?.cerrar());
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

  test('dos elementos se mezclan solos, y el tercero prueba los tres', async () => {
    await jugar();
    await mezclar('Agua', 'Fuego');
    assert.equal(await texto('#aviso'), `¡Nuevo! Vapor · Clima 1/${deFamilia('Clima').length}`);
    assert.equal(await texto('#marcador'), `5/${TOTAL}`);
    assert.equal(await texto('#saldo'), '1');
    assert.equal(await cuantos('#lista [data-nombre="Vapor"].reciente'), 1);
    assert.equal(await cuantos('#lista .en-mesa'), 2);

    await mezclar('Tierra');
    assert.equal(await texto('#aviso'), 'Los tres juntos no dan nada. Sigues con Tierra.');
    await pulsar('#vaciar');
    await mezclar('Fuego', 'Agua');
    assert.equal(await texto('#aviso'), 'Ya la probaste: sale Vapor.');
    await pulsar('#huecos [data-quitar="0"]');
    assert.deepEqual(await textos('#huecos [data-quitar] '), [await texto('#lista [data-nombre="Agua"]')]);

    await n.recargar(); // la partida se guarda sola
    assert.equal(await texto('#marcador'), `5/${TOTAL}`);
  });

  test('el resultado se puede usar en otra mezcla', async () => {
    await jugar();
    await mezclar('Agua', 'Fuego');
    await pulsar('#huecos .salida');
    assert.equal(await cuantos('#lista [data-nombre="Vapor"].en-mesa'), 1);
    assert.equal(await cuantos('#lista .en-mesa'), 1);
  });

  test('al abrir una familia sale su cartel, que la enseña', async () => {
    await jugar({ tengo: ['Hoja', 'Nube'] });
    assert.equal(await cuantos('#lista [data-silueta="Té"]'), 1); // sale aunque Comida esté sin abrir
    await mezclar('Hoja', 'Agua', 'Fuego');
    assert.match((await textos('#abiertas button')).join(), /Comida/);
    await pulsar('#abiertas button', 'Comida');
    assert.equal(await texto('#quitar-filtro'), 'Comida ✕');
    assert.deepEqual(await textos('#lista h2'), [`Comida 1/${deFamilia('Comida').length}`, 'Por descubrir 0']);
    await pulsar('#quitar-filtro');
    assert.ok(await cuantos('#lista h2') > 2);
    await pulsar('#vaciar');
    assert.equal(await cuantos('#abiertas button'), 0);
  });

  test('Metal desbloquea de golpe los elementos metálicos', async () => {
    const metales = datos.recetas.filter((r) => r.con.join() === 'Metal').map((r) => r.resultado);
    await jugar({ tengo: ['Piedra'] });
    await mezclar('Piedra', 'Fuego');
    assert.deepEqual(await abiertas(), ['llegada']);
    assert.equal(await texto('#llegada-titulo'), `¡Has desbloqueado ${metales.length} elementos!`);
    assert.equal(await cuantos('#llegada-piezas .ficha'), metales.length);
    assert.equal(await texto('#saldo'), '1');
    await pulsar('#llegada button');
    assert.deepEqual(await abiertas(), []);
    assert.equal(await cuantos('#lista .reciente'), metales.length + 1);
  });

  test('al empezar se eligen las secciones, y en Ajustes se cambian sin perder nada', async () => {
    await jugar({ sin: null, tengo: ['Dragón', 'Vapor'] });
    assert.deepEqual(await abiertas(), ['secciones']);
    assert.deepEqual(await textos('#casillas strong'), datos.opcionales);
    const elegir = async (...cuales) => {
      for (const f of cuales) await pulsar(`#casillas input[value="${f}"]`);
      await n.enPagina(() => { window.vieja = true; });
      await pulsar('#secciones button');
      await n.hasta(() => !window.vieja && document.querySelector('.ficha'));
    };
    await elegir('Monstruos', 'Comida');
    assert.deepEqual(await abiertas(), []);
    const quedan = new Partida(datos, { sin: ['Monstruos', 'Comida'] }).avance('').total;
    assert.ok(quedan < TOTAL);
    assert.equal(await texto('#marcador'), `5/${quedan}`);
    assert.doesNotMatch(await texto('#lista'), /Monstruos/);
    await pulsar('#abrir-ajustes');
    await pulsar('#abrir-secciones');
    assert.equal(await cuantos('#casillas input:not(:checked)'), 2);
    await elegir('Monstruos', 'Comida');
    assert.equal(await texto('#marcador'), `6/${TOTAL}`);
    await pulsar('#filtros [value="todos"]');
    assert.equal(await cuantos('#lista [data-nombre="Dragón"]'), 1);
  });

  test('la lista no enseña secciones vacías', async () => {
    await jugar();
    assert.deepEqual((await textos('#lista h2')).filter((t) => t.includes('/')).map((t) => t.split(' ')[0]), ['Básicos']);
    await jugar({ tengo: ['Dragón'] });
    await pulsar('#filtros [value="todos"]'); // Dragón no da nada más: no sale en «Pendientes»
    assert.match((await textos('#lista h2')).join(), /Monstruos/);
  });

  test('un secreto no se anuncia hasta que se encuentra', async () => {
    const [{ con, resultado }] = [...datos.porMezcla.values()].filter((r) => datos.elementos.get(r.resultado).familia === 'Secretos');
    await jugar({ tengo: con });
    const antes = await texto('#marcador');
    const cuadros = () => cuantos('#progreso .familia');
    assert.doesNotMatch(await texto('body'), new RegExp(`Secretos|${resultado}`));
    await pulsar('#abrir-familias');
    const habia = await cuadros();
    await pulsar('#familias .cerrar');
    await pulsar('#filtros [value="todos"]');
    await mezclar(...con);
    assert.deepEqual(await abiertas(), ['premio']);
    assert.equal(await texto('#premio-titulo'), '¡Sorpresa! Has descubierto un secreto');
    assert.equal(await texto('#premio-texto'), resultado + datos.elementos.get(resultado).frase);
    await pulsar('#premio button', 'Ver mis secretos');
    assert.deepEqual(await abiertas(), []);
    assert.deepEqual(await textos('#lista .ficha'), [resultado]);
    await pulsar('#quitar-filtro');
    assert.equal(await texto('#aviso'), `¡Has descubierto un secreto! ${resultado}`);
    assert.equal(await texto('#marcador'), antes);
    assert.equal(await cuantos('#abiertas button'), 0);
    assert.equal((await textos('#lista h2')).filter((t) => /^Secretos\s+1$/.test(t)).length, 1);
    await pulsar('#abrir-familias');
    assert.equal(await cuadros(), habia + 1);
    await pulsar('#familias .cerrar');
    await pulsar('#filtros [value="utiles"]');
    assert.doesNotMatch(await texto('#lista'), /Secretos/);
    await pulsar('#abrir-familias'); // su sección los enseña aunque se vean solo los pendientes
    await pulsar('#progreso .familia', 'Secretos');
    assert.deepEqual(await textos('#lista .ficha'), [resultado]);
    assert.equal(await cuantos('#lista section'), 1);
  });

  test('completar una familia da su insignia y 10 pistas', async () => {
    await jugar({ tengo: [...deFamilia('Cielo y espacio').filter((x) => x !== 'Big Bang'), 'Tiempo'] });
    await mezclar('Universo', 'Tiempo');
    assert.deepEqual(await abiertas(), ['premio']);
    assert.equal(await texto('#premio-titulo'), '¡Insignia de Cielo y espacio!');
    assert.equal(await texto('#saldo'), '11');
  });

  test('las pistas enseñan ingredientes y nombre, y la mezcla se resuelve', async () => {
    await jugar({ pistas: 5 });
    await pulsar('#lista [data-silueta="Vapor"]');
    assert.deepEqual(await textos('#detalle .acciones button'), ['Ingrediente', 'Nombre']);
    await pulsar('#detalle button', 'Ingrediente');
    assert.deepEqual(await textos('#detalle .acciones button'), ['Ingrediente', 'Nombre', 'Probar']);
    await pulsar('#detalle button', 'Nombre');
    assert.match(await texto('#detalle .salida'), /Vapor/);
    assert.equal(await cuantos('#detalle .salida .silueta'), 0); // con el nombre, el dibujo entero
    await pulsar('#detalle button', 'Ingrediente');
    assert.deepEqual(await textos('#detalle .acciones button'), ['Resolver']);
    assert.equal(await texto('#saldo'), '2');
    await pulsar('#detalle button', 'Resolver');
    assert.deepEqual(await abiertas(), []);
    assert.match(await texto('#aviso'), /¡Nuevo! Vapor/);
  });

  test('sin pistas no se puede comprar, y se puede pedir que pregunte antes', async () => {
    await jugar();
    await pulsar('#lista [data-silueta="Vapor"]');
    assert.equal(await cuantos('#detalle .acciones button:disabled'), 2);
    await jugar({ pistas: 1 }, { preguntar: 'si' });
    await pulsar('#lista [data-silueta="Vapor"]');
    await pulsar('#detalle button', 'Nombre');
    assert.match(await texto('#detalle p'), /¿Gastar 1 pista/);
    await pulsar('#detalle button', 'No');
    assert.equal(await texto('#saldo'), '1');
    await pulsar('#detalle button', 'Nombre');
    await pulsar('#detalle button', 'Sí');
    assert.equal(await texto('#saldo'), '0');
  });

  test('lo que falta se ve según la dificultad, que se cambia en los ajustes', async () => {
    await jugar({ dificultad: 'facil' });
    const filtro = () => n.enPagina(() => getComputedStyle(document.querySelector('#lista .silueta')).filter);
    assert.match(await filtro(), /^grayscale/);
    await pulsar('#abrir-ajustes');
    await pulsar('#dificultades input[value="medio"]');
    assert.equal(await filtro(), 'brightness(0)');
    await pulsar('#dificultades input[value="dificil"]');
    assert.equal(await cuantos('#lista .silueta'), 0);
    assert.deepEqual([...new Set(await textos('#lista .incognita'))], ['?']);
    await n.recargar();
    assert.ok(await cuantos('#lista .incognita') > 0);
  });

  test('los filtros eligen qué se ve, y se recuerdan', async () => {
    await jugar({ tengo: deFamilia('Cielo y espacio') });
    const fichas = () => cuantos('#lista [data-nombre]');
    const pendientes = await fichas(); // se empieza en «Pendientes»
    assert.equal(pendientes, Number(await texto('#cuenta-utiles')));
    assert.equal(await cuantos('#abrir-filtros.activo'), 0);
    await pulsar('#abrir-filtros');
    await pulsar('#filtros [value="agotados"]');
    assert.equal(await fichas(), Number(await texto('#cuenta-agotados')));
    assert.equal(await cuantos('#abrir-filtros.activo'), 1);
    await pulsar('#filtros [value="todos"]');
    assert.equal(await fichas(), pendientes + Number(await texto('#cuenta-agotados')));
    assert.equal(await cuantos('#abrir-filtros.activo'), 1);
    await pulsar('#filtros [value="nombre"]');
    await n.recargar();
    assert.equal(await fichas(), pendientes + Number(await texto('#cuenta-agotados'))); // sigue en «Todos»...
    assert.equal(await cuantos('#abrir-filtros.activo'), 1);
    assert.deepEqual(await textos('#lista h2 button'), []); // ...y sin familias
  });

  test('con todo descubierto se abre viendo todo, no la lista vacía de pendientes', async () => {
    const todo = [...datos.elementos.keys()].filter((x) => datos.elementos.get(x).familia !== 'Secretos');
    await jugar({ tengo: todo });
    assert.equal(await cuantos('#lista [data-nombre]'), todo.length);
  });

  test('si la receta de un elemento ha cambiado, se dice cómo se crea ahora', async () => {
    const origen = async (partida) => {
      await jugar(partida);
      await pulsar('#filtros [value="todos"]');
      await n.enPagina(() => document.querySelector('#lista [data-nombre="Rayo"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
      return texto('#elemento-origen');
    };
    const rayo = { nombre: 'Rayo', con: ['Tormenta', 'Hielo'] };
    const con = (...mas) => ({ hallados: [rayo, ...mas.map((nombre) => ({ nombre }))] });
    assert.match(await origen(con('Tormenta', 'Energía')), /Ahora se crea con:.*Tormenta.*\+.*Energía/);
    assert.equal(await origen(con('Tormenta')), 'Con una mezcla que ya no existe.'); // Energía aún no se conoce
  });

  describe('si se publica otra versión', () => {
    /** Como si se acabara de publicar otra versión y el juego la viera al mirar. */
    const publicar = (avisar = () => dispatchEvent(new Event('online'))) => n.enPagina(() => {
      window.vieja = true;
      const { fetch } = window;
      window.fetch = async (...a) => (a[0] === 'version.txt' ? new Response('otra') : fetch(...a));
    }).then(() => n.enPagina(avisar));
    const recargada = () => n.hasta(() => !window.vieja && document.querySelector('.ficha'));
    const espera = async () => {
      await new Promise((sigue) => { setTimeout(sigue, 500); });
      assert.ok(await n.enPagina(() => window.vieja), 'se ha recargado antes de tiempo');
    };

    test('se recarga sola, también sin salir del juego', async () => {
      const { identifier } = await n.pedir('Page.addScriptToEvaluateOnNewDocument', {
        source: 'const intervalo = setInterval; window.setInterval = (f, ms) => intervalo(f, ms === 20000 ? 100 : ms);',
      });
      await jugar();
      await publicar(() => {});
      await recargada();
      await n.pedir('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      await jugar();
      await publicar(() => document.dispatchEvent(new Event('visibilitychange')));
      await recargada();
    });

    test('no se recarga con la misma versión, ni para volver a la anterior', async () => {
      const mirar = () => n.enPagina(() => { window.vieja = true; dispatchEvent(new Event('online')); });
      await jugar();
      await mirar();
      await espera();
      await n.enPagina(() => sessionStorage.setItem('alquimia:version-anterior', 'otra'));
      await publicar();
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
  });

  test('las familias se eligen en su ventana o tocando su título', async () => {
    await jugar({ tengo: deFamilia('Cielo y espacio') });
    await pulsar('#abrir-familias');
    assert.equal(await cuantos('#progreso .familia'), datos.familias.length + 1);
    assert.equal(await texto('#cuenta-insignias'), `1 de ${datos.familias.length - 1}`);
    await pulsar('#progreso .familia', 'Cielo y espacio');
    assert.deepEqual(await abiertas(), []);
    assert.deepEqual(await textos('#lista h2'), [`Cielo y espacio ${deFamilia('Cielo y espacio').length}/${deFamilia('Cielo y espacio').length}`]);
    await pulsar('#quitar-filtro');
    await pulsar('#lista h2 button', 'Básicos');
    assert.equal(await texto('#quitar-filtro'), 'Básicos ✕');
    await n.recargar();
    assert.equal(await texto('#quitar-filtro'), 'Básicos ✕'); // aguanta una recarga
    // Una familia agotada se ve entera, pero no cambia el filtro elegido.
    await pulsar('#quitar-filtro');
    await pulsar('#abrir-familias');
    await pulsar('#progreso .familia', 'Cielo y espacio');
    await pulsar('#quitar-filtro');
    assert.equal(await n.enPagina(() => document.querySelector('#filtros [name=estado]:checked').value), 'utiles');
  });

  test('el buscador no mira las tildes, e Intro elige el primero', async () => {
    await jugar({ tengo: ['Volcán', 'Vapor'] });
    await n.enPagina(() => {
      const b = document.querySelector('input[type="search"]');
      b.value = 'volcan';
      b.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.deepEqual(await n.enPagina(() => [...document.querySelectorAll('#lista .ficha')].map((f) => f.dataset.nombre)), ['Volcán']);
    await n.enPagina(() => document.querySelector('#filtros').requestSubmit());
    assert.equal(await cuantos('#lista [data-nombre="Volcán"].en-mesa'), 1);
    assert.ok(await cuantos('#lista [data-nombre]') > 1); // y se vacía
  });

  test('mantener pulsado enseña el elemento; tocar, lo mezcla', async () => {
    await jugar({ tengo: ['Vapor'] });
    await mezclar('Vapor');
    await pulsar('#vaciar');
    await n.tocar('#lista [data-nombre="Fuego"]', 700);
    assert.deepEqual(await abiertas(), ['elemento']); // y no se cierra al soltar
    assert.equal(await texto('#elemento-nombre'), 'Fuego');
    assert.match(await texto('#elemento-cuantos'), /^Puede dar \d+ nuevos$/);
    assert.equal(await cuantos('#huecos [data-quitar]'), 0);
    await n.tocar('#elemento .cerrar');
    assert.deepEqual(await abiertas(), []);
    await n.tocar('#lista [data-nombre="Fuego"]');
    assert.equal(await cuantos('#huecos [data-quitar]'), 1);
  });

  test('el tema elegido manda y se recuerda; empezar de cero lo respeta', async () => {
    await jugar({ tengo: ['Vapor'], pistas: 4, dificultad: 'dificil' });
    const fondo = () => n.enPagina(() => getComputedStyle(document.body).backgroundColor);
    const barra = () => n.enPagina(() => [...document.querySelectorAll('meta[name="theme-color"]')].find((m) => matchMedia(m.media).matches).content);
    await pulsar('#abrir-ajustes');
    await pulsar('#temas input[value="light"]');
    const claro = [await fondo(), await barra()];
    await pulsar('#temas input[value="dark"]');
    const oscuro = [await fondo(), await barra()];
    assert.notEqual(claro[0], oscuro[0]);
    assert.notEqual(claro[1], oscuro[1]);
    await pulsar('#abrir-reinicio');
    await n.enPagina(() => { window.vieja = true; });
    await pulsar('#reinicio button[value="si"]');
    await n.hasta(() => !window.vieja && document.querySelector('.ficha'));
    assert.equal(await texto('#marcador'), `4/${TOTAL}`);
    assert.equal(await texto('#saldo'), '0');
    assert.ok(await cuantos('#lista .incognita') > 0); // la dificultad tampoco cambia
    assert.deepEqual([await fondo(), await barra()], oscuro);
  });

  test('nada se sale de la pantalla, del móvil estrecho al ordenador', async () => {
    await jugar({ tengo: [...datos.elementos.keys()].slice(0, 150), pistas: 100 });
    for (const [ancho, alto] of [[320, 600], [412, 860], [740, 360], [1100, 760]]) {
      await n.tamano(ancho, alto);
      assert.equal(await n.enPagina(() => document.documentElement.scrollWidth <= innerWidth), true, `página a ${ancho}`);
      for (const ventana of ['pistas', 'filtros', 'familias', 'ajustes']) {
        await pulsar(`#abrir-${ventana}`);
        assert.equal(await n.enPagina(() => {
          const d = document.querySelector('dialog[open]');
          const cabe = d.scrollWidth <= d.clientWidth;
          d.close();
          return cabe;
        }), true, `${ventana} a ${ancho}`);
      }
    }
  });

  test('en el móvil se invita una vez a instalarlo, con la ventana del navegador o con la guía', async () => {
    const movil = (userAgent) => n.pedir('Emulation.setUserAgentOverride', { userAgent });
    // Chrome ofrece de verdad su ventana de instalar: se aparta, para elegir aquí cuándo la hay.
    const { identifier } = await n.pedir('Page.addScriptToEvaluateOnNewDocument', { source: "addEventListener('beforeinstallprompt', (e) => e.isTrusted && e.stopImmediatePropagation(), true)" });
    const cinco = ['Vapor', 'Nube', 'Cielo', 'Lago', 'Barro'];
    await movil('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1');
    await jugar({ tengo: cinco.slice(1) });
    assert.equal(await cuantos('#novedad button'), 0); // aún son pocos
    await jugar({ tengo: cinco });
    await pulsar('#novedad button', 'Instalar');
    assert.deepEqual(await abiertas(), ['instalacion']);
    assert.match(await n.enPagina(() => document.querySelector('#instalacion').innerText), /Safari/);
    assert.doesNotMatch(await n.enPagina(() => document.querySelector('#instalacion').innerText), /Chrome/);
    await n.recargar();
    assert.equal(await cuantos('#novedad button'), 0); // ya contestó, pero sigue en Ajustes
    assert.equal(await cuantos('#instalar:not([hidden])'), 1);

    await movil('Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile');
    await jugar({ tengo: cinco });
    await n.enPagina(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { window.ofrecida = true; } })));
    await pulsar('#novedad button', 'Instalar');
    assert.ok(await n.enPagina(() => window.ofrecida));
    assert.deepEqual(await abiertas(), []);
    await n.enPagina(() => dispatchEvent(new Event('appinstalled')));
    assert.match(await texto('#instalar:disabled'), /^Ya lo tienes instalado/);

    // En la web, con el juego ya instalado: ni invitación ni guía.
    const { identifier: instalado } = await n.pedir('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getInstalledRelatedApps = async () => [{}]' });
    await jugar({ tengo: cinco });
    await n.hasta(() => document.querySelector('#instalar').disabled);
    assert.equal(await cuantos('#novedad button'), 0);
    await n.pedir('Page.removeScriptToEvaluateOnNewDocument', { identifier: instalado });
    await movil('');
    await n.pedir('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  });

  test('funciona sin conexión', async () => { // la última: apaga el servidor
    await jugar();
    await n.hasta(async () => (await navigator.serviceWorker.ready).active.state === 'activated');
    await n.recargar();
    await n.pararServidor();
    await n.recargar();
    await mezclar('Agua', 'Fuego');
    assert.match(await texto('#aviso'), /¡Nuevo! Vapor/);
    assert.equal(await n.enPagina((ruta) => fetch(ruta).then((r) => r.ok), 'iconos/propios/tierra.svg'), true);
  });
});
