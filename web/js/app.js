import { revisarColores } from "./color.js";
import { nombreArchivo, normalizar } from "./enlace.js";
import { dibujar, escala, MARGEN_NORMA, svg } from "./exportar.js";
import { codificar, NIVELES, TextoDemasiadoLargo } from "./qr.js";

const $ = (id) => document.getElementById(id);
const COLORES_INICIALES = { frente: "#000000", fondo: "#ffffff" };
const GUARDADO = "qr-permanente:opciones";
const NOTA_INICIAL = $("nota-enlace").textContent;

const PIE_NIVEL = {
  L: "Baja resiste hasta 7 % de daño. Da el código más simple; úsala en pantallas o papel limpio.",
  M: "Media resiste hasta 15 % de daño y sirve para casi todo. Más corrección hace el código más denso; úsala si se va a imprimir en algo que se raya o se moja.",
  Q: "Alta resiste hasta 25 % de daño. Buena para etiquetas en exteriores o superficies que se ensucian.",
  H: "Máxima resiste hasta 30 % de daño. El código queda más denso: imprímelo más grande.",
};

const ICONO_ALERTA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.6 2.6a1.6 1.6 0 0 1 2.8 0l7.1 12.6a1.6 1.6 0 0 1-1.4 2.4H2.9a1.6 1.6 0 0 1-1.4-2.4zM9 7v4.5h2V7zm1 6.2a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3z"/></svg>';

// ---------------------------------------------------------------- estado

function cargarOpciones() {
  const base = { nivel: "M", ...COLORES_INICIALES, margen: true, pixeles: 1024 };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(GUARDADO) ?? "{}") };
  } catch {
    return base;
  }
}

const opciones = cargarOpciones();
let actual = null; // { valor, qr } del código que se ve

function guardarOpciones() {
  try {
    localStorage.setItem(GUARDADO, JSON.stringify(opciones));
  } catch {
    // modo privado o almacenamiento lleno: las opciones solo duran esta visita
  }
}

const margen = () => (opciones.margen ? MARGEN_NORMA : 0);

// ---------------------------------------------------------------- vista

const vacio = $("vacio");
const lienzo = $("lienzo");

function nota(texto, tipo = "") {
  const n = $("nota-enlace");
  n.textContent = texto;
  n.dataset.tipo = tipo;
}

function mostrarVacio() {
  actual = null;
  lienzo.classList.remove("lleno");
  lienzo.replaceChildren(vacio);
  $("ficha").hidden = true;
  for (const id of ["descargar-png", "descargar-svg", "copiar"]) $(id).disabled = true;
}

function actualizar() {
  const entrada = $("enlace").value;
  $("limpiar").hidden = entrada === "";
  const n = normalizar(entrada);

  if (n.tipo === "vacio") {
    nota(NOTA_INICIAL);
    mostrarVacio();
  } else {
    let qr;
    try {
      qr = codificar(n.valor, { nivel: opciones.nivel });
    } catch (e) {
      if (!(e instanceof TextoDemasiadoLargo)) throw e;
      nota(`${e.message} Prueba con corrección más baja o con un enlace más corto.`, "error");
      mostrarVacio();
      qr = null;
    }
    if (qr) {
      if (n.agregado) nota(`Se codificará como ${n.valor}`);
      else if (n.tipo === "texto") nota("No parece un enlace: al escanearlo se verá este texto.");
      else nota(NOTA_INICIAL);
      actual = { valor: n.valor, qr };
      dibujarVista();
    }
  }
  revisarColoresElegidos();
  actualizarPiePng();
}

function dibujarVista() {
  const { qr, valor } = actual;
  lienzo.innerHTML = svg(qr.modulos, { margen: margen(), frente: opciones.frente, fondo: opciones.fondo, titulo: `Código QR de ${valor}` });
  lienzo.classList.add("lleno");
  $("ficha-modulos").textContent = `${qr.tamano} × ${qr.tamano}`;
  $("ficha-bytes").textContent = `${qr.bytes} ${qr.bytes === 1 ? "byte" : "bytes"}`;
  $("ficha-dano").textContent = `${NIVELES[qr.nivel].recupera} %`;
  $("ficha").hidden = false;
  for (const id of ["descargar-png", "descargar-svg", "copiar"]) $(id).disabled = false;
}

function revisarColoresElegidos() {
  const r = revisarColores(opciones.frente, opciones.fondo);
  const alerta = $("alerta-color");
  alerta.hidden = r.nivel === "ok";
  alerta.dataset.nivel = r.nivel;
  alerta.innerHTML = r.nivel === "ok" ? "" : `${ICONO_ALERTA}<span></span>`;
  if (r.nivel !== "ok") alerta.querySelector("span").textContent = r.mensaje;
  $("restablecer").hidden = opciones.frente === COLORES_INICIALES.frente && opciones.fondo === COLORES_INICIALES.fondo;
}

