// Dibuja la matriz del código como SVG (vectorial, para imprimir) o en un canvas (PNG).

/** Zona de silencio que pide la norma alrededor del código, en módulos. */
export const MARGEN_NORMA = 4;

/** Un trazo por cada racha horizontal de módulos oscuros: SVG chico y sin costuras. */
export function trazo(modulos, margen) {
  const partes = [];
  modulos.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      if (!fila[x]) continue;
      const inicio = x;
      while (x + 1 < fila.length && fila[x + 1]) x++;
      partes.push(`M${inicio + margen} ${y + margen}h${x - inicio + 1}v1h-${x - inicio + 1}z`);
    }
  });
  return partes.join("");
}

/**
 * @param {boolean[][]} modulos
 * @param {{margen?: number, frente?: string, fondo?: string, titulo?: string}} opciones
 */
export function svg(modulos, { margen = MARGEN_NORMA, frente = "#000000", fondo = "#ffffff", titulo = "" } = {}) {
  const lado = modulos.length + 2 * margen;
  const escapar = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges" role="img"${titulo ? ` aria-label="${escapar(titulo)}"` : ""}>`,
    `<rect width="${lado}" height="${lado}" fill="${fondo}"/>`,
    `<path fill="${frente}" d="${trazo(modulos, margen)}"/>`,
    "</svg>",
  ].join("");
}

/** Píxeles por módulo: entero, para que cada módulo quede nítido. */
export function escala(modulos, margen, pixeles) {
  return Math.max(1, Math.floor(pixeles / (modulos.length + 2 * margen)));
}

/** Dibuja en el canvas y devuelve el lado final en píxeles. */
export function dibujar(canvas, modulos, { margen = MARGEN_NORMA, frente = "#000000", fondo = "#ffffff", pixeles = 1024 } = {}) {
  const e = escala(modulos, margen, pixeles);
  const lado = (modulos.length + 2 * margen) * e;
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, lado, lado);
  ctx.fillStyle = frente;
  modulos.forEach((fila, y) => fila.forEach((oscuro, x) => {
    if (oscuro) ctx.fillRect((x + margen) * e, (y + margen) * e, e, e);
  }));
  return lado;
}
