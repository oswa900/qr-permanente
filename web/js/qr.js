// Codificador de códigos QR (ISO/IEC 18004), modo byte, versiones 1 a 40.
// Sin dependencias: el mismo archivo corre en el navegador y en Node.
//
// Coordenadas: modulos[y][x], con el origen en la esquina superior izquierda.

/** Bits de formato de cada nivel de corrección de errores (tabla 12 de la norma). */
const FORMATO_NIVEL = { L: 1, M: 0, Q: 3, H: 2 };

/** Qué fracción del código puede dañarse y aun así leerse. */
export const NIVELES = {
  L: { nombre: "Bajo", recupera: 7 },
  M: { nombre: "Medio", recupera: 15 },
  Q: { nombre: "Alto", recupera: 25 },
  H: { nombre: "Máximo", recupera: 30 },
};

// Codewords de corrección por bloque y número de bloques, por versión (índice 1 a 40).
// prettier-ignore
const ECC_POR_BLOQUE = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
// prettier-ignore
const BLOQUES = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

export const VERSION_MIN = 1;
export const VERSION_MAX = 40;

export class TextoDemasiadoLargo extends Error {
  constructor(bytes, maximo, nivel) {
    super(`El enlace ocupa ${bytes} bytes y el máximo con corrección ${nivel} es ${maximo}.`);
    this.name = "TextoDemasiadoLargo";
    this.bytes = bytes;
    this.maximo = maximo;
  }
}

// ---------------------------------------------------------------- capacidad

/** Módulos disponibles para datos y corrección, sin patrones de función. */
function modulosDeDatos(version) {
  let n = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const alineacion = Math.floor(version / 7) + 2;
    n -= (25 * alineacion - 10) * alineacion - 55;
    if (version >= 7) n -= 36;
  }
  return n;
}

const codewordsTotales = (version) => Math.floor(modulosDeDatos(version) / 8);
const codewordsDeDatos = (version, nivel) =>
  codewordsTotales(version) - ECC_POR_BLOQUE[nivel][version] * BLOQUES[nivel][version];

/** Bits del contador de caracteres en modo byte. */
const bitsContador = (version) => (version <= 9 ? 8 : 16);

/** Cuántos bytes caben en una versión con cierto nivel de corrección. */
export function capacidad(version, nivel) {
  return Math.floor((codewordsDeDatos(version, nivel) * 8 - 4 - bitsContador(version)) / 8);
}

// ---------------------------------------------------------------- Reed-Solomon en GF(256)

function multiplicar(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

export function divisorRS(grado) {
  const r = new Array(grado).fill(0);
  r[grado - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < grado; j++) {
      r[j] = multiplicar(r[j], raiz);
      if (j + 1 < grado) r[j] ^= r[j + 1];
    }
    raiz = multiplicar(raiz, 0x02);
  }
  return r;
}

export function restoRS(datos, divisor) {
  const r = new Array(divisor.length).fill(0);
  for (const b of datos) {
    const factor = b ^ r.shift();
    r.push(0);
    divisor.forEach((d, i) => (r[i] ^= multiplicar(d, factor)));
  }
  return r;
}

// ---------------------------------------------------------------- datos

