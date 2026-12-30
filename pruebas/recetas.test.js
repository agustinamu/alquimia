// Comprueba web/datos/recetas.txt: ejecutar siempre después de editarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FAMILIAS } from '../web/js/aspecto.js';
import { leerRecetas, Partida } from '../web/js/reglas.js';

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

test('siguiendo las siluetas se completa el juego', () => {
  const p = new Partida(reales());
  while (!p.completa) assert.ok(p.combinar(p.siluetas()[0].con).nuevo);
  assert.deepEqual(p.siluetas(), []);
  assert.ok([...p.hallados.keys()].every((n) => p.agotado(n)));
});

test('cada familia tiene color propio y un emblema que es suyo', () => {
  const { familias, elementos } = reales();
  assert.deepEqual(Object.keys(FAMILIAS).sort(), [...familias].sort());
  for (const f of familias) assert.equal(elementos.get(FAMILIAS[f].emblema)?.familia, f, `emblema de ${f}`);
  assert.equal(new Set(Object.values(FAMILIAS).map((f) => f.tono)).size, familias.length);
});

test('la vida sigue el orden de la evolución: sin cada paso no se llega a Humano', () => {
  const { recetas, iniciales } = reales();
  const seLlega = (sin) => {
    const tengo = new Set(iniciales);
    for (let antes = -1; antes !== tengo.size; ) {
      antes = tengo.size;
      for (const r of recetas) if (r.resultado !== sin && r.con.every((x) => tengo.has(x))) tengo.add(r.resultado);
    }
    return tengo.has('Humano');
  };
  for (const paso of ['Vida', 'Bacteria', 'Animal', 'Pez', 'Rana', 'Lagarto', 'Mamífero', 'Mono', 'Homínido']) {
    assert.equal(seLlega(paso), false, `se llega a Humano sin pasar por ${paso}`);
  }
});

test('Vida no se mezcla con nada que ya esté vivo', () => {
  const { recetas, elementos } = reales();
  const vivos = ['Plantas', 'Animales', 'Personas'];
  const malas = recetas.filter((r) => r.con.includes('Vida') && r.con.some((n) => vivos.includes(elementos.get(n).familia)));
  assert.deepEqual(malas.map((r) => `${r.con.join(' + ')} = ${r.resultado}`), []);
});
