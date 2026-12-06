import assert from "node:assert/strict";
import { test } from "node:test";
import { contraste, revisarColores } from "../web/js/color.js";
import { nombreArchivo, normalizar } from "../web/js/enlace.js";

test("agrega https:// a un dominio sin esquema", () => {
  assert.deepEqual(normalizar("  github.com/oswa900 "), { valor: "https://github.com/oswa900", tipo: "enlace", agregado: true });
  assert.equal(normalizar("www.ejemplo.mx").valor, "https://www.ejemplo.mx");
  assert.equal(normalizar("localhost:8000/prueba").valor, "https://localhost:8000/prueba");
});

test("respeta lo que ya trae esquema", () => {
  for (const t of ["https://example.com", "http://example.com", "mailto:hola@example.com", "tel:+524611234567", "WIFI:T:WPA;S:Casa;P:clave;;"]) {
    assert.deepEqual(normalizar(t), { valor: t, tipo: "enlace", agregado: false });
  }
});

test("el texto que no es enlace se codifica tal cual", () => {
  assert.deepEqual(normalizar("Hola, mundo"), { valor: "Hola, mundo", tipo: "texto", agregado: false });
  assert.equal(normalizar("   ").tipo, "vacio");
});

test("nombre de archivo a partir del dominio", () => {
  assert.equal(nombreArchivo("https://www.github.com/oswa900"), "qr-github.com");
  assert.equal(nombreArchivo("mailto:hola@example.com"), "qr");
  assert.equal(nombreArchivo("Hola"), "qr");
});

test("contraste WCAG: negro sobre blanco es 21:1", () => {
  assert.equal(contraste("#000000", "#ffffff"), 21);
  assert.equal(contraste("#777777", "#777777"), 1);
});

test("avisa cuando los colores no se van a poder leer", () => {
  assert.equal(revisarColores("#000000", "#ffffff").nivel, "ok");
  assert.equal(revisarColores("#ffffff", "#000000").nivel, "aviso"); // invertido
  assert.equal(revisarColores("#cccccc", "#ffffff").nivel, "error");
  assert.equal(revisarColores("#8a8a8a", "#ffffff").nivel, "aviso"); // 3.4:1
});
