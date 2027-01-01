// Reglas del juego, sin nada de interfaz: se prueban con `node --test`.

// Se empieza sin pistas y se gana `gana` pistas cada `cada` descubrimientos.
export const DIFICULTADES = {
  facil: { nombre: 'Fácil', cada: 1, gana: 2 },
  medio: { nombre: 'Medio', cada: 1, gana: 1 },
  dificil: { nombre: 'Difícil', cada: 3, gana: 1 },
};

// Al completar una familia se gana su insignia y estas pistas, sea cual sea la dificultad.
export const PISTAS_POR_INSIGNIA = 10;

// Lo de esta familia de recetas.txt se puede crear, pero el juego no dice que existe hasta que se encuentra.
export const SECRETOS = 'Secretos';

// Donde se junta lo de otros temas que hace falta para los elegidos: se usa igual, pero no cuenta para el total.
export const INGREDIENTES = 'Ingredientes';

const clave = (ingredientes) => [...ingredientes].sort().join(' + ');

/** Todo lo que se puede llegar a tener partiendo de unos elementos. */
export function alcanzables(recetas, iniciales) {
  const tengo = new Set(iniciales);
  for (let antes = -1; antes !== tengo.size; ) {
    antes = tengo.size;
    for (const r of recetas) if (r.con.every((x) => tengo.has(x))) tengo.add(r.resultado);
  }
  return tengo;
}

