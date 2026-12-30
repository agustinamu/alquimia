// Al abrirse, el juego ya trae lo último. Pero instalado puede quedarse días en segundo plano:
// al volver a él se mira si se ha publicado otra versión y, si es así, se recarga. La partida no se toca.
import { estado } from './estado.js';

// version.txt lo escribe cada publicación (.github/workflows/deploy.yml). Sin conexión llega la copia: la misma.
const publicada = () => fetch('version.txt', { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
const abierta = publicada();

document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return;
  const [esta, ultima] = await Promise.all([abierta, publicada()]);
  // Con una mezcla a medias o una ventana abierta, se deja para la próxima vez.
  const ocupado = estado.mezcla.length === 1 || document.querySelector('dialog[open]');
  if (esta && ultima && esta !== ultima && !ocupado) location.reload();
});
