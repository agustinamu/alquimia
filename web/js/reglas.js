// Reglas del juego, sin nada de interfaz: se prueban con `node --test`.

// Se gana `gana` pistas cada `cada` descubrimientos.
export const DIFICULTADES = {
  facil: { nombre: 'Fácil', inicio: 6, cada: 1, gana: 2 },
  medio: { nombre: 'Medio', inicio: 3, cada: 1, gana: 1 },
  dificil: { nombre: 'Difícil', inicio: 1, cada: 3, gana: 1 },
};

// Al completar una familia se gana su insignia y estas pistas, sea cual sea la dificultad.
export const PISTAS_POR_INSIGNIA = 10;

const clave = (ingredientes) => [...ingredientes].sort().join(' + ');

/** Lee recetas.txt. Si hay erratas, lanza un único error con todas ellas. */
export function leerRecetas(texto) {
  const elementos = new Map(); // nombre -> { nombre, emoji, familia }
  const familias = [];
  const recetas = []; // { con: [ingredientes], resultado, linea }
  const errores = [];
  let familia = null;

  texto.split('\n').forEach((cruda, i) => {
    const linea = cruda.trim();
    if (!linea || linea.startsWith('//')) return;
    if (linea.startsWith('#')) {
      familia = linea.slice(1).trim();
      if (!familias.includes(familia)) familias.push(familia);
      return;
    }
    const [cabeza, cola] = linea.split('=').map((s) => s.trim());
    const [, emoji, nombre] = cabeza.match(/^(\S+)\s+(.+)$/) ?? [];
    if (!nombre || !familia) return errores.push(`Línea ${i + 1}: no se entiende «${linea}»`);
    if (elementos.has(nombre)) return errores.push(`Línea ${i + 1}: «${nombre}» está repetido`);
    elementos.set(nombre, { nombre, emoji, familia });
    if (cola === undefined) return;
    for (const mezcla of cola.split('|')) {
      const con = mezcla.split('+').map((s) => s.trim());
      if (con.length < 2 || con.length > 3) {
        errores.push(`Línea ${i + 1}: «${mezcla.trim()}» debe tener 2 o 3 ingredientes`);
      } else recetas.push({ con, resultado: nombre, linea: i + 1 });
    }
  });

  const porMezcla = new Map();
  for (const r of recetas) {
    for (const x of new Set(r.con)) {
      if (!elementos.has(x)) errores.push(`Línea ${r.linea}: no existe el elemento «${x}»`);
    }
    const k = clave(r.con);
    if (porMezcla.has(k)) {
      errores.push(`Línea ${r.linea}: «${k}» ya da «${porMezcla.get(k).resultado}»`);
    } else porMezcla.set(k, r);
  }

  const conReceta = new Set(recetas.map((r) => r.resultado));
  const iniciales = [...elementos.keys()].filter((n) => !conReceta.has(n));
  const alcanzables = new Set(iniciales);
  for (let antes = -1; antes !== alcanzables.size; ) {
    antes = alcanzables.size;
    for (const r of recetas) {
      if (r.con.every((x) => alcanzables.has(x))) alcanzables.add(r.resultado);
    }
  }
  for (const n of elementos.keys()) {
    if (!alcanzables.has(n)) errores.push(`«${n}» es imposible de conseguir`);
  }

  if (errores.length) throw new Error(errores.join('\n'));
  return { elementos, familias, recetas, porMezcla, iniciales };
}

