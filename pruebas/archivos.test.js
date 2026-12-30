// Comprueba que no se queda ningún archivo descolgado al añadir, mover o borrar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const WEB = new URL('../web/', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, WEB), 'utf8');
const todos = readdirSync(WEB, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.split('/web/').pop().replace(/^\/+/, ''));

test('sw.js guarda para usar sin conexión todos los archivos, y solo los que existen', () => {
  const [, lista] = leer('sw.js').match(/const ARCHIVOS = \[([^\]]*)\]/);
  const guardados = [...lista.matchAll(/'([^']+)'/g)].map(([, f]) => f).filter((f) => f !== './');
  const deben = todos.filter((f) =>
    !['index.html', 'sw.js'].includes(f) && !f.startsWith('iconos/propios/') && !f.endsWith('.txt'));
  assert.deepEqual(guardados.sort(), [...deben, 'datos/recetas.txt'].sort());
});

test('lo que enlazan la página, los estilos y el manifiesto existe', () => {
  const enlaces = [
    ...[...leer('index.html').matchAll(/(?:href|src)="([^"#]+)"/g)].map(([, f]) => new URL(f, WEB)),
    ...[...leer('manifest.webmanifest').matchAll(/"src": "([^"]+)"/g)].map(([, f]) => new URL(f, WEB)),
    ...todos.filter((f) => f.endsWith('.css')).flatMap((css) =>
      [...leer(css).matchAll(/url\("([^"]+)"\)/g)].map(([, f]) => new URL(f, new URL(css, WEB)))),
  ];
  const propios = enlaces.filter((u) => u.protocol === 'file:'); // los https:// llevan al portal
  assert.ok(propios.length > 10);
  assert.deepEqual(propios.filter((u) => !existsSync(u)).map(String), []);
});
