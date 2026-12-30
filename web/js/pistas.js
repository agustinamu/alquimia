// Las pistas: siluetas de lo que ya se puede descubrir y lo que se compra sobre cada una.
import { $, crear, plural } from './dom.js';
import { estado, guardar } from './estado.js';
import { familiaDe, icono, tonoDe } from './aspecto.js';
import { pintarListaSinMover } from './lista.js';
import { pintarSaldo } from './marcador.js';
import { ponerEnMesa } from './mesa.js';
import { fichaSilueta, siluetas } from './siluetas.js';

let objetivo = null; // la silueta elegida

function pintarPistas() {
  const { partida } = estado;
  const lista = siluetas();
  pintarSaldo();
  $('saldo-dialogo').textContent = plural(partida.pistas);

  $('siluetas').replaceChildren(...lista.map((s, i) => {
    const ficha = fichaSilueta(s, i);
    ficha.setAttribute('aria-pressed', s.resultado === objetivo);
    return ficha;
  }));

  const s = lista.find((x) => x.resultado === objetivo);
  $('detalle').className = s ? 'pizarra' : '';
  $('detalle').replaceChildren(...(s ? detalle(s) : [crear('p', {
    textContent: lista.length
      ? `Con lo que tienes ya puedes hacer ${lista.length === 1 ? 'este elemento' : `estos ${lista.length} elementos`}. Elige una silueta para comprar pistas sobre ella.`
      : 'No queda nada por descubrir.',
  })]));
}

function detalle(s) {
  const { partida } = estado;
  const comprar = (que, texto) => {
    const b = crear('button', { type: 'button', className: 'boton', textContent: `${texto} · 1 pista`, disabled: partida.pistas < 1 });
    b.addEventListener('click', () => {
      partida.comprar(s.resultado, que);
      guardar();
      pintarPistas();
      pintarListaSinMover();
      $('detalle').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    });
    return b;
  };
  const probar = crear('button', { type: 'button', className: 'boton principal', textContent: 'Probar' });
  probar.addEventListener('click', () => {
    $('pistas').close();
    ponerEnMesa(s.con.slice(0, s.vistos));
  });

  return [
    crear('div', { className: 'huecos' },
      ...s.con.map((n, i) => (i < s.vistos
        ? crear('span', { className: 'hueco', style: tonoDe(n) }, icono(n), n)
        : crear('span', { className: 'hueco vacio', textContent: '?' }))),
      crear('span', { className: 'signo', textContent: '=' }),
      crear('span', { className: 'hueco salida' }, icono(s.resultado, 'silueta'), s.nombre ? s.resultado : '¿?')),
    crear('p', { textContent: `Familia: ${familiaDe(s.resultado)}` }),
    crear('div', { className: 'acciones' },
      ...(s.vistos < s.con.length ? [comprar('ingrediente', 'Ver un ingrediente')] : []),
      ...(s.nombre ? [] : [comprar('nombre', 'Ver el nombre')]),
      ...(s.vistos ? [probar] : [])),
  ];
}

function abrirPistas(silueta = null) {
  objetivo = silueta;
  pintarPistas();
  $('pistas').showModal();
}

$('abrir-pistas').addEventListener('click', () => abrirPistas());
$('lista').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-silueta]');
  if (ficha) abrirPistas(ficha.dataset.silueta);
});
$('siluetas').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-silueta]');
  if (!ficha) return;
  objetivo = ficha.dataset.silueta;
  pintarPistas();
  $('siluetas').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
});
