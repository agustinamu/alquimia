// Comprueba web/datos/recetas.txt: ejecutar siempre después de editarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FAMILIAS } from '../web/js/aspecto.js';
import { alcanzables, leerRecetas, Partida, SECRETOS, sinFamilias } from '../web/js/reglas.js';

const reales = () => leerRecetas(readFileSync(new URL('../web/datos/recetas.txt', import.meta.url), 'utf8'));

test('recetas.txt no tiene erratas ni emojis repetidos', () => {
  const datos = reales();
  const vistos = new Map();
  const repes = [];
  for (const { emoji, nombre } of datos.elementos.values()) {
    if (vistos.has(emoji)) repes.push(`${emoji} ${vistos.get(emoji)} / ${nombre}`);
    vistos.set(emoji, nombre);
    if (emoji.includes('.')) {
      assert.ok(existsSync(new URL(`../web/iconos/propios/${emoji}`, import.meta.url)), `falta web/iconos/propios/${emoji}`);
    }
  }
  assert.deepEqual(repes, []);
  const triples = datos.recetas.filter((r) => r.con.length === 3).length;
  console.log(`${datos.elementos.size} elementos, ${datos.recetas.length} recetas (${triples} de 3)`);
});

test('quitando cualquier grupo de secciones se puede completar el juego', () => {
  const datos = reales();
  const { opcionales } = datos;
  for (let i = 0; i < 2 ** opcionales.length; i++) {
    const sin = opcionales.filter((_, bit) => i & (1 << bit));
    const p = new Partida(datos, { sin });
    const quedan = sinFamilias(datos, sin);
    assert.ok(quedan.elementos.has('Humano'));
    // Ninguna de las que quedan se vacía, y cada una que se quita arrastra pocos elementos de las demás.
    const antes = new Partida(datos).progreso();
    const perdidos = [...p.progreso()].map(([f, c]) => { assert.ok(c.total > 0, f); return antes.get(f).total - c.total; });
    assert.ok(perdidos.reduce((a, b) => a + b, 0) <= 6 * sin.length, `sin ${sin}`);
    const alcanza = alcanzables(p.datos.recetas, p.datos.iniciales);
    for (const e of p.datos.elementos.values()) assert.ok(e.familia === SECRETOS || alcanza.has(e.nombre), `${e.nombre} sin ${sin}`);
  }
});

test('cada secreto lleva una frase corta que lo explica', () => {
  for (const { nombre, familia, frase } of reales().elementos.values()) {
    if (familia === SECRETOS) assert.match(frase, /^.{10,100}\.$/, nombre);
  }
});

test('las siluetas son todo lo que se puede crear, y siguiéndolas se completa el juego', () => {
  const datos = reales();
  const p = new Partida(datos);
  while (!p.completa) {
    const siluetas = p.siluetas();
    const posibles = [...datos.porMezcla.values()].flat().filter((r) =>
      !p.hallados.has(r.resultado) && !p.esSecreto(r.resultado) && r.con.every((x) => p.hallados.has(x)));
    assert.deepEqual(new Set(siluetas.map((s) => s.resultado)), new Set(posibles.map((r) => r.resultado))); // salen todas
    assert.ok(p.combinar(siluetas[0].con).nuevo);
  }
  assert.deepEqual(p.siluetas(), []);
  assert.equal(p.utiles.size, 0);
});

test('cada familia tiene color propio y un emblema que es suyo', () => {
  const { familias, elementos } = reales();
  assert.deepEqual(Object.keys(FAMILIAS).sort(), [...familias, SECRETOS].sort());
  for (const f of familias) assert.equal(elementos.get(FAMILIAS[f].emblema)?.familia, f, `emblema de ${f}`);
  assert.equal(new Set(Object.values(FAMILIAS).map((f) => f.tono)).size, familias.length + 1);
});

test('la vida sigue el orden de la evolución: sin cada paso no se llega a Humano', () => {
  const { recetas, iniciales } = reales();
  const seLlega = (sin) => alcanzables(recetas.filter((r) => r.resultado !== sin), iniciales).has('Humano');
  for (const paso of ['Vida', 'Bacteria', 'Célula', 'Animal', 'Pez', 'Tiktaalik', 'Amniota', 'Sinápsido', 'Mamífero', 'Mono', 'Homínido']) {
    assert.equal(seLlega(paso), false, `se llega a Humano sin pasar por ${paso}`);
  }
});

test('Vida no se mezcla con nada que ya esté vivo', () => {
  const { recetas, elementos } = reales();
  const vivos = ['Plantas y hongos', 'Animales y microbios', 'Personas'];
  const malas = recetas.filter((r) => r.con.includes('Vida') && r.con.some((n) => vivos.includes(elementos.get(n).familia)));
  assert.deepEqual(malas.map((r) => `${r.con.join(' + ')} = ${r.resultado}`), []);
});
