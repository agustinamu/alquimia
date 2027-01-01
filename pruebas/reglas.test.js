import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTES, leerRecetas, Partida } from '../web/js/reglas.js';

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
  assert.throws(mal('🅰️ A = Agua + Agua + Agua + Agua'), /más de 3 ingredientes/);
});

test('combinar no depende del orden y solo premia lo nuevo', () => {
  const p = new Partida(mini);
  assert.deepEqual(p.combinar(['Fuego', 'Agua']), { resultado: 'Vapor', salen: ['Vapor'], nuevo: true, repetida: false, trae: [], insignias: [], abre: 'Clima' });
  assert.equal(p.pistas, 1);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']), { resultado: 'Vapor', salen: ['Vapor'], nuevo: false, repetida: true, trae: [], insignias: [], abre: null });
  assert.equal(p.pistas, 1);
  assert.equal(p.combinar(['Agua', 'Agua']).resultado, null);
  p.combinar(['Vapor', 'Agua']);
  assert.equal(p.combinar(['Nube', 'Nube']).resultado, null);
  assert.equal(p.combinar(['Nube', 'Fuego', 'Nube']).resultado, 'Tormenta');
});

test('una mezcla puede dar varios a la vez, si lo dicen todos los que salen de ella', () => {
  const texto = `# Básicos\n💧 Agua\n🔥 Fuego\n# Animales\n🐮 Vaca = Agua + Fuego (a la vez) | Agua + Agua\n🐑 Oveja = Agua + Fuego (a la vez)\n🥛 Leche = Vaca + Agua\n`;
  const datos = leerRecetas(texto);
  const p = new Partida(datos);
  assert.deepEqual(p.siluetas().map((s) => s.resultado), ['Vaca', 'Oveja']);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']).salen, ['Vaca', 'Oveja']);
  assert.equal(p.pistas, 2); // cuentan los dos
  assert.deepEqual(p.origen('Oveja'), ['Agua', 'Fuego']);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']), { resultado: 'Vaca', salen: ['Vaca', 'Oveja'], nuevo: false, repetida: true, trae: [], insignias: [], abre: null });
  // Con uno ya descubierto, solo es nuevo el otro, y la mezcla no sale en gris hasta tener los dos.
  const q = new Partida(datos, { hallados: [{ nombre: 'Vaca', con: ['Agua', 'Agua'] }], probadas: ['Agua + Fuego'] });
  assert.ok(!q.probada(['Agua', 'Fuego']));
  assert.deepEqual(q.combinar(['Agua', 'Fuego']).salen, ['Oveja']);
  assert.throws(() => leerRecetas(texto.replace('Oveja = Agua + Fuego (a la vez)', 'Oveja = Agua + Fuego')), /ya da «Vaca»/);
  assert.throws(() => leerRecetas(texto.replace('Oveja = Agua + Fuego', 'Oveja = Fuego + Fuego')), /sobra «\(a la vez\)»/);
});

test('al cambiar un nombre se apunta el anterior, y nadie pierde lo que tenía', () => {
  const texto = '# Básicos\n💧 Agua\n🔥 Fuego\n# Clima\n♨️ Vapor = Agua + Fuego\n☁️ Nube = Vapor + Agua\n🌧️ Lluvia = Nube + Vapor\n';
  const antes = new Partida(leerRecetas(texto));
  antes.combinar(['Agua', 'Fuego']);
  antes.combinar(['Vapor', 'Agua']);
  antes.combinar(['Vapor', 'Vapor']);
  antes.comprar('Lluvia', 'ingrediente');
  const otro = leerRecetas(texto.replaceAll('Vapor', 'Zumo').replace('Zumo =', 'Zumo (antes Vapor) =').replace('Lluvia =', 'Chubasco (antes Lluvia) ='));
  const p = new Partida(otro, JSON.parse(JSON.stringify(antes.exportar())));
  assert.deepEqual([...p.hallados.keys()], ['Agua', 'Fuego', 'Zumo', 'Nube']);
  assert.deepEqual(p.origen('Nube'), ['Zumo', 'Agua']);
  assert.ok(p.probada(['Zumo', 'Zumo']) && p.probada(['Agua', 'Zumo']));
  assert.equal(p.siluetas()[0].resultado, 'Chubasco');
  assert.equal(p.siluetas()[0].vistos, 1);
  assert.equal(p.pistas, antes.pistas);
  assert.throws(() => leerRecetas(texto.replace('Vapor =', 'Vapor (antes Agua) =')), /«Agua» no puede ser un nombre anterior/);
});

test('una mezcla probada deja de contar si ahora daría algo nuevo', () => {
  const p = new Partida(mini, { probadas: ['Agua + Agua', 'Agua + Fuego'] });
  assert.ok(p.probada(['Agua', 'Agua']));
  assert.ok(!p.probada(['Fuego', 'Agua']));
});