function codewords(bytes, version, nivel) {
  const bits = [];
  const poner = (valor, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  poner(0b0100, 4); // modo byte
  poner(bytes.length, bitsContador(version));
  for (const b of bytes) poner(b, 8);

  const cupo = codewordsDeDatos(version, nivel) * 8;
  poner(0, Math.min(4, cupo - bits.length)); // terminador
  poner(0, (8 - (bits.length % 8)) % 8);
  for (let relleno = 0xec; bits.length < cupo; relleno ^= 0xec ^ 0x11) poner(relleno, 8);

  const salida = [];
  for (let i = 0; i < bits.length; i += 8) salida.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  return salida;
}

/** Divide en bloques, agrega la corrección de cada uno y los intercala. */
function conCorreccion(datos, version, nivel) {
  const nBloques = BLOQUES[nivel][version];
  const eccLen = ECC_POR_BLOQUE[nivel][version];
  const total = codewordsTotales(version);
  const cortos = nBloques - (total % nBloques);
  const largoCorto = Math.floor(total / nBloques);
  const divisor = divisorRS(eccLen);

  const bloques = [];
  for (let i = 0, k = 0; i < nBloques; i++) {
    const n = largoCorto - eccLen + (i < cortos ? 0 : 1);
    const dat = datos.slice(k, k + n);
    k += n;
    const ecc = restoRS(dat, divisor);
    if (i < cortos) dat.push(0); // hueco para que todos midan lo mismo
    bloques.push(dat.concat(ecc));
  }

  const salida = [];
  for (let i = 0; i < bloques[0].length; i++) {
    bloques.forEach((b, j) => {
      if (i !== largoCorto - eccLen || j >= cortos) salida.push(b[i]);
    });
  }
  return salida;
}

// ---------------------------------------------------------------- matriz

export function posicionesAlineacion(version) {
  if (version === 1) return [];
  const n = Math.floor(version / 7) + 2;
  const paso = Math.floor((version * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
  const pos = [6];
  for (let p = version * 4 + 10; pos.length < n; p -= paso) pos.splice(1, 0, p);
  return pos;
}

class Matriz {
  constructor(version) {
    this.tamano = version * 4 + 17;
    this.modulos = Array.from({ length: this.tamano }, () => new Array(this.tamano).fill(false));
    this.funcion = Array.from({ length: this.tamano }, () => new Array(this.tamano).fill(false));
  }

  fijar(x, y, oscuro) {
    this.modulos[y][x] = oscuro;
    this.funcion[y][x] = true;
  }

  patronesDeFuncion(version) {
    const t = this.tamano;
    for (let i = 0; i < t; i++) {
      this.fijar(6, i, i % 2 === 0);
      this.fijar(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [t - 4, 3], [3, t - 4]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= t || y >= t) continue;
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          this.fijar(x, y, d !== 2 && d !== 4);
        }
      }
    }
    const pos = posicionesAlineacion(version);
    const ultimo = pos.length - 1;
    pos.forEach((px, i) => pos.forEach((py, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === ultimo) || (i === ultimo && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) this.fijar(px + dx, py + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }));
    this.formato("M", 0); // reserva el lugar; se reescribe con la máscara elegida
    this.version(version);
  }

  formato(nivel, mascara) {
    const dato = (FORMATO_NIVEL[nivel] << 3) | mascara;
    let r = dato;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((dato << 10) | r) ^ 0x5412;
    const bit = (i) => ((bits >>> i) & 1) === 1;
    const t = this.tamano;
    for (let i = 0; i <= 5; i++) this.fijar(8, i, bit(i));
    this.fijar(8, 7, bit(6));
    this.fijar(8, 8, bit(7));
    this.fijar(7, 8, bit(8));
    for (let i = 9; i < 15; i++) this.fijar(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) this.fijar(t - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) this.fijar(8, t - 15 + i, bit(i));
    this.fijar(8, t - 8, true); // módulo oscuro fijo
  }

  version(version) {
    if (version < 7) return;
    let r = version;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (version << 12) | r;
    for (let i = 0; i < 18; i++) {
      const oscuro = ((bits >>> i) & 1) === 1;
      const a = this.tamano - 11 + (i % 3), b = Math.floor(i / 3);
      this.fijar(a, b, oscuro);
      this.fijar(b, a, oscuro);
    }
  }

  /** Recorre la matriz en zigzag de dos columnas, de abajo hacia arriba y de regreso. */
  colocar(datos) {
    const t = this.tamano;
    let i = 0;
    for (let derecha = t - 1; derecha >= 1; derecha -= 2) {
      if (derecha === 6) derecha = 5; // salta la columna de sincronía
      const sube = ((derecha + 1) & 2) === 0;
      for (let v = 0; v < t; v++) {
        const y = sube ? t - 1 - v : v;
        for (let j = 0; j < 2; j++) {
          const x = derecha - j;
          if (this.funcion[y][x] || i >= datos.length * 8) continue;
          this.modulos[y][x] = ((datos[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
    }
  }

  enmascarar(mascara) {
    const prueba = MASCARAS[mascara];
    for (let y = 0; y < this.tamano; y++) {
      for (let x = 0; x < this.tamano; x++) {
        if (!this.funcion[y][x] && prueba(x, y)) this.modulos[y][x] = !this.modulos[y][x];
      }
    }
  }
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// ---------------------------------------------------------------- penalización (sección 7.8.3)

/**
 * Rachas de una fila o columna como [oscuro, largo]. Afuera del código hay zona clara, así que
 * cada orilla suma una racha clara larga (del tamaño del código) para la regla N3.
 */
function rachas(linea) {
  const r = [[false, linea.length]];
  for (const c of linea) {
    const ultima = r[r.length - 1];
    if (ultima[0] === c) ultima[1]++;
    else r.push([c, 1]);
  }
  const ultima = r[r.length - 1];
  if (ultima[0]) r.push([false, linea.length]);
  else ultima[1] += linea.length;
  return r;
}

function penalizarLinea(linea) {
  const r = rachas(linea);
  let p = 0;
  // N1: cinco o más módulos seguidos del mismo color (las orillas no cuentan).
  let racha = 1;
  for (let i = 1; i <= linea.length; i++) {
    if (i < linea.length && linea[i] === linea[i - 1]) racha++;
    else {
      if (racha >= 5) p += racha - 2;
      racha = 1;
    }
  }
  // N3: oscuro-claro-oscuro-claro-oscuro en proporción 1:1:3:1:1, con cuatro claros de un lado.
  for (let k = 1; k + 5 < r.length; k++) {
    if (!r[k][0]) continue;
    const n = r[k][1];
    if (r[k + 1][1] !== n || r[k + 2][1] !== 3 * n || r[k + 3][1] !== n || r[k + 4][1] !== n) continue;
    const antes = r[k - 1][1], despues = r[k + 5][1];
    if (antes >= 4 * n && despues >= n) p += 40;
    if (despues >= 4 * n && antes >= n) p += 40;
  }
  return p;
}

export function penalizacion(modulos) {
  const t = modulos.length;
  let p = 0;
  for (let i = 0; i < t; i++) {
    p += penalizarLinea(modulos[i]);
    p += penalizarLinea(modulos.map((fila) => fila[i]));
  }
  let oscuros = 0;
  for (let y = 0; y < t; y++) {
    for (let x = 0; x < t; x++) {
      const c = modulos[y][x];
      if (c) oscuros++;
      if (x < t - 1 && y < t - 1 && c === modulos[y][x + 1] && c === modulos[y + 1][x] && c === modulos[y + 1][x + 1]) p += 3;
    }
  }
  const total = t * t;
  p += (Math.ceil(Math.abs(oscuros * 20 - total * 10) / total) - 1) * 10;
  return p;
}

// ---------------------------------------------------------------- API

/**
 * Codifica un texto (normalmente un enlace) en UTF-8.
 * @param {string} texto
 * @param {{nivel?: "L"|"M"|"Q"|"H", version?: number, mascara?: number}} opciones
 *   version y mascara se eligen solas si no se indican: la versión más chica que alcanza y la
 *   máscara con menor penalización.
 */
export function codificar(texto, { nivel = "M", version = null, mascara = null } = {}) {
  if (!(nivel in FORMATO_NIVEL)) throw new RangeError(`Nivel de corrección desconocido: ${nivel}`);
  const bytes = [...new TextEncoder().encode(texto)];

  let v = version;
  if (v == null) {
    for (v = VERSION_MIN; v <= VERSION_MAX && capacidad(v, nivel) < bytes.length; v++);
  }
  if (v > VERSION_MAX || capacidad(v, nivel) < bytes.length) {
    throw new TextoDemasiadoLargo(bytes.length, capacidad(version ?? VERSION_MAX, nivel), nivel);
  }

  const m = new Matriz(v);
  m.patronesDeFuncion(v);
  m.colocar(conCorreccion(codewords(bytes, v, nivel), v, nivel));

  let elegida = mascara;
  if (elegida == null) {
    let mejor = Infinity;
    for (let k = 0; k < MASCARAS.length; k++) {
      m.enmascarar(k);
      m.formato(nivel, k);
      const p = penalizacion(m.modulos);
      if (p < mejor) [mejor, elegida] = [p, k];
      m.enmascarar(k); // la máscara es XOR: aplicarla otra vez la quita
    }
  }
  m.enmascarar(elegida);
  m.formato(nivel, elegida);

  return { version: v, nivel, mascara: elegida, tamano: m.tamano, bytes: bytes.length, modulos: m.modulos };
}
