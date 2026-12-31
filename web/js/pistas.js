// Las pistas: siluetas de lo que ya se puede descubrir y lo que se compra sobre cada una.
import { $, crear, plural } from './dom.js';
import { estado, guardar, ponerseAlDia } from './estado.js';
import { familiaDe, pieza, tonoDe } from './aspecto.js';
import { pintarListaSinMover } from './lista.js';
import { pintarMarcador } from './marcador.js';
import { ponerEnMesa } from './mesa.js';
import { preguntar } from './preferencias.js';
import { dibujoSilueta, fichaSilueta, siluetas } from './siluetas.js';

let objetivo = null; // la silueta elegida, si hay alguna
let porConfirmar = null; // la pista que se ha pedido y espera un sí: 'ingrediente' o 'nombre'

function elegirSilueta(nombre) {
  objetivo = nombre;
  porConfirmar = null;
  pintarPistas();
}

function pintarPistas() {
  const { partida } = estado;
  const lista = siluetas();
  pintarMarcador();
  $('saldo-dialogo').textContent = plural(partida.pistas);

  $('siluetas').replaceChildren(...lista.map((s, i) => {
    const ficha = fichaSilueta(s, i);
    ficha.setAttribute('aria-pressed', s.resultado === objetivo);
    return ficha;
  }));

  const elegida = lista.find((s) => s.resultado === objetivo);
  $('detalle').className = elegida ? 'pizarra' : '';
  $('detalle').replaceChildren(...(elegida ? detalle(elegida) : [crear('p', {
    textContent: lista.length ? 'Toca una silueta para comprar pistas sobre ella.' : 'No queda nada por descubrir.',
  })]));
}

function detalle(s) {
  const { partida } = estado;
  const resuelta = s.vistos === s.con.length; // ya se saben todos los ingredientes
  const boton = (textContent, onclick, props) => crear('button', { type: 'button', className: 'boton', textContent, onclick, ...props });
  const confirmar = (que) => {
    porConfirmar = que;
    pintarPistas();
    $('detalle').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  };
  const gastar = (que) => {
    ponerseAlDia();
    estado.partida.comprar(s.resultado, que);
    guardar();
    pintarListaSinMover();
    confirmar(null);
  };
  const comprar = (que, texto) => boton(texto, () => (preguntar() ? confirmar(que) : gastar(que)),
    { disabled: partida.pistas < 1, aria: { label: `${texto}, cuesta 1 pista` } });
  const probar = () => {
    $('pistas').close();
    ponerEnMesa(s.con.slice(0, s.vistos));
  };

  return [
    crear('div', { className: 'huecos' },
      ...s.con.map((n, i) => (i < s.vistos
        ? pieza('span', n, { className: 'hueco' })
        : crear('span', { className: 'hueco vacio', textContent: '?' }))),
      crear('span', { className: 'signo', textContent: '=' }),
      crear('span', { className: 'hueco salida', style: tonoDe(s.resultado) }, dibujoSilueta(s), ...(s.nombre ? [s.resultado] : []))),
    crear('p', {
      textContent: porConfirmar
        ? `¿Gastar 1 pista en ver ${porConfirmar === 'nombre' ? 'el nombre' : 'un ingrediente'}?`
        : `Familia: ${familiaDe(s.resultado)}`,
    }),
    crear('div', { className: 'acciones' }, ...(porConfirmar
      ? [boton('No', () => confirmar(null)), boton('Sí, gastarla', () => gastar(porConfirmar), { className: 'boton principal' })]
      : [
        ...(resuelta ? [] : [comprar('ingrediente', 'Ingrediente')]),
        ...(resuelta || s.nombre ? [] : [comprar('nombre', 'Nombre')]),
        ...(s.vistos ? [boton(resuelta ? 'Resolver' : 'Probar', probar, { className: 'boton principal' })] : []),
      ])),
  ];
}

function abrirPistas(silueta) {
  elegirSilueta(silueta);
  $('pistas').showModal();
}

$('abrir-pistas').addEventListener('click', () => abrirPistas(null));
$('lista').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-silueta]');
  if (ficha) abrirPistas(ficha.dataset.silueta);
});
$('siluetas').addEventListener('click', ({ target }) => {
  const ficha = target.closest('[data-silueta]');
  if (!ficha) return;
  elegirSilueta(ficha.dataset.silueta);
  $('siluetas').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
});