/** Lee recetas.txt. Si hay erratas, lanza un único error con todas ellas. */
export function leerRecetas(texto) {
  const elementos = new Map(); // nombre -> { nombre, emoji, familia, frase }
  const familias = [];
  const antes = new Map(); // nombre anterior -> nombre de ahora
  const temas = new Map(); // tema -> sus familias: con cuáles se juega se elige al empezar
  const todas = []; // { con: [ingredientes], resultado, linea }
  const errores = [];
  let familia = null;

  texto.split('\n').forEach((cruda, i) => {
    const linea = cruda.trim();
    if (!linea || linea.startsWith('//')) return;
    if (linea.startsWith('#')) {
      const [, nombre, nota] = linea.match(/^#\s*(.*?)\s*(?:\((.*)\))?$/);
      familia = nombre;
      const [, tema] = nota?.match(/^tema: (.+)$/) ?? [];
      if (tema) temas.set(tema, [...(temas.get(tema) ?? []), familia]);
      else if (nota !== undefined) errores.push(`Línea ${i + 1}: no se entiende la nota «${nota}»`);
      if (familia !== SECRETOS && !familias.includes(familia)) familias.push(familia);
      return;
    }
    const [receta, frase = ''] = linea.split(' // ').map((s) => s.trim());
    const [cabeza, cola] = receta.split('=').map((s) => s.trim());
    const [, emoji, nombre, anterior] = cabeza.match(/^(\S+)\s+(.+?)(?:\s+\(antes (.+)\))?$/) ?? [];
    if (!nombre || !familia) return errores.push(`Línea ${i + 1}: no se entiende «${linea}»`);
    if (elementos.has(nombre)) return errores.push(`Línea ${i + 1}: «${nombre}» está repetido`);
    elementos.set(nombre, { nombre, emoji, familia, frase });
    if (anterior) antes.set(anterior, nombre);
    if (cola === undefined) return;
    for (const mezcla of cola.split('|')) {
      const [, juntos, aLaVez] = mezcla.match(/^(.*?)(\(a la vez\))?\s*$/);
      const con = juntos.split('+').map((s) => s.trim());
      if (con.length > 3) {
        errores.push(`Línea ${i + 1}: «${mezcla.trim()}» tiene más de 3 ingredientes`);
      } else todas.push({ con, resultado: nombre, linea: i + 1, aLaVez: !!aLaVez });
    }
  });

  for (const n of antes.keys()) if (elementos.has(n)) errores.push(`«${n}» no puede ser un nombre anterior: aún existe`);
  const porMezcla = new Map(); // mezcla -> sus recetas: una, o varias si salen a la vez
  for (const r of todas) {
    for (const x of new Set(r.con)) {
      if (!elementos.has(x)) errores.push(`Línea ${r.linea}: no existe el elemento «${x}»`);
    }
    if (r.con.length === 1) continue; // no es una mezcla: aparece con ese
    const k = clave(r.con);
    const otras = porMezcla.get(k) ?? [];
    if (otras.some((o) => !o.aLaVez || !r.aLaVez)) {
      errores.push(`Línea ${r.linea}: «${k}» ya da «${otras[0].resultado}»`);
    } else porMezcla.set(k, [...otras, r]);
  }
  for (const [k, [r, otra]] of porMezcla) {
    if (r.aLaVez && !otra) errores.push(`Línea ${r.linea}: «${k}» solo da «${r.resultado}»; sobra «(a la vez)»`);
  }

  const conReceta = new Set(todas.map((r) => r.resultado));
  const iniciales = [...elementos.keys()].filter((n) => !conReceta.has(n));
  // Los secretos se quedan fuera de `recetas`, de donde salen las siluetas, las pistas y lo que está agotado.
  const recetas = todas.filter((r) => elementos.get(r.resultado).familia !== SECRETOS);
  const posibles = alcanzables(recetas, iniciales);
  const conSecretos = alcanzables([...recetas, ...[...porMezcla.values()].flat()], iniciales);
  for (const { nombre: n, familia: f } of elementos.values()) {
    if (!(f === SECRETOS ? conSecretos : posibles).has(n)) errores.push(`«${n}» es imposible de conseguir`);
  }

  if (errores.length) throw new Error(errores.join('\n'));
  return { elementos, familias, recetas, porMezcla, iniciales, temas, antes };
}

/** Lo que se necesita para conseguir unos elementos: ellos y, de los demás, los menos posibles. */
function necesarios({ recetas, iniciales }, metas) {
  const caminos = new Map(iniciales.map((n) => [n, new Set([n])])); // elemento -> por dónde se llega antes a él
  for (let cambia = true; cambia;) {
    cambia = false;
    for (const { con, resultado } of recetas) {
      if (!con.every((x) => caminos.has(x))) continue;
      const camino = new Set(con.flatMap((x) => [...caminos.get(x)])).add(resultado);
      if (camino.size >= (caminos.get(resultado)?.size ?? Infinity)) continue;
      caminos.set(resultado, camino);
      cambia = true;
    }
  }
  let juntos = new Set([...iniciales, ...[...metas].flatMap((n) => [...caminos.get(n)])]);
  // Entre todos sobran algunos: se quita cada uno sin el que se siga llegando a todo.
  for (const n of [...juntos].reverse()) {
    if (metas.has(n) || iniciales.includes(n)) continue;
    const sinEl = alcanzables(recetas.filter((r) => r.resultado !== n && juntos.has(r.resultado)), iniciales);
    if ([...metas].every((m) => sinEl.has(m))) juntos = sinEl;
  }
  return juntos;
}

/** Los mismos datos sin unos temas. Lo que haga falta de ellos se queda, en la familia INGREDIENTES. */
export function sinTemas(datos, fuera) {
  const familias = [...datos.temas].filter(([t]) => !fuera.includes(t)).flatMap(([, suyas]) => suyas);
  if (!familias.length || ![...datos.temas.keys()].some((t) => fuera.includes(t))) return datos;
  const propios = [...datos.elementos.values()].filter((e) => familias.includes(e.familia)).map((e) => e.nombre);
  const quedan = necesarios(datos, new Set(propios));
  const deSecretos = [...datos.porMezcla.values()].flat().filter((r) => datos.elementos.get(r.resultado).familia === SECRETOS);
  const posibles = alcanzables(deSecretos, quedan);
  const vale = (r) => [r.resultado, ...r.con].every((n) => posibles.has(n));
  const enSuSitio = (e) => (familias.includes(e.familia) || e.familia === SECRETOS ? e : { ...e, familia: INGREDIENTES });
  return {
    ...datos,
    elementos: new Map([...datos.elementos].filter(([n]) => posibles.has(n)).map(([n, e]) => [n, enSuSitio(e)])),
    familias: [...datos.familias.filter((f) => familias.includes(f)), INGREDIENTES],
    recetas: datos.recetas.filter(vale),
    porMezcla: new Map([...datos.porMezcla].map(([k, rs]) => [k, rs.filter(vale)]).filter(([, rs]) => rs.length)),
  };
}

/** Una partida guardada, con los nombres de ahora en lugar de los anteriores. */
function renombrar(guardado, antes) {
  const { hallados = [], probadas = [], compradas = {} } = guardado;
  const ahora = (n) => antes.get(n) ?? n;
  const alDia = (x) => (x.con ? { ...x, con: x.con.map(ahora) } : x);
  return {
    ...guardado,
    hallados: hallados.map((h) => ({ ...alDia(h), nombre: ahora(h.nombre) })),
    probadas: probadas.map((k) => clave(k.split(' + ').map(ahora))),
    compradas: Object.fromEntries(Object.entries(compradas).map(([n, c]) => [ahora(n), alDia(c)])),
  };
}

/**
 * Lee una copia de la partida que viene de un archivo. Lanza un error si no lo es: puede ser cualquier cosa.
 */
export function leerCopia(datos, texto) {
  const guardado = JSON.parse(texto);
  if (!Object.hasOwn(DIFICULTADES, guardado.dificultad) || !Number.isInteger(guardado.pistas) || !guardado.hallados.length) {
    throw new Error('No es una partida');
  }
  return new Partida(datos, guardado);
}

export class Partida {
  /** @param guardado lo que devolvió `exportar()`, o solo una parte; sin nada, se empieza de cero */
  constructor(datos, guardado) {
    const { dificultad = 'medio', pistas = 0, hallados = [], probadas = [], compradas = {}, insignias = [], sin = null } = renombrar(guardado ?? {}, datos.antes);
    this.sin = sin; // los temas con los que no se juega; null si aún no se ha elegido
    const todo = datos;
    datos = this.datos = sinTemas(todo, sin ?? []);
    // Lo ganado en los temas que ahora no se juegan se guarda por si vuelven.
    this.apartado = {
      hallados: hallados.filter((h) => todo.elementos.has(h.nombre) && !datos.elementos.has(h.nombre)),
      insignias: insignias.filter((f) => todo.familias.includes(f) && !datos.familias.includes(f)),
    };
    this.dificultad = dificultad;
    this.pistas = pistas;
    this.hallados = new Map(datos.iniciales.map((n) => [n, { nombre: n }]));
    // Se ignora lo que ya no exista en recetas.txt, para poder editarlo a media partida.
    for (const h of hallados) {
      if (datos.elementos.has(h.nombre)) this.hallados.set(h.nombre, h);
    }
    this.probadas = new Set(probadas); // mezclas ya intentadas, salieran o no
    // resultado -> { con: [ingredientes], vistos: cuántos se han comprado, nombre: si se compró }
    this.compradas = new Map();
    for (const [nombre, c] of Object.entries(compradas)) {
      const receta = datos.porMezcla.get(clave(c.con))?.find((r) => r.resultado === nombre);
      if (this.#posible(receta)) this.compradas.set(nombre, c);
      else this.pistas += c.vistos + (c.nombre ? 1 : 0); // esa receta ha cambiado: se devuelven
    }
    for (const n of [...this.hallados.keys()]) this.#traer(n);
    this.insignias = new Set(insignias.filter((f) => datos.familias.includes(f)));
    // Una familia también se completa si se borra de recetas.txt lo que faltaba.
    for (const f of this.premiables) this.#premiar(f);
  }

  exportar() {
    return {
      dificultad: this.dificultad,
      pistas: this.pistas,
      hallados: [...this.hallados.values(), ...this.apartado.hallados],
      probadas: [...this.probadas],
      compradas: Object.fromEntries(this.compradas),
      insignias: [...this.insignias, ...this.apartado.insignias],
      sin: this.sin,
    };
  }

  get reglas() { return DIFICULTADES[this.dificultad]; }
  /** Lo descubierto mezclando: ni lo inicial ni lo que apareció solo. */
  get aciertos() { return [...this.hallados.values()].filter((h) => h.con?.length !== 1).length - this.datos.iniciales.length; }
  /** Si se ha descubierto todo; los secretos no hacen falta. */
  get completa() {
    const { hallados, total } = this.avance('');
    return hallados === total;
  }

  esSecreto(nombre) { return this.datos.elementos.get(nombre).familia === SECRETOS; }
  /** Los secretos encontrados. */
  get secretos() { return [...this.hallados.keys()].filter((n) => this.esSecreto(n)); }

  /** Si queda algún secreto por encontrar. */
  get quedanSecretos() { return [...this.datos.elementos.keys()].some((n) => this.esSecreto(n) && !this.hallados.has(n)); }

  /** Familias con insignia: todas menos la de lo prestado y las que se tienen completas desde el principio. */
  get premiables() {
    const { familias, elementos, iniciales } = this.datos;
    return familias.filter((f) => f !== INGREDIENTES && [...elementos.values()].some((e) => e.familia === f && !iniciales.includes(e.nombre)));
  }

  /** Lo descubierto de cada familia, sin los secretos: Map familia -> { hallados, total } */
  progreso() {
    const cuenta = new Map(this.datos.familias.map((f) => [f, { hallados: 0, total: 0 }]));
    for (const { nombre, familia } of this.datos.elementos.values()) {
      const c = cuenta.get(familia);
      if (!c) continue; // un secreto
      c.total += 1;
      if (this.hallados.has(nombre)) c.hallados += 1;
    }
    return cuenta;
  }

  /** Lo descubierto de una familia o, con '', de todo menos lo prestado: { hallados, total } */
  avance(familia) {
    const progreso = this.progreso();
    if (familia) return progreso.get(familia);
    progreso.delete(INGREDIENTES);
    const suma = (que) => [...progreso.values()].reduce((s, c) => s + c[que], 0);
    return { hallados: suma('hallados'), total: suma('total') };
  }

  /** Una familia se abre al descubrir su primer elemento. */
  abierta(familia) { return this.avance(familia).hallados > 0; }

  /** Los que aún pueden dar algo nuevo. Los demás están agotados: todo lo que sale de ellos ya se tiene. */
  get utiles() {
    return new Set(this.datos.recetas.filter((r) => !this.hallados.has(r.resultado)).flatMap((r) => r.con));
  }

  /** Con qué se descubrió: [ingredientes], o null si es inicial o la receta ya no existe. */
  origen(nombre) {
    const { con } = this.hallados.get(nombre);
    if (con?.length === 1) return this.datos.elementos.has(con[0]) ? con : null; // apareció con ese
    return con && this.resultados(con).includes(nombre) ? con : null;
  }

  /** Una receta suya que ya se podría hacer: [ingredientes], o null. */
  recetaPosible(nombre) {
    return [...this.datos.porMezcla.values()].flat()
      .find((r) => r.resultado === nombre && r.con.every((x) => this.hallados.has(x)))?.con ?? null;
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

  /** Si ya se ha intentado esa mezcla. No cuenta si ahora daría algo nuevo, por haber cambiado recetas.txt. */
  probada(ingredientes) {
    return this.probadas.has(clave(ingredientes)) && this.resultados(ingredientes).every((n) => this.hallados.has(n));
  }

  /** Los nombres de lo que da una mezcla, si da algo; solo se mira, no cuenta como probada. */
  resultados(ingredientes) {
    return (this.datos.porMezcla.get(clave(ingredientes)) ?? []).map((r) => r.resultado);
  }

  /**
   * Devuelve { resultado, salen, nuevo, repetida, trae, insignias, abre }: resultado es null si la mezcla no da nada,
   * salen, todos los que da a la vez, o solo los nuevos si hay alguno (resultado es el primero), repetida, si ya se había probado (y no da algo nuevo por haber cambiado recetas.txt), trae, los que aparecen
   * con él, insignias, las familias que se acaban de completar, y abre, la que se acaba de abrir, o null.
   */
  combinar(ingredientes) {
    const k = clave(ingredientes);
    const todos = this.resultados(ingredientes);
    const nuevos = todos.filter((n) => !this.hallados.has(n));
    const nuevo = nuevos.length > 0;
    const salen = nuevo ? nuevos : todos;
    const repetida = this.probada(ingredientes);
    this.probadas.add(k);
    let trae = [];
    let insignias = [];
    let abre = null;
    if (nuevo) {
      const cerradas = this.datos.familias.filter((f) => !this.abierta(f));
      for (const n of nuevos) {
        this.hallados.set(n, { nombre: n, con: ingredientes });
        this.compradas.delete(n);
        if (this.aciertos % this.reglas.cada === 0) this.pistas += this.reglas.gana;
      }
      trae = nuevos.flatMap((n) => this.#traer(n));
      insignias = this.premiables.filter((f) => this.#premiar(f));
      abre = cerradas.find((f) => this.abierta(f)) ?? null;
    }
    return { resultado: salen[0] ?? null, salen, nuevo, repetida, trae, insignias, abre };
  }

  /** Descubre lo que aparece solo al tener un elemento, y devuelve sus nombres. */
  #traer(nombre) {
    const trae = this.datos.recetas
      .filter((r) => r.con.length === 1 && r.con[0] === nombre && !this.hallados.has(r.resultado))
      .map((r) => r.resultado);
    for (const n of trae) {
      this.hallados.set(n, { nombre: n, con: [nombre] });
      this.compradas.delete(n);
    }
    return trae;
  }

  /** Todo lo que se puede descubrir ya con lo que se tiene, menos los secretos: [{ resultado, con, vistos, nombre }]. */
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
    const { hallados, total } = this.avance(familia);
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
