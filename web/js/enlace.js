// Limpia lo que la persona escribe antes de codificarlo.

const ESQUEMA = /^[a-z][a-z0-9+.-]*:/i;
const DOMINIO = /^(localhost|[^\s/:?#]+\.[a-z]{2,})(:\d+)?([/?#]\S*)?$/i;

/**
 * Un dominio sin esquema ("github.com/oswa900") recibe https:// para que el celular lo abra
 * como página y no como texto. Lo que ya trae esquema (https:, mailto:, tel:, WIFI:) o no
 * parece dominio se codifica tal cual.
 * @returns {{valor: string, tipo: "vacio"|"enlace"|"texto", agregado: boolean}}
 */
export function normalizar(texto) {
  const t = texto.trim();
  if (!t) return { valor: "", tipo: "vacio", agregado: false };
  if (ESQUEMA.test(t) && !DOMINIO.test(t)) return { valor: t, tipo: "enlace", agregado: false };
  if (DOMINIO.test(t)) return { valor: `https://${t}`, tipo: "enlace", agregado: true };
  return { valor: t, tipo: "texto", agregado: false };
}

/** Nombre de archivo a partir del dominio: qr-github.com. */
export function nombreArchivo(valor) {
  try {
    const host = new URL(valor).hostname.replace(/^www\./, "");
    if (host) return `qr-${host.replace(/[^a-z0-9.-]/gi, "")}`;
  } catch {
    // no es una URL: nombre genérico
  }
  return "qr";
}
