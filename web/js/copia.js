// Guardar la partida en un archivo y recuperarla, por ejemplo al cambiar de móvil.
import { $, crear, plural } from './dom.js';
import { estado, guardar } from './estado.js';
import { leerCopia } from './reglas.js';

let copia = null; // la partida del archivo elegido, o null si no es una copia

$('guardar-copia').addEventListener('click', () => {
  const archivo = new Blob([JSON.stringify(estado.partida.exportar())], { type: 'application/json' });
  const href = URL.createObjectURL(archivo);
  crear('a', { href, download: `alquimia-${new Date().toLocaleDateString('sv')}.json` }).click(); // sv: 2026-12-31
  setTimeout(() => URL.revokeObjectURL(href), 60_000); // cuando ya se haya descargado
  $('guardar-copia').querySelector('small').textContent = 'Búscala en las descargas de este dispositivo.';
});

$('recuperar-copia').addEventListener('click', () => $('archivo-copia').click());
$('archivo-copia').addEventListener('change', async ({ target }) => {
  const [archivo] = target.files;
  if (!archivo) return;
  const texto = await archivo.text();
  target.value = ''; // para poder elegir otra vez el mismo
  try { copia = leerCopia(estado.datos, texto); } catch { copia = null; }
  const tiene = (partida) => `${partida.hallados.size} elementos y ${plural(partida.pistas)}`;
  $('recuperacion-titulo').textContent = copia ? '¿Recuperar esta copia?' : 'Ese archivo no es una copia';
  $('recuperacion-texto').textContent = !copia ? 'Elige el que guardó el juego. Su nombre empieza por «alquimia».'
    : `Tiene ${tiene(copia)}.${estado.partida ? ` Sustituye a tu partida de ahora, que tiene ${tiene(estado.partida)}.` : ''}`;
  $('recuperar').hidden = !copia;
  $('ajustes').close();
  $('recuperacion').returnValue = '';
  $('recuperacion').showModal();
});
$('recuperacion').addEventListener('close', () => {
  if ($('recuperacion').returnValue !== 'si') return;
  if (guardar(copia)) location.reload();
});
