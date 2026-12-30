// Instalar el juego como app: con la ventana del navegador donde la hay (Chrome) o con una guía (iPhone).
import { $, crear } from './dom.js';
import { estado } from './estado.js';
import { invitado, ponerInvitado } from './preferencias.js';

const INVITAR_TRAS = 5; // descubrimientos

const { userAgent, maxTouchPoints } = navigator;
const iPhone = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1); // el iPad dice ser un Mac
const movil = iPhone || /Android/.test(userAgent);
let instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let oferta = null; // la ventana de instalar que presta el navegador; solo se puede usar una vez

function pintar() {
  $('instalar').hidden = instalada || !(oferta || movil);
  if (instalada) $('novedad').replaceChildren();
}

function instalar() {
  if (!oferta) return guia();
  oferta.prompt().catch(guia);
  oferta = null;
  pintar();
}

function guia() {
  for (const e of $('instalacion').querySelectorAll('[data-en]')) e.hidden = (e.dataset.en === 'iphone') !== iPhone;
  $('instalacion').showModal();
}

/** Con unos cuantos descubrimientos, invita a instalarlo, encima de la mezcla. Contestada, no vuelve a salir. */
export function invitar() {
  const hechos = estado.partida.hallados.size - estado.datos.iniciales.length;
  if (instalada || !movil || invitado() || hechos < INVITAR_TRAS || $('novedad').hasChildNodes()) return;
  const contestar = (haz) => () => {
    ponerInvitado();
    $('novedad').replaceChildren();
    haz?.();
  };
  $('novedad').append(
    crear('span', { textContent: '¿Lo quieres como app?' }),
    crear('button', { type: 'button', className: 'boton principal', textContent: 'Instalar', onclick: contestar(instalar) }),
    crear('button', { type: 'button', className: 'boton', textContent: '✕', onclick: contestar(), aria: { label: 'No instalar' } }));
}

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // la ofrece el juego, no el navegador por su cuenta
  oferta = e;
  pintar();
});
addEventListener('appinstalled', () => { instalada = true; pintar(); });
$('instalar').addEventListener('click', () => { $('ajustes').close(); instalar(); });
pintar();
