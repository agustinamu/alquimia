// Comprueba que no se queda ningún archivo descolgado al añadir, mover o borrar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empaquetar } from '../herramientas/empaquetar.js';

const WEB = new URL('../web/', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, WEB), 'utf8');
const todos = readdirSync(WEB, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.split('/web/').pop().replace(/^\/+/, ''));

test('al publicar se apuntan en sw.js todos los archivos, y la versión solo cambia si cambia alguno', () => {
  const web = mkdtempSync(join(tmpdir(), 'alquimia-web-'));
  try {
    cpSync(fileURLToPath(WEB), web, { recursive: true });
    const publicado = () => {
      empaquetar(web);
      return JSON.parse(readFileSync(join(web, 'sw.js'), 'utf8').match(/^const PUBLICADO = (.*);$/m)[1]);
    };
    const uno = publicado();
    const deben = todos.filter((f) => !['index.html', 'sw.js', 'version.txt'].includes(f) && !f.endsWith('-OFL.txt'));
    assert.deepEqual(Object.keys(uno.archivos).sort(), ['./', ...deben].sort());
    assert.equal(publicado().version, uno.version);
    rmSync(join(web, 'iconos/propios/jamon.svg'));
    assert.notEqual(publicado().version, uno.version);
  } finally {
    rmSync(web, { recursive: true });
  }
});

test('en el repositorio, sw.js va sin copia, para ver los cambios al desarrollar', () => {
  assert.match(leer('sw.js'), /^const PUBLICADO = null;$/m);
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
