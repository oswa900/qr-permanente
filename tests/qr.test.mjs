// El codificador debe dar exactamente los mismos módulos que qrcodegen (Nayuki, Python).
// Las referencias se generan con: python scripts/referencias.py
// Correr con: npm test
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { capacidad, codificar, divisorRS, posicionesAlineacion, restoRS, TextoDemasiadoLargo } from "../web/js/qr.js";

const { casos } = JSON.parse(readFileSync(new URL("./referencias.json", import.meta.url), "utf8"));
const filas = (modulos) => modulos.map((f) => f.map((c) => (c ? "1" : "0")).join(""));
const huella = (modulos) => createHash("sha256").update(filas(modulos).join("\n")).digest("hex");

function comparar(c) {
  const qr = codificar(c.texto, { nivel: c.nivel, version: c.version_pedida, mascara: c.mascara_pedida });
  assert.equal(qr.version, c.version, "versión");
  assert.equal(qr.mascara, c.mascara, "máscara");
  if (c.matriz) assert.deepEqual(filas(qr.modulos), c.matriz);
  assert.equal(huella(qr.modulos), c.huella, "módulos");
}

const grupos = {
  "elige versión y máscara igual que la referencia": (c) => c.version_pedida == null && c.mascara_pedida == null,
  "las 8 máscaras": (c) => c.version_pedida == null && c.mascara_pedida != null,
  "las 40 versiones en los 4 niveles": (c) => c.version_pedida != null,
};
for (const [nombre, filtro] of Object.entries(grupos)) {
  test(nombre, () => {
    const elegidos = casos.filter(filtro);
    assert.ok(elegidos.length > 0);
    for (const c of elegidos) {
      try {
        comparar(c);
      } catch (e) {
        e.message = `${c.texto.slice(0, 40)} · ${c.nivel} v${c.version_pedida ?? "auto"} m${c.mascara_pedida ?? "auto"}: ${e.message}`;
        throw e;
      }
    }
  });
}

test("Reed-Solomon: el ejemplo del anexo I de la norma (versión 1-M)", () => {
  // "01234567" en modo numérico, 1-M: 16 codewords de datos y 10 de corrección.
  const datos = [16, 32, 12, 86, 97, 128, 236, 17, 236, 17, 236, 17, 236, 17, 236, 17];
  const divisor = divisorRS(10);
  assert.deepEqual(divisor, [216, 194, 159, 111, 199, 94, 95, 113, 157, 193]);
  assert.deepEqual(restoRS(datos, divisor), [165, 36, 212, 193, 237, 54, 199, 135, 44, 85]);
});

test("posiciones de los patrones de alineación (anexo E)", () => {
  assert.deepEqual(posicionesAlineacion(1), []);
  assert.deepEqual(posicionesAlineacion(2), [6, 18]);
  assert.deepEqual(posicionesAlineacion(7), [6, 22, 38]);
  assert.deepEqual(posicionesAlineacion(32), [6, 34, 60, 86, 112, 138]);
  assert.deepEqual(posicionesAlineacion(40), [6, 30, 58, 86, 114, 142, 170]);
});

test("capacidad en bytes de las versiones extremas", () => {
  assert.equal(capacidad(1, "L"), 17);
  assert.equal(capacidad(1, "H"), 7);
  assert.equal(capacidad(40, "L"), 2953);
  assert.equal(capacidad(40, "H"), 1273);
});

test("un enlace que no cabe da un error claro", () => {
  assert.throws(() => codificar("x".repeat(2954), { nivel: "L" }), TextoDemasiadoLargo);
  assert.throws(() => codificar("x".repeat(1274), { nivel: "H" }), /máximo con corrección H es 1273/);
});

test("cuenta los bytes en UTF-8, no los caracteres", () => {
  assert.equal(codificar("ñ").bytes, 2);
  assert.equal(codificar("😀").bytes, 4);
});
