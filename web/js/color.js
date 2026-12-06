// Revisa que los colores elegidos se puedan escanear.

function canal(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa de un color #rrggbb (WCAG 2). */
export function luminancia(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(canal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

/**
 * Los lectores buscan módulos oscuros sobre fondo claro y necesitan diferencia de brillo.
 * @returns {{nivel: "ok"|"aviso"|"error", mensaje: string, contraste: number}}
 */
export function revisarColores(frente, fondo) {
  const c = contraste(frente, fondo);
  if (c < 2.5) {
    return { nivel: "error", contraste: c, mensaje: "Hay muy poca diferencia entre los colores: la mayoría de los lectores no lo va a leer." };
  }
  if (luminancia(frente) > luminancia(fondo)) {
    return { nivel: "aviso", contraste: c, mensaje: "El código es más claro que el fondo. Algunas cámaras no leen códigos invertidos." };
  }
  if (c < 4) {
    return { nivel: "aviso", contraste: c, mensaje: "Contraste bajo: pruébalo con varias cámaras antes de imprimirlo." };
  }
  return { nivel: "ok", contraste: c, mensaje: "" };
}