test('un elemento es útil mientras quede algo por hacer con él', () => {
  const p = new Partida(mini);
  p.combinar(['Agua', 'Fuego']);
  assert.equal(p.utiles.has('Fuego'), true); // falta la tormenta
  p.combinar(['Vapor', 'Agua']);
  assert.equal(p.utiles.has('Agua'), false);
  assert.equal(p.utiles.has('Fuego'), true);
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

test('se juega con unos temas, con lo justo de los demás, y al volver a todos no se pierde nada', () => {
  const datos = leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Comida (tema: Comida)
🍲 Sopa = Agua + Fuego
🍞 Pan = Fuego + Fuego
# Lugares (tema: Ciudad)
🏠 Casa = Agua + Agua
🍽️ Bar = Casa + Sopa
# Secretos
🎩 Mago = Sopa + Agua
🐇 Conejo = Pan + Agua
`);
  assert.deepEqual([...datos.temas], [['Comida', ['Comida']], ['Ciudad', ['Lugares']]]);
  const p = new Partida(datos);
  assert.equal(p.sin, null);
  p.combinar(['Fuego', 'Fuego']);
  const sin = new Partida(datos, { ...p.exportar(), sin: ['Comida'] });
  // La sopa hace falta para el bar; el pan, para nada, y sin él no hay conejo.
  assert.deepEqual([...sin.datos.elementos.keys()], ['Agua', 'Fuego', 'Sopa', 'Casa', 'Bar', 'Mago']);
  assert.deepEqual(sin.avance(''), { hallados: 0, total: 2 }); // lo prestado no cuenta
  assert.deepEqual(sin.avance(INGREDIENTES), { hallados: 2, total: 3 });
  assert.equal(sin.combinar(['Fuego', 'Fuego']).resultado, null);
  assert.deepEqual(sin.siluetas().map((s) => s.resultado).sort(), ['Casa', 'Sopa']);
  assert.deepEqual(sin.combinar(['Agua', 'Fuego']).insignias, []); // ni da insignia
  sin.combinar(['Agua', 'Agua']);
  assert.deepEqual(sin.combinar(['Casa', 'Sopa']).insignias, ['Lugares']);
  assert.ok(sin.completa);
  const con = new Partida(datos, { ...sin.exportar(), sin: [] });
  assert.ok(['Pan', 'Sopa', 'Bar'].every((n) => con.hallados.has(n)));
  assert.deepEqual([...con.insignias].sort(), ['Comida', 'Lugares']);
  assert.throws(() => leerRecetas('# A (rara)\n🅰️ A'), /no se entiende la nota «rara»/);
});

test('un secreto se puede crear, pero ni cuenta ni se deja ver', () => {
  const base = '# Básicos\n💧 Agua\n🔥 Fuego\n# Clima\n♨️ Vapor = Agua + Fuego\n';
  const datos = leerRecetas(`${base}# Secretos\n🎩 Mago = Agua + Agua\n🐇 Conejo = Mago + Vapor\n`);
  const p = new Partida(datos);
  assert.deepEqual(datos.familias, ['Básicos', 'Clima']);
  assert.deepEqual(p.avance(''), { hallados: 2, total: 3 });
  assert.deepEqual(p.siluetas().map((s) => s.resultado), ['Vapor']);
  assert.deepEqual(p.porSalir('Agua'), { ya: 1, luego: 0 });
  assert.deepEqual(p.combinar(['Agua', 'Fuego']).insignias, ['Clima']);
  assert.ok(p.completa);
  assert.equal(p.utiles.size, 0);
  assert.deepEqual(p.combinar(['Agua', 'Agua']), { resultado: 'Mago', salen: ['Mago'], nuevo: true, repetida: false, trae: [], insignias: [], abre: null });
  assert.deepEqual(p.avance(''), { hallados: 3, total: 3 });
  assert.deepEqual(new Partida(datos, p.exportar()).secretos, ['Mago']);
  assert.ok(p.combinar(['Mago', 'Vapor']).nuevo);
  // Lo demás no puede depender de un secreto.
  assert.throws(() => leerRecetas(`${base}🌧️ Lluvia = Mago + Agua\n# Secretos\n🎩 Mago = Agua + Agua\n`), /«Lluvia» es imposible/);
});

test('un elemento puede traer otros, que no dan pistas ni son siluetas', () => {
  const datos = leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Química
🔩 Metal = Agua + Fuego
🟠 Cobre = Metal
🪙 Oro = Metal | Agua + Agua
🧂 Óxido = Cobre + Oro
`);
  const p = new Partida(datos);
  assert.deepEqual(p.siluetas().map((s) => s.resultado), ['Metal', 'Oro']);
  assert.ok(p.combinar(['Agua', 'Agua']).nuevo);
  assert.deepEqual(p.combinar(['Agua', 'Fuego']).trae, ['Cobre']); // el oro ya se tenía
  assert.equal(p.pistas, 2);
  assert.deepEqual(p.origen('Cobre'), ['Metal']);
  assert.deepEqual(p.combinar(['Cobre', 'Oro']).insignias, ['Química']);
  // Y si se añade a recetas.txt a media partida, también aparece.
  assert.ok(new Partida(datos, { hallados: [{ nombre: 'Metal' }] }).hallados.has('Oro'));
});

test('una familia se abre con su primer elemento, pero sus siluetas salen desde antes', () => {
  const p = new Partida(leerRecetas(`
# Básicos
💧 Agua
🔥 Fuego
# Clima
♨️ Vapor = Agua + Fuego
☁️ Nube = Vapor + Agua
# Plantas
🌱 Planta = Vapor + Fuego
🌳 Árbol = Planta + Agua
`));
  const siluetas = () => p.siluetas().map((s) => s.resultado);
  assert.deepEqual(siluetas(), ['Vapor']);
  assert.equal(p.combinar(['Agua', 'Fuego']).abre, 'Clima');
  assert.deepEqual(siluetas(), ['Nube', 'Planta']); // Plantas está sin abrir
  assert.equal(p.combinar(['Vapor', 'Agua']).abre, null);
  assert.deepEqual(siluetas(), ['Planta']);
  assert.equal(p.combinar(['Vapor', 'Fuego']).abre, 'Plantas');
  assert.equal(p.combinar(['Planta', 'Agua']).abre, null);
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
  assert.deepEqual(p.combinar(['Nube', 'Nube', 'Fuego']).insignias, ['Clima']);
  assert.deepEqual(p.combinar(['Nube', 'Nube', 'Fuego']).insignias, []);

  const guardado = p.exportar();
  assert.equal(new Partida(mini, guardado).pistas, p.pistas); // al cargar no se cobra otra vez
  const { insignias, ...antigua } = guardado; // completa y sin insignia: se le entrega
  const cargada = new Partida(mini, antigua);
  assert.ok(cargada.insignias.has('Clima'));
  assert.equal(cargada.pistas, p.pistas + 10);

  // Si la familia crece después, la insignia se conserva.
  const ampliada = leerRecetas('# Básicos\n💧 Agua\n🔥 Fuego\n# Clima\n♨️ Vapor = Agua + Fuego\n❄️ Nieve = Agua + Agua');
  assert.ok(new Partida(ampliada, guardado).insignias.has('Clima'));
});

test('recuerda las mezclas probadas, salieran o no', () => {
  const p = new Partida(mini);
  const repetida = (partida, ...con) => partida.combinar(con).repetida;
  assert.equal(repetida(p, 'Agua', 'Fuego'), false);
  assert.equal(repetida(p, 'Agua', 'Agua'), false);
  assert.equal(repetida(p, 'Fuego', 'Agua'), true);
  assert.equal(repetida(p, 'Agua', 'Agua'), true);
  assert.equal(repetida(p, 'Agua', 'Agua', 'Agua'), false);
  assert.equal(repetida(new Partida(mini, p.exportar()), 'Agua', 'Fuego'), true);
  // Probada sin éxito, pero ahora tiene receta: cuenta como nueva.
  const { nuevo, repetida: ya } = new Partida(mini, { probadas: ['Agua + Fuego'] }).combinar(['Agua', 'Fuego']);
  assert.deepEqual({ nuevo, ya }, { nuevo: true, ya: false });
});

test('guardar y cargar conserva la partida e ignora lo borrado de recetas.txt', () => {
  const p = new Partida(mini, { dificultad: 'facil' });
  p.combinar(['Agua', 'Fuego']);
  p.comprar('Nube', 'ingrediente');
  const guardado = JSON.parse(JSON.stringify(p.exportar()));
  assert.deepEqual(new Partida(mini, guardado).exportar(), p.exportar());
  guardado.hallados.push({ nombre: 'Borrado' });
  assert.equal(new Partida(mini, guardado).hallados.has('Borrado'), false);
});

test('una partida empezada sigue valiendo si cambian las recetas', () => {
  const con = (recetas) => leerRecetas(`# Básicos\n💧 Agua\n🔥 Fuego\n# Clima\n${recetas}`);
  const p = new Partida(con('♨️ Vapor = Agua + Fuego\n☁️ Nube = Vapor + Agua\n🌫️ Niebla = Agua + Agua'));
  p.combinar(['Agua', 'Fuego']);
  p.combinar(['Agua', 'Agua']);
  p.pistas = 5;
  p.comprar('Nube', 'ingrediente');
  p.comprar('Nube', 'nombre');
  assert.equal(p.pistas, 3);

  // Niebla se quita, la mezcla de Nube pasa a dar Lluvia y la de Vapor cambia.
  const q = new Partida(con('♨️ Vapor = Fuego + Fuego\n☁️ Nube = Vapor + Vapor\n🌧️ Lluvia = Vapor + Agua'), p.exportar());
  assert.deepEqual([...q.hallados.keys()], ['Agua', 'Fuego', 'Vapor']);
  assert.equal(q.origen('Vapor'), null); // esa mezcla ya no lo da
  assert.equal(q.pistas, 5); // se devuelven las gastadas en una receta que ya no es
  assert.deepEqual(q.siluetas().map((s) => [s.resultado, s.con, s.vistos]), [['Nube', ['Vapor', 'Vapor'], 0], ['Lluvia', ['Vapor', 'Agua'], 0]]);
  assert.equal(q.combinar(['Vapor', 'Agua']).resultado, 'Lluvia');
  assert.equal(new Partida(q.datos, q.exportar()).pistas, q.pistas); // y solo una vez
});
