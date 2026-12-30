// Comprueba web/datos/recetas.txt: ejecutar siempre después de editarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
