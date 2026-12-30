import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecetas, Partida } from '../web/js/reglas.js';

const mini = leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Clima
♨️ Vapor = Agua + Fuego
☁️ Nube = Vapor + Vapor | Vapor + Agua
⛈️ Tormenta = Nube + Nube + Fuego
`);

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
  assert.deepEqual(p.combinar(['Fuego', 'Agua']), { resultado: 'Vapor', nuevo: true, insignia: null, abre: [] });
  assert.equal(p.pistas, 1);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']), { resultado: 'Vapor', nuevo: false, insignia: null, abre: [] });
  assert.equal(p.pistas, 1);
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

test('de cada elemento se sabe cómo se creó y cuánto puede dar aún', () => {
  const p = new Partida(mini);
  assert.equal(p.origen('Agua'), null);
  assert.deepEqual(p.porSalir('Agua'), { ya: 1, luego: 1 }); // el vapor ya; la nube, cuando haya vapor
  p.combinar(['Agua', 'Fuego']);
  assert.deepEqual(p.origen('Vapor'), ['Agua', 'Fuego']);
  assert.deepEqual(p.porSalir('Vapor'), { ya: 1, luego: 0 }); // la nube sale de dos formas, pero cuenta una vez
  p.combinar(['Vapor', 'Agua']);
  assert.deepEqual(p.porSalir('Agua'), { ya: 0, luego: 0 });
});

test('avisa una sola vez de las familias que se abren', () => {
  const p = new Partida(leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Clima
♨️ Vapor = Agua + Fuego
☁️ Nube = Vapor + Agua
# Plantas
🌱 Planta = Nube + Agua
🌳 Árbol = Planta + Agua
`));
  assert.deepEqual([...p.abiertas], ['Básicos', 'Clima']);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']).abre, []);
  assert.deepEqual(p.combinar(['Vapor', 'Agua']).abre, ['Plantas']); // ya se puede hacer la planta
  assert.deepEqual(p.combinar(['Nube', 'Agua']).abre, []);
});

test('las pistas se compran sobre una silueta y nunca se cobran de más', () => {
  const p = new Partida(mini);
  assert.deepEqual(p.siluetas().map((s) => s.resultado), ['Vapor']);
  assert.equal(p.comprar('Vapor', 'nombre'), false); // se empieza sin pistas
  p.pistas = 3;
  assert.equal(p.comprar('Tormenta', 'nombre'), false); // aún no es posible
  assert.ok(p.comprar('Vapor', 'ingrediente'));
  assert.ok(p.comprar('Vapor', 'ingrediente'));
  assert.equal(p.comprar('Vapor', 'ingrediente'), false);
  assert.equal(p.pistas, 1);
  assert.ok(p.comprar('Vapor', 'nombre'));
  assert.equal(p.comprar('Vapor', 'nombre'), false);
  assert.equal(p.pistas, 0);
});

test('cada dificultad reparte pistas a su ritmo, y completar la familia da 10 más', () => {
  const tras3 = (dificultad) => {
    const p = new Partida(mini, { dificultad });
    p.combinar(['Agua', 'Fuego']);
    p.combinar(['Vapor', 'Agua']);
    const con2 = p.pistas;
    p.combinar(['Nube', 'Nube', 'Fuego']);
    return [con2, p.pistas];
  };
  assert.deepEqual(tras3('facil'), [4, 16]);
  assert.deepEqual(tras3('medio'), [2, 13]);
  assert.deepEqual(tras3('dificil'), [0, 11]);
});

test('progreso cuenta lo descubierto por familia', () => {
  const p = new Partida(mini);
  p.combinar(['Agua', 'Fuego']);
  assert.deepEqual([...p.progreso()], [
    ['Básicos', { hallados: 2, total: 2 }],
    ['Clima', { hallados: 1, total: 3 }],
  ]);
});

test('completar una familia da su insignia una sola vez, y no se pierde', () => {
  const p = new Partida(mini);
  assert.deepEqual(p.premiables, ['Clima']); // Básicos se tiene completa desde el principio
  p.combinar(['Agua', 'Fuego']);
  p.combinar(['Vapor', 'Agua']);
  assert.equal(p.combinar(['Nube', 'Nube', 'Fuego']).insignia, 'Clima');
  assert.equal(p.combinar(['Nube', 'Nube', 'Fuego']).insignia, null);

  const guardado = p.exportar();
  assert.equal(new Partida(mini, { guardado }).pistas, p.pistas); // al cargar no se cobra otra vez
  const { insignias, ...antigua } = guardado; // partida de antes de las insignias: se le entrega
  const cargada = new Partida(mini, { guardado: antigua });
  assert.ok(cargada.insignias.has('Clima'));
  assert.equal(cargada.pistas, p.pistas + 10);

  // Si la familia crece después, la insignia se conserva.
  const ampliada = leerRecetas('# Básicos\n💧 Agua\n🔥 Fuego\n# Clima\n♨️ Vapor = Agua + Fuego\n❄️ Nieve = Agua + Agua');
  assert.ok(new Partida(ampliada, { guardado }).insignias.has('Clima'));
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
