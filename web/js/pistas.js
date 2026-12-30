// Las pistas: siluetas de lo que ya se puede descubrir y lo que se compra sobre cada una.
import { $, crear, plural } from './dom.js';
import { estado, guardar } from './estado.js';
import { familiaDe, icono, tonoDe } from './aspecto.js';
import { pintarSaldo } from './marcador.js';
import { ponerEnMesa } from './mesa.js';

let objetivo = null; // la silueta elegida

function pintarPistas() {
  const { partida } = estado;
  // Primero las que ya tienen pistas compradas. El resto, por el nombre al revés: un orden estable
  // en el que no se nota nada (el del archivo pondría juntas las de la misma familia).
  const alReves = (s) => [...s.resultado].reverse().join('');
  const tienePistas = (s) => s.vistos > 0 || s.nombre;
  const lista = partida.siluetas().sort((a, b) =>
    tienePistas(b) - tienePistas(a) || (alReves(a) < alReves(b) ? -1 : 1));
  pintarSaldo();
  $('saldo-dialogo').textContent = plural(partida.pistas);

  $('siluetas').replaceChildren(...lista.map((s, i) => {
    const nota = `Mezcla de ${s.con.length}${s.vistos ? ` · ${s.vistos} visto${s.vistos > 1 ? 's' : ''}` : ''}`;
    const boton = crear('button', {
      type: 'button',
      className: `ficha${tienePistas(s) ? ' con-pistas' : ''}`,
      aria: {
        pressed: s.resultado === objetivo,
        label: `${s.nombre ? s.resultado : `Silueta ${i + 1}`}, ${nota}`,
      },
    },
    icono(s.resultado, 'silueta'),
    // Un aro por ingrediente; relleno si ya se ha comprado.
    crear('span', { className: 'aros', aria: { hidden: true } }, ...s.con.map((_, j) => crear('i', { className: j < s.vistos ? 'visto' : '' }))),
    ...(s.nombre ? [s.resultado] : []),
    crear('small', { textContent: nota }));
    boton.addEventListener('click', () => {
      objetivo = s.resultado;
      pintarPistas();
      $('siluetas').children[i].focus({ preventScroll: true });
    });
    return boton;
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
  const familia = partida.reglas.familiaVisible ? familiaDe(s.resultado) : null;
  const comprar = (que, texto) => {
    const b = crear('button', { type: 'button', className: 'boton', textContent: `${texto} · 1 pista`, disabled: partida.pistas < 1 });
    b.addEventListener('click', () => {
      partida.comprar(s.resultado, que);
      guardar();
      pintarPistas();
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
    ...(familia ? [crear('p', { textContent: `Familia: ${familia}` })] : []),
    crear('div', { className: 'acciones' },
      ...(s.vistos < s.con.length ? [comprar('ingrediente', 'Ver un ingrediente')] : []),
      ...(s.nombre ? [] : [comprar('nombre', 'Ver el nombre')]),
      ...(s.vistos ? [probar] : [])),
  ];
}

$('abrir-pistas').addEventListener('click', () => {
  objetivo = null;
  pintarPistas();
  $('pistas').showModal();
});
