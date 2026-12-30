import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { leerRecetas, Partida } from './juego.js';

const reales = () => leerRecetas(readFileSync(new URL('./recetas.txt', import.meta.url), 'utf8'));
const mini = leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Clima
♨️ Vapor = Agua + Fuego
☁️ Nube = Vapor + Vapor | Vapor + Agua
⛈️ Tormenta = Nube + Nube + Fuego
`);

test('recetas.txt no tiene erratas ni emojis repetidos', () => {
  const datos = reales();
  const vistos = new Map();
  const repes = [];
  for (const { emoji, nombre } of datos.elementos.values()) {
    if (vistos.has(emoji)) repes.push(`${emoji} ${vistos.get(emoji)} / ${nombre}`);
    vistos.set(emoji, nombre);
    if (emoji.includes('.')) {
      assert.ok(existsSync(new URL(`./iconos/propios/${emoji}`, import.meta.url)), `falta iconos/propios/${emoji}`);
    }
  }
  assert.deepEqual(repes, []);
  const triples = datos.recetas.filter((r) => r.con.length === 3).length;
  console.log(`${datos.elementos.size} elementos, ${datos.recetas.length} recetas (${triples} de 3)`);
});

test('siguiendo las siluetas se completa el juego', () => {
  const p = new Partida(reales());
  while (!p.completa) assert.ok(p.combinar(p.siluetas()[0].con).nuevo);
  assert.deepEqual(p.siluetas(), []);
  assert.ok([...p.hallados.keys()].every((n) => p.agotado(n)));
});

test('las erratas se explican', () => {
  const mal = (t) => () => leerRecetas(`# F\n💧 Agua\n${t}`);
  assert.throws(mal('🔥 Fuego = Agua + Agu'), /no existe el elemento «Agu»/);
  assert.throws(mal('💧 Agua'), /repetido/);
  assert.throws(mal('🅰️ A = Agua + Agua\n🅱️ B = Agua + Agua'), /ya da «A»/);
  assert.throws(mal('🅰️ A = B + Agua\n🅱️ B = A + Agua'), /imposible/);
  assert.throws(mal('🅰️ A = Agua'), /2 o 3 ingredientes/);
});

test('combinar no depende del orden y solo premia lo nuevo', () => {
  const p = new Partida(mini);
  assert.deepEqual(p.combinar(['Fuego', 'Agua']), { resultado: 'Vapor', nuevo: true });
  assert.equal(p.pistas, 4);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']), { resultado: 'Vapor', nuevo: false });
  assert.equal(p.pistas, 4);
  assert.equal(p.combinar(['Agua', 'Agua']).resultado, null);
  p.combinar(['Vapor', 'Agua']);
  assert.equal(p.combinar(['Nube', 'Nube']).resultado, null);
  assert.equal(p.combinar(['Nube', 'Fuego', 'Nube']).resultado, 'Tormenta');
});

test('agotado cuando ya no queda nada por hacer con él', () => {
  const p = new Partida(mini);
  p.combinar(['Agua', 'Fuego']);
  assert.equal(p.agotado('Fuego'), false); // falta la tormenta
  p.combinar(['Vapor', 'Agua']);
  assert.equal(p.agotado('Agua'), true);
  assert.equal(p.agotado('Fuego'), false);
});

test('las pistas se compran sobre una silueta y nunca se cobran de más', () => {
  const p = new Partida(mini);
  assert.deepEqual(p.siluetas().map((s) => s.resultado), ['Vapor']);
  assert.equal(p.comprar('Tormenta', 'nombre'), false); // aún no es posible
  assert.ok(p.comprar('Vapor', 'ingrediente'));
  assert.ok(p.comprar('Vapor', 'ingrediente'));
  assert.equal(p.comprar('Vapor', 'ingrediente'), false);
  assert.equal(p.pistas, 1);
  assert.ok(p.comprar('Vapor', 'nombre'));
  assert.equal(p.comprar('Vapor', 'nombre'), false);
  assert.equal(p.pistas, 0);
});

test('cada dificultad reparte pistas a su ritmo', () => {
  const tras3 = (dificultad) => {
    const p = new Partida(mini, { dificultad });
    p.combinar(['Agua', 'Fuego']);
    p.combinar(['Vapor', 'Agua']);
    const con2 = p.pistas;
    p.combinar(['Nube', 'Nube', 'Fuego']);
    return [con2, p.pistas];
  };
  assert.deepEqual(tras3('facil'), [10, 12]);
  assert.deepEqual(tras3('medio'), [5, 6]);
  assert.deepEqual(tras3('dificil'), [1, 2]);
});

test('progreso cuenta lo descubierto por familia', () => {
  const p = new Partida(mini);
  p.combinar(['Agua', 'Fuego']);
  assert.deepEqual([...p.progreso()], [
    ['Básicos', { hallados: 2, total: 2 }],
    ['Clima', { hallados: 1, total: 3 }],
  ]);
});

test('recuerda las mezclas probadas, salieran o no', () => {
  const p = new Partida(mini);
  assert.equal(p.conocida(['Agua', 'Fuego']), null);
  p.combinar(['Agua', 'Fuego']);
  p.combinar(['Agua', 'Agua']);
  assert.deepEqual(p.conocida(['Fuego', 'Agua']), { resultado: 'Vapor' });
  assert.deepEqual(p.conocida(['Agua', 'Agua']), { resultado: null });
  assert.equal(p.conocida(['Agua', 'Agua', 'Agua']), null);

  const { probadas, ...antigua } = p.exportar(); // partida guardada antes de este cambio
  assert.deepEqual(new Partida(mini, { guardado: antigua }).conocida(['Agua', 'Fuego']), { resultado: 'Vapor' });
  // Probada sin éxito, pero ahora tiene receta: no se destripa.
  const guardado = { probadas: ['Agua + Fuego'] };
  assert.equal(new Partida(mini, { guardado }).conocida(['Agua', 'Fuego']), null);
});

test('guardar y cargar conserva la partida e ignora lo borrado de recetas.txt', () => {
  const p = new Partida(mini, { dificultad: 'facil' });
  p.combinar(['Agua', 'Fuego']);
  p.comprar('Nube', 'ingrediente');
  const guardado = JSON.parse(JSON.stringify(p.exportar()));
  assert.deepEqual(new Partida(mini, { guardado }).exportar(), p.exportar());
  guardado.hallados.push({ nombre: 'Borrado' });
  assert.equal(new Partida(mini, { guardado }).hallados.has('Borrado'), false);
});
