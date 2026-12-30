// Al abrirse, el juego ya trae lo último. Pero instalado puede quedarse días en segundo plano:
// al volver a él se mira si se ha publicado otra versión y, si es así, se ofrece actualizar.
import { $, crear } from './dom.js';

// version.txt lo escribe cada publicación (.github/workflows/deploy.yml). Sin conexión llega la copia: la misma.
const publicada = () => fetch('version.txt', { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
const abierta = publicada();

document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return;
  const [esta, ultima] = await Promise.all([abierta, publicada()]);
  if (!esta || !ultima || esta === ultima || $('novedad').hasChildNodes()) return;
  $('novedad').append(crear('button', {
    type: 'button', className: 'boton principal', textContent: 'Hay una versión nueva · Actualizar', onclick: () => location.reload(),
  }));
});