function actualizarPiePng() {
  const base = "Para imprimir, el SVG se ve nítido a cualquier tamaño.";
  if (!actual) return void ($("pie-png").textContent = base);
  const { modulos } = actual.qr;
  const lado = (modulos.length + 2 * margen()) * escala(modulos, margen(), opciones.pixeles);
  $("pie-png").textContent = `Se descargará de ${lado} × ${lado} px. ${base}`;
}

// ---------------------------------------------------------------- controles

/** Control segmentado accesible: un grupo de radios con flechas y foco itinerante. */
function segmentado(contenedor, valorInicial, alCambiar) {
  const botones = [...contenedor.querySelectorAll("button")];
  const elegir = (boton, enfocar = false) => {
    for (const b of botones) {
      const si = b === boton;
      b.setAttribute("aria-checked", String(si));
      b.tabIndex = si ? 0 : -1;
    }
    if (enfocar) boton.focus();
    alCambiar(boton.dataset.valor);
  };
  for (const b of botones) {
    const si = b.dataset.valor === String(valorInicial);
    b.setAttribute("aria-checked", String(si));
    b.tabIndex = si ? 0 : -1;
    b.addEventListener("click", () => elegir(b));
    b.addEventListener("keydown", (e) => {
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      elegir(botones[(botones.indexOf(b) + paso + botones.length) % botones.length], true);
    });
  }
}

segmentado($("nivel"), opciones.nivel, (v) => {
  opciones.nivel = v;
  $("pie-codigo").textContent = PIE_NIVEL[v];
  guardarOpciones();
  actualizar();
});
segmentado($("pixeles"), opciones.pixeles, (v) => {
  opciones.pixeles = Number(v);
  guardarOpciones();
  actualizarPiePng();
});

$("pie-codigo").textContent = PIE_NIVEL[opciones.nivel];
$("frente").value = opciones.frente;
$("fondo").value = opciones.fondo;
$("margen").checked = opciones.margen;

for (const id of ["frente", "fondo"]) {
  $(id).addEventListener("input", (e) => {
    opciones[id] = e.target.value;
    guardarOpciones();
    actualizar();
  });
}
$("margen").addEventListener("change", (e) => {
  opciones.margen = e.target.checked;
  guardarOpciones();
  actualizar();
});
$("restablecer").addEventListener("click", () => {
  Object.assign(opciones, COLORES_INICIALES);
  $("frente").value = opciones.frente;
  $("fondo").value = opciones.fondo;
  guardarOpciones();
  actualizar();
  $("frente").focus();
});

$("enlace").addEventListener("input", actualizar);
$("limpiar").addEventListener("click", () => {
  $("enlace").value = "";
  actualizar();
  $("enlace").focus();
});

// ---------------------------------------------------------------- descarga y copia

function guardarArchivo(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function png() {
  const canvas = document.createElement("canvas");
  dibujar(canvas, actual.qr.modulos, { margen: margen(), frente: opciones.frente, fondo: opciones.fondo, pixeles: opciones.pixeles });
  return new Promise((listo, falla) => canvas.toBlob((b) => (b ? listo(b) : falla(new Error("No se pudo crear la imagen."))), "image/png"));
}

/** Cambia el texto del botón un momento para confirmar la acción. */
function confirmar(boton, texto) {
  const original = boton.dataset.original ?? boton.textContent;
  boton.dataset.original = original;
  boton.textContent = texto;
  clearTimeout(boton._temporizador);
  boton._temporizador = setTimeout(() => (boton.textContent = original), 2000);
}

$("descargar-png").addEventListener("click", async () => {
  guardarArchivo(await png(), `${nombreArchivo(actual.valor)}.png`);
  confirmar($("descargar-png"), "PNG descargado");
});
$("descargar-svg").addEventListener("click", () => {
  const texto = svg(actual.qr.modulos, { margen: margen(), frente: opciones.frente, fondo: opciones.fondo, titulo: `Código QR de ${actual.valor}` });
  guardarArchivo(new Blob([texto], { type: "image/svg+xml" }), `${nombreArchivo(actual.valor)}.svg`);
  confirmar($("descargar-svg"), "SVG descargado");
});

if (navigator.clipboard?.write && "ClipboardItem" in window) {
  $("copiar").hidden = false;
  $("copiar").addEventListener("click", async () => {
    try {
      // Safari pide la promesa directamente, sin esperar el blob antes.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
      confirmar($("copiar"), "Imagen copiada");
    } catch {
      confirmar($("copiar"), "No se pudo copiar");
    }
  });
}

actualizar();
if (matchMedia("(pointer: fine)").matches) $("enlace").focus();