export class Partida {
  /** @param guardado lo que devolvió `exportar()`, o null para empezar de cero */
  constructor(datos, { dificultad = 'medio', guardado = null } = {}) {
    this.datos = datos;
    this.dificultad = guardado?.dificultad ?? dificultad;
    this.pistas = guardado?.pistas ?? this.reglas.inicio;
    this.hallados = new Map(datos.iniciales.map((n) => [n, { nombre: n }]));
    // Se ignora lo que ya no exista en recetas.txt, para poder editarlo a media partida.
    for (const h of guardado?.hallados ?? []) {
      if (datos.elementos.has(h.nombre)) this.hallados.set(h.nombre, h);
    }
    // Mezclas ya intentadas, salieran o no. Las partidas antiguas solo recuerdan las que salieron.
    this.probadas = new Set(guardado?.probadas
      ?? [...this.hallados.values()].filter((h) => h.con).map((h) => clave(h.con)));
    // resultado -> { con: [ingredientes], vistos: cuántos se han comprado, nombre: si se compró }
    this.compradas = new Map(
      Object.entries(guardado?.compradas ?? {}).filter(([resultado, c]) =>
        !this.hallados.has(resultado) && this.#posible(datos.porMezcla.get(clave(c.con)))),
    );
    this.insignias = new Set((guardado?.insignias ?? []).filter((f) => datos.familias.includes(f)));
    // Las familias que ya estaban completas antes de que hubiera insignias también la ganan.
    for (const f of this.premiables) this.#premiar(f);
  }

  exportar() {
    return {
      v: 1,
      dificultad: this.dificultad,
      pistas: this.pistas,
      hallados: [...this.hallados.values()],
      probadas: [...this.probadas],
      compradas: Object.fromEntries(this.compradas),
      insignias: [...this.insignias],
    };
  }

  get reglas() { return DIFICULTADES[this.dificultad]; }
  get total() { return this.datos.elementos.size; }
  get aciertos() { return this.hallados.size - this.datos.iniciales.length; }
  get completa() { return this.hallados.size === this.total; }

  /** Familias con insignia: todas menos las que se tienen completas desde el principio. */
  get premiables() {
    const { familias, elementos, iniciales } = this.datos;
    return familias.filter((f) => [...elementos.values()].some((e) => e.familia === f && !iniciales.includes(e.nombre)));
  }

  /** Lo descubierto de cada familia: Map familia -> { hallados, total } */
  progreso() {
    const cuenta = new Map(this.datos.familias.map((f) => [f, { hallados: 0, total: 0 }]));
    for (const { nombre, familia } of this.datos.elementos.values()) {
      const c = cuenta.get(familia);
      c.total += 1;
      if (this.hallados.has(nombre)) c.hallados += 1;
    }
    return cuenta;
  }

  /** Familias abiertas: de las que ya se tiene o se puede descubrir algún elemento. */
  get abiertas() {
    const nombres = [...this.hallados.keys(), ...this.siluetas().map((s) => s.resultado)];
    return new Set(nombres.map((n) => this.datos.elementos.get(n).familia));
  }

  /** Agotado: todo lo que se puede hacer con él ya está descubierto. */
  agotado(nombre) {
    return !this.datos.recetas.some(
      (r) => r.con.includes(nombre) && !this.hallados.has(r.resultado),
    );
  }

  /** Con qué se descubrió: [ingredientes], o null si es inicial o la receta ya no existe. */
  origen(nombre) {
    const { con } = this.hallados.get(nombre);
    return con?.every((x) => this.datos.elementos.has(x)) ? con : null;
  }

  /** Cuántos elementos nuevos puede dar aún: `ya` con lo que se tiene, `luego` cuando haya algo más. */
  porSalir(nombre) {
    const ya = new Set();
    const todos = new Set();
    for (const r of this.datos.recetas) {
      if (!r.con.includes(nombre) || this.hallados.has(r.resultado)) continue;
      todos.add(r.resultado);
      if (this.#posible(r)) ya.add(r.resultado);
    }
    return { ya: ya.size, luego: todos.size - ya.size };
  }

  /** Lo que ya se sabe de una mezcla: null si no se ha probado, o { resultado } (null si no da nada). */
  conocida(ingredientes) {
    const k = clave(ingredientes);
    if (!this.probadas.has(k)) return null;
    const resultado = this.datos.porMezcla.get(k)?.resultado ?? null;
    // Si la receta se añadió al archivo después de probarla, hay que volver a mezclarla.
    return resultado && !this.hallados.has(resultado) ? null : { resultado };
  }

  /**
   * Devuelve { resultado, nuevo, insignia, abre }: resultado es null si la mezcla no da nada,
   * insignia es la familia que se acaba de completar, o null, y abre, las familias que se acaban de abrir.
   */
  combinar(ingredientes) {
    this.probadas.add(clave(ingredientes));
    const receta = this.datos.porMezcla.get(clave(ingredientes));
    if (!receta) return { resultado: null, nuevo: false, insignia: null, abre: [] };
    const { resultado } = receta;
    const nuevo = !this.hallados.has(resultado);
    let insignia = null;
    let abre = [];
    if (nuevo) {
      const antes = this.abiertas;
      this.hallados.set(resultado, { nombre: resultado, con: ingredientes, cuando: Date.now() });
      this.compradas.delete(resultado);
      if (this.aciertos % this.reglas.cada === 0) this.pistas += this.reglas.gana;
      const { familia } = this.datos.elementos.get(resultado);
      if (this.#premiar(familia)) insignia = familia;
      abre = [...this.abiertas].filter((f) => !antes.has(f));
    }
    return { resultado, nuevo, insignia, abre };
  }

  /** Lo que se puede descubrir ya con lo que se tiene: [{ resultado, con, vistos, nombre }] */
  siluetas() {
    const salida = new Map();
    for (const r of this.datos.recetas) {
      if (salida.has(r.resultado) || !this.#posible(r)) continue;
      const comprada = this.compradas.get(r.resultado);
      salida.set(r.resultado, {
        resultado: r.resultado,
        ...(comprada ?? { con: r.con, vistos: 0, nombre: false }),
      });
    }
    return [...salida.values()];
  }

  /** Gasta una pista en una silueta. `que` es 'ingrediente' o 'nombre'. */
  comprar(resultado, que) {
    const s = this.siluetas().find((x) => x.resultado === resultado);
    if (!s || this.pistas < 1) return false;
    if (que === 'nombre' ? s.nombre : s.vistos >= s.con.length) return false;
    this.compradas.set(resultado, {
      con: s.con,
      vistos: s.vistos + (que === 'ingrediente' ? 1 : 0),
      nombre: s.nombre || que === 'nombre',
    });
    this.pistas -= 1;
    return true;
  }

  /** Entrega la insignia de una familia si está completa y no se tenía. Una vez ganada, no se pierde. */
  #premiar(familia) {
    const { hallados, total } = this.progreso().get(familia);
    if (hallados < total || this.insignias.has(familia)) return false;
    this.insignias.add(familia);
    this.pistas += PISTAS_POR_INSIGNIA;
    return true;
  }

  #posible(receta) {
    return !!receta && !this.hallados.has(receta.resultado)
      && receta.con.every((x) => this.hallados.has(x));
  }
}
