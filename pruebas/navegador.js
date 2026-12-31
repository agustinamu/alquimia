// Abre el juego en un Chrome sin ventana para probar la pantalla. Habla con él por su protocolo de depuración,
// que Node puede usar sin instalar nada. Si Chrome no está en un sitio habitual, se indica en la variable CHROME.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empaquetar } from '../herramientas/empaquetar.js';

export const CHROME = [
  process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((ruta) => ruta && existsSync(ruta));

const pausa = (ms) => new Promise((sigue) => { setTimeout(sigue, ms); });

const puertoLibre = () => new Promise((sigue) => {
  const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => sigue(port)); });
});

/** Espera a que un programa escriba algo que encaje con el patrón. */
const alDecir = (salida, patron) => new Promise((sigue, falla) => {
  let texto = '';
  salida.on('data', (trozo) => {
    texto += trozo;
    const m = texto.match(patron);
    if (m) sigue(m);
  });
  salida.on('end', () => falla(new Error(`No arrancó:\n${texto}`)));
});

export async function abrirNavegador() {
  // Se prueba una copia de web/ preparada como al publicar.
  const web = await mkdtemp(join(tmpdir(), 'alquimia-web-'));
  await cp(fileURLToPath(new URL('../web/', import.meta.url)), web, { recursive: true });
  empaquetar(web);
  const puerto = await puertoLibre();
  const servidor = spawn(process.execPath, [fileURLToPath(new URL('../herramientas/servir.js', import.meta.url))],
    { env: { ...process.env, PUERTO: puerto, CARPETA: web } });
  await alDecir(servidor.stdout, /http/);
  const origen = `http://localhost:${puerto}/`;

  const perfil = await mkdtemp(join(tmpdir(), 'alquimia-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank']);
  const [, direccion] = await alDecir(chrome.stderr, /DevTools listening on (\S+)/);
  const canal = new WebSocket(direccion);
  await new Promise((sigue) => { canal.onopen = sigue; });

  const pendientes = new Map();
  const errores = []; // los que salgan en la página
  let numero = 0;
  let sessionId;
  canal.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (method === 'Runtime.exceptionThrown') errores.push(params.exceptionDetails.exception?.description);
    const p = pendientes.get(id);
    pendientes.delete(id);
    if (error) p?.falla(new Error(error.message));
    else p?.sigue(result);
  };
  const pedir = (method, params = {}) => new Promise((sigue, falla) => {
    pendientes.set(++numero, { sigue, falla });
    canal.send(JSON.stringify({ id: numero, method, params, sessionId }));
  });

  const { targetId } = await pedir('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await pedir('Target.attachToTarget', { targetId, flatten: true }));
  await pedir('Runtime.enable');
  await pedir('Page.enable');
  await pedir('Emulation.setTouchEmulationEnabled', { enabled: true });

  /** Ejecuta una función dentro de la página, con estos argumentos, y devuelve lo que dé. */
  const enPagina = async (funcion, ...args) => {
    const { result, exceptionDetails } = await pedir('Runtime.evaluate', {
      expression: `(${funcion})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  /** Espera a que la función dé algo verdadero dentro de la página, y lo devuelve. */
  const hasta = async (funcion, ...args) => {
    for (const fin = Date.now() + 5000; Date.now() < fin; await pausa(20)) {
      const valor = await enPagina(funcion, ...args).catch(() => null); // al cambiar de página, falla un momento
      if (valor) return valor;
    }
    throw new Error(`No llegó a cumplirse: ${funcion}`);
  };

  const ir = async (ruta) => {
    await enPagina(() => { window.vieja = true; });
    await pedir('Page.navigate', { url: origen + ruta });
    await hasta(() => !window.vieja && document.readyState === 'complete');
  };

  return {
    errores, pedir, enPagina, hasta, ir,

    recargar: async () => {
      await ir('');
      await hasta(() => document.querySelector('.ficha'));
    },

    tamano: (width, height) => pedir('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 800 }),

    /** Pone el dedo en el centro de un elemento durante un tiempo. */
    async tocar(selector, ms = 30) {
      const punto = await enPagina((s) => {
        const e = document.querySelector(s);
        e.scrollIntoView({ block: 'center' });
        const r = e.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, selector);
      await pedir('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] });
      await pausa(ms);
      await pedir('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pausa(100);
    },

    /** Publica otra versión, con un cambio en un archivo; `aMedias`, sin que su huella esté aún al día. */
    async publicar({ aMedias = false } = {}) {
      const cambiar = () => appendFile(join(web, 'css/base.css'), '/* otra versión */\n');
      await cambiar();
      empaquetar(web);
      if (aMedias) await cambiar();
    },
    terminarDePublicar: () => empaquetar(web),

    /** El servidor acepta las conexiones, pero no contesta: como un móvil con mala cobertura. */
    colgarServidor: () => servidor.kill('SIGSTOP'),
    descolgarServidor: () => servidor.kill('SIGCONT'),
    pararServidor: () => new Promise((sigue) => { servidor.once('exit', sigue).kill(); }),

    async cerrar() {
      canal.close();
      servidor.kill();
      await new Promise((sigue) => { chrome.once('exit', sigue).kill(); });
      for (const carpeta of [perfil, web]) await rm(carpeta, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
