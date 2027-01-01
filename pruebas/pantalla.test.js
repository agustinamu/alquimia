// Juega en un navegador de verdad: lo que se toca, lo que se ve y lo que se guarda.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerRecetas, Partida } from '../web/js/reglas.js';
import { abrirJuego, CHROME } from './juego.js';

const datos = leerRecetas(readFileSync(new URL('../web/datos/recetas.txt', import.meta.url), 'utf8'));
const TOTAL = new Partida(datos).avance('').total;
const deFamilia = (f) => [...datos.elementos.values()].filter((e) => e.familia === f).map((e) => e.nombre);

describe('pantalla', { skip: !CHROME && 'hace falta Chrome' }, () => {
  const { n, jugar, pulsar, mezclar, texto, textos, cuantos, abiertas } = abrirJuego();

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
    await mezclar('Fuego');
    assert.deepEqual(await textos('#lista .probada'), [await texto('#lista [data-nombre="Agua"]')]); // en gris, lo probado con Fuego
    assert.equal(await texto('#aviso'), 'En gris, lo que ya has probado con Fuego.');
    await mezclar('Agua');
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

  test('una mezcla que da varios los enseña todos', async () => {
    await jugar({ tengo: ['Mamífero', 'Pradera', 'Vaca'] });
    await mezclar('Mamífero', 'Pradera');
    assert.deepEqual(await abiertas(), ['llegada']);
    assert.deepEqual((await textos('#llegada-piezas .ficha')).map((t) => t.match(/\p{L}+$/u)[0]), ['Oveja', 'Caballo']); // la vaca ya se tenía
    assert.equal(await texto('#llegada-texto'), 'Salen a la vez de Mamífero + Pradera.');
    await pulsar('#llegada button');
    assert.match(await texto('#aviso'), /^¡Nuevos! Oveja y Caballo · /);
    await n.recargar();
    await mezclar('Mamífero', 'Pradera');
    assert.equal(await texto('#aviso'), 'Ya la probaste: salen Vaca, Oveja y Caballo.');
  });

  test('al empezar se eligen los temas, y en Ajustes se cambian sin perder nada', async () => {
    await jugar({ sin: null, tengo: ['Dragón', 'Vapor'] });
    assert.deepEqual(await abiertas(), ['elegir-temas']);
    assert.deepEqual(await textos('#casillas strong'), [...datos.temas.keys()]);
    assert.equal(await texto('#temas-cuenta'), `El juego entero: ${TOTAL} elementos.`);
    const jugarCon = async () => {
      await n.enPagina(() => { window.vieja = true; });
      await pulsar('#elegir-temas .principal');
      await n.hasta(() => !window.vieja && document.querySelector('.ficha'));
    };
    await pulsar('#temas-todos'); // los quita
    assert.ok(await n.enPagina(() => document.querySelector('#elegir-temas .principal').disabled));
    await pulsar('#casillas input[value="Espacio"]');
    const p = new Partida(datos, { sin: [...datos.temas.keys()].filter((t) => t !== 'Espacio') });
    const prestados = p.avance('Ingredientes').total;
    assert.equal(await texto('#temas-cuenta'), `${p.avance('').total} elementos por descubrir, con la ayuda de ${prestados} ingredientes de otros temas.`);
    await jugarCon();
    assert.deepEqual(await abiertas(), []);
    assert.equal(await texto('#marcador'), `0/${p.avance('').total}`);
    assert.match((await textos('#lista h2')).join(), new RegExp(`^Ingredientes 5/${prestados}`));
    await mezclar('Vapor', 'Aire');
    assert.match(await texto('#aviso'), new RegExp(`Nube · Ingredientes 6/${prestados}`));
    await pulsar('#abrir-familias');
    assert.equal(await texto('#cuenta-insignias'), '0 de 1');
    await pulsar('#familias .cerrar');
    await pulsar('#abrir-ajustes');
    await pulsar('#abrir-temas');
    assert.equal(await cuantos('#casillas input:checked'), 1);
    await pulsar('#temas-todos');
    await jugarCon();
    assert.equal(await texto('#marcador'), `7/${TOTAL}`);
    await pulsar('#filtros [value="todos"]');
    assert.equal(await cuantos('#lista [data-nombre="Dragón"]'), 1);
  });

  test('la lista no enseña familias vacías', async () => {
    await jugar();
    assert.deepEqual((await textos('#lista h2')).filter((t) => t.includes('/')).map((t) => t.split(' ')[0]), ['Básicos']);
    await jugar({ tengo: ['Dragón'] });
    await pulsar('#filtros [value="todos"]'); // Dragón no da nada más: no sale en «Pendientes»
    assert.match((await textos('#lista h2')).join(), /Monstruos/);
  });

  test('un secreto no se anuncia hasta que se encuentra', async () => {
    const [{ con, resultado }] = [...datos.porMezcla.values()].flat().filter((r) => datos.elementos.get(r.resultado).familia === 'Secretos');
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

  test('una mezcla que completa dos familias da las dos insignias, y la última enseña el final', async () => {
    const faltan = ['Huevo', 'Dinosaurio'];
    const secretos = deFamilia('Secretos');
    await jugar({ tengo: [...datos.elementos.keys()].filter((x) => ![...faltan, ...secretos].includes(x)) });
    const antes = Number(await texto('#saldo'));
    await pulsar('#filtros [value="todos"]');
    await mezclar('Reptil', 'Reptil');
    assert.equal(await texto('#saldo'), String(antes + 22)); // dos descubrimientos y dos insignias
    assert.deepEqual((await abiertas()).sort(), ['final', 'llegada', 'premio']);
    await pulsar('#llegada button');
    const primera = await texto('#premio-titulo');
    await pulsar('#premio button', 'Seguir');
    await n.hasta((t) => document.querySelector('#premio').open && document.querySelector('#premio-titulo').textContent !== t, primera);
    assert.deepEqual([primera, await texto('#premio-titulo')].sort(), ['¡Insignia de Animales y microbios!', '¡Insignia de Prehistoria!']);
    await pulsar('#premio button', 'Seguir');
    assert.deepEqual(await abiertas(), ['final']);
    assert.equal(await texto('#final-texto'), `Has descubierto los ${TOTAL} elementos.`);
    assert.match(await texto('#final-secretos'), /aún queda algún secreto/);
    await pulsar('#final button');
    const { con } = [...datos.porMezcla.values()].flat().find((x) => x.resultado === secretos[0]);
    await pulsar('#vaciar');
    await mezclar(...con);
    assert.deepEqual(await abiertas(), ['premio']); // un secreto no repite el final
  });

  test('si no se puede guardar, se avisa y se sigue jugando', async () => {
    await jugar();
    const dejar = (si) => n.enPagina((x) => {
      window.ponia ??= Storage.prototype.setItem;
      Storage.prototype.setItem = x ? window.ponia : () => { throw new DOMException('lleno', 'QuotaExceededError'); };
    }, si);
    const avisa = () => n.enPagina(() => document.querySelector('#sin-guardar').checkVisibility());
    await dejar(false);
    await mezclar('Agua', 'Fuego');
    assert.match(await texto('#aviso'), /¡Nuevo! Vapor/);
    assert.ok(await avisa());
    await dejar(true);
    await pulsar('#vaciar');
    await mezclar('Agua', 'Tierra');
    assert.ok(!await avisa());
    await n.recargar();
    assert.equal(await texto('#marcador'), `6/${TOTAL}`); // lo de antes también se ha guardado
  });

  test('«atrás» vuelve de una familia a todas, sin salir del juego', async () => {
    await jugar({ tengo: ['Vapor', 'Nube', 'Volcán'] });
    const todas = () => n.hasta(() => document.querySelector('#quitar-filtro').hidden);
    const atras = () => n.enPagina(() => { history.back(); });
    await pulsar('#lista h2 button', 'Clima');
    await pulsar('#abrir-familias');
    await pulsar('#progreso .familia', 'Tierra y mar'); // de una a otra no suma pasos
    assert.equal(await texto('#quitar-filtro'), 'Tierra y mar ✕');
    await atras();
    await todas();
    await n.enPagina(() => { history.forward(); });
    await n.hasta(() => document.querySelector('#quitar-filtro').textContent === 'Tierra y mar ✕' && !document.querySelector('#quitar-filtro').hidden);
    await n.recargar(); // también tras recargar
    await pulsar('#quitar-filtro');
    await pulsar('#lista h2 button', 'Clima'); // sin dar tiempo a que el navegador vuelva
    await new Promise((sigue) => { setTimeout(sigue, 200); });
    assert.equal(await texto('#quitar-filtro'), 'Clima ✕');
    await atras();
    await todas();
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
    assert.equal(await cuantos('#lista [data-silueta]:not([style*="--tono"])'), 0); // el color dice su familia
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

  test('en la ventanita, cada ingrediente abre la suya', async () => {
    await jugar({ hallados: [{ nombre: 'Vapor', con: ['Agua', 'Fuego'] }, { nombre: 'Nube', con: ['Vapor', 'Aire'] }] });
    await n.tocar('#lista [data-nombre="Nube"]', 700);
    await n.tocar('#elemento-origen [data-nombre="Vapor"]');
    assert.deepEqual(await abiertas(), ['elemento']);
    assert.equal(await texto('#elemento-nombre'), 'Vapor');
    await n.tocar('#elemento-origen [data-nombre="Fuego"]');
    assert.equal(await texto('#elemento-nombre'), 'Fuego');
    assert.equal(await cuantos('#elemento-origen button'), 0);
    assert.equal(await cuantos('#huecos [data-quitar]'), 0);
  });

  test('si la partida se estropea se usa su copia, y si no hay, se ofrece recuperar una', async () => {
    await jugar();
    await mezclar('Agua', 'Fuego');
    const estropear = (...cuales) => n.enPagina((ks) => ks.forEach((k) => localStorage.setItem(`alquimia:${k}`, '{"hallados":[{"nom')), cuales);
    await estropear('partida');
    await n.recargar();
    assert.equal(await texto('#marcador'), `5/${TOTAL}`);
    await estropear('partida', 'partida-copia');
    await n.ir('');
    await n.hasta(() => document.querySelector('#lista .acciones'));
    assert.equal(await texto('#lista .error'), 'No se puede leer la partida guardada.');
    assert.equal(n.errores.splice(0).length, 1);
    await elegirArchivo(JSON.stringify(new Partida(datos, { sin: [], hallados: [{ nombre: 'Vapor' }, { nombre: 'Nube' }] }).exportar()));
    await pulsar('#recuperar');
    await n.hasta(() => document.querySelector('.ficha'));
    assert.equal(await texto('#marcador'), `6/${TOTAL}`);
  });

  const elegirArchivo = async (contenido) => {
    await n.enPagina((x) => {
      window.vieja = true;
      const archivos = new DataTransfer();
      archivos.items.add(new File([x], 'alquimia.json'));
      const entrada = document.querySelector('#archivo-copia');
      entrada.files = archivos.files;
      entrada.dispatchEvent(new Event('change', { bubbles: true }));
    }, contenido);
    await n.hasta(() => document.querySelector('#recuperacion[open]'));
  };

  test('la partida se guarda en un archivo y se recupera de él', async () => {
    await jugar({ tengo: ['Vapor'], pistas: 7 });
    await n.enPagina(() => {
      HTMLAnchorElement.prototype.click = function () { window.descarga = fetch(this.href).then((r) => r.text()).then((t) => [this.download, t]); };
    });
    await pulsar('#guardar-copia');
    const [nombre, contenido] = await n.enPagina(() => window.descarga);
    assert.match(nombre, /^alquimia-\d{4}-\d\d-\d\d\.json$/);

    await jugar({ tengo: ['Nube', 'Cielo'] });
    for (const malo of ['hola', '5', '{}', 'null', '{"dificultad":"medio","pistas":1,"hallados":"abc"}']) {
      await elegirArchivo(malo);
      assert.equal(await texto('#recuperacion-titulo'), 'Ese archivo no es una copia', malo);
      assert.equal(await cuantos('#recuperar:not([hidden])'), 0);
      await pulsar('#recuperacion button', 'Cerrar');
    }
    await elegirArchivo(contenido);
    assert.equal(await texto('#recuperacion-texto'), 'Tiene 5 elementos y 7 pistas. Sustituye a tu partida de ahora, que tiene 6 elementos y 0 pistas.');
    await pulsar('#recuperar');
    await n.hasta(() => !window.vieja && document.querySelector('.ficha'));
    assert.equal(await texto('#marcador'), `5/${TOTAL}`);
    assert.equal(await texto('#saldo'), '7');
  });

  test('con dos ventanas abiertas no se pierde lo descubierto en ninguna', async () => {
    await jugar({ pistas: 3 });
    // Otra ventana: el mismo juego en un marco, con su propia partida en memoria.
    await n.enPagina(() => new Promise((sigue) => {
      const marco = Object.assign(document.createElement('iframe'), { id: 'otra', src: './', onload: sigue });
      document.body.append(marco);
    }));
    await n.hasta(() => document.querySelector('#otra').contentDocument.querySelector('.ficha'));
    const enLaOtra = (...nombres) => n.enPagina((ns) => {
      for (const x of ns) document.querySelector('#otra').contentDocument.querySelector(`#lista [data-nombre="${x}"]`).click();
    }, nombres);
    await mezclar('Agua'); // a medias en esta
    await enLaOtra('Agua', 'Tierra');
    await n.hasta((t) => document.querySelector('#marcador').textContent === t, `5/${TOTAL}`); // se enseña aquí también
    assert.equal(await cuantos('#huecos [data-quitar]'), 1); // y la mesa sigue igual
    await mezclar('Fuego');
    // Aunque el aviso no llegue a tiempo, como con la ventana dormida.
    await n.enPagina(() => {
      const { contentDocument: d } = document.querySelector('#otra');
      const pulsar = (doc, x) => doc.querySelector(`#lista [data-nombre="${x}"]`).click();
      pulsar(d, 'Aire'); pulsar(d, 'Fuego');
      document.querySelector('#vaciar').click();
      pulsar(document, 'Tierra'); pulsar(document, 'Fuego');
    });
    await n.recargar();
    const hay = await n.enPagina(() => JSON.parse(localStorage.getItem('alquimia:partida')).hallados.length);
    const da = (...con) => Number(datos.porMezcla.has(con.sort().join(' + ')));
    assert.equal(hay, 4 + da('Agua', 'Tierra') + da('Agua', 'Fuego') + da('Aire', 'Fuego') + da('Tierra', 'Fuego'));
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
});
