// Prepara una carpeta web para publicarla: apunta en su sw.js todos los archivos del juego con su huella.
// La versión sale de esas huellas, así que lo que no toca el juego no es una versión nueva.
//   node herramientas/empaquetar.js web
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

const HUECO = /^const PUBLICADO = .*;$/m;
const FUERA = /^(sw\.js|version\.txt|.*-OFL\.txt)$/; // no hacen falta para jugar

export function empaquetar(web) {
  const archivos = Object.fromEntries(readdirSync(web, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
    .map((ruta) => [relative(web, ruta).replaceAll(sep, '/'), ruta])
    .filter(([nombre]) => !FUERA.test(nombre))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([nombre, ruta]) => [
      nombre === 'index.html' ? './' : nombre,
      `sha256-${createHash('sha256').update(readFileSync(ruta)).digest('base64')}`,
    ]));
  const version = createHash('sha256').update(JSON.stringify(archivos)).digest('hex').slice(0, 12);
  const sw = readFileSync(join(web, 'sw.js'), 'utf8');
  if (!HUECO.test(sw)) throw new Error('En sw.js no está la línea «const PUBLICADO = …;»');
  writeFileSync(join(web, 'sw.js'), sw.replace(HUECO, () => `const PUBLICADO = ${JSON.stringify({ version, archivos })};`));
}

if (argv[1] === fileURLToPath(import.meta.url)) empaquetar(argv[2]);
