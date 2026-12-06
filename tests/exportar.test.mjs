import assert from "node:assert/strict";
import { test } from "node:test";
import { escala, svg, trazo } from "../web/js/exportar.js";
import { codificar } from "../web/js/qr.js";

test("une los módulos oscuros contiguos de una fila en un solo trazo", () => {
  assert.equal(trazo([[true, true, false, true]], 0), "M0 0h2v1h-2zM3 0h1v1h-1z");
  assert.equal(trazo([[false, true]], 4), "M5 4h1v1h-1z");
});

test("el SVG cubre exactamente los módulos oscuros", () => {
  const { modulos } = codificar("https://github.com/oswa900");
  const oscuros = modulos.flat().filter(Boolean).length;
  const area = [...trazo(modulos, 4).matchAll(/h(\d+)v1/g)].reduce((s, m) => s + Number(m[1]), 0);
  assert.equal(area, oscuros);
});

test("el SVG lleva la zona de silencio, los colores y un nombre accesible", () => {
  const { modulos, tamano } = codificar("https://example.com");
  const s = svg(modulos, { frente: "#1d1d1f", fondo: "#ffffff", titulo: 'Código QR de "ejemplo"' });
  assert.match(s, new RegExp(`viewBox="0 0 ${tamano + 8} ${tamano + 8}"`));
  assert.match(s, /fill="#1d1d1f"/);
  assert.match(s, /aria-label="Código QR de &quot;ejemplo&quot;"/);
  assert.match(svg(modulos, { margen: 0 }), new RegExp(`viewBox="0 0 ${tamano} ${tamano}"`));
});

test("la escala del PNG es un número entero de píxeles por módulo", () => {
  const modulos = codificar("https://example.com").modulos; // versión 2: 25 + 2 × 4 = 33 módulos
  assert.equal(escala(modulos, 4, 1024), 31);
  assert.equal(escala(modulos, 4, 10), 1);
});
