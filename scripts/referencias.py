"""Genera tests/referencias.json para comprobar el codificador de web/js/qr.js.

La referencia es qrcodegen, la implementación de Nayuki que sigue la norma ISO/IEC 18004
al pie de la letra. Si el codificador del proyecto produce exactamente los mismos módulos
para los mismos datos, versión, nivel y máscara, es correcto.

No se usa segno porque, cuando el flujo de bits ya termina en un byte completo después del
terminador, agrega un byte 0x00 de más (write_padding_bits). Su código se lee igual, pero
sus módulos no coinciden con los de la norma.

Uso:
    pip install qrcodegen
    python scripts/referencias.py
"""

import hashlib
import json
from importlib.metadata import version as version_paquete
from pathlib import Path

from qrcodegen import QrCode, QrSegment

DESTINO = Path(__file__).resolve().parents[1] / "tests" / "referencias.json"
NIVELES = {"L": QrCode.Ecc.LOW, "M": QrCode.Ecc.MEDIUM, "Q": QrCode.Ecc.QUARTILE, "H": QrCode.Ecc.HIGH}

TEXTOS = [
    "https://example.com",
    "https://github.com/oswa900",
    "HTTPS://EXAMPLE.COM/A",
    "https://www.google.com/maps/place/Celaya,+Gto./@20.5222,-100.8122,13z",
    "https://es.wikipedia.org/wiki/Código_QR",
    "https://ejemplo.mx/búsqueda?q=niño&año=2026#sección",
    "mailto:hola@example.com?subject=Hola",
    "a",
    "https://example.com/mascara",
    "https://example.com/" + "x" * 300,
    "https://example.com/?d=" + "0123456789abcdef" * 60,
]


def filas(qr):
    return ["".join("1" if qr.get_module(x, y) else "0" for x in range(qr.get_size())) for y in range(qr.get_size())]


def caso(texto, nivel, version=None, mascara=None):
    qr = QrCode.encode_segments(
        [QrSegment.make_bytes(texto.encode("utf-8"))],
        NIVELES[nivel],
        minversion=version or 1,
        maxversion=version or 40,
        mask=-1 if mascara is None else mascara,
        boostecl=False,
    )
    m = filas(qr)
    return {
        "texto": texto,
        "nivel": nivel,
        "version_pedida": version,
        "mascara_pedida": mascara,
        "version": qr.get_version(),
        "mascara": qr.get_mask(),
        # SHA-256 de las filas unidas con saltos de línea: cabe en el repo aunque sea versión 40.
        "huella": hashlib.sha256("\n".join(m).encode()).hexdigest(),
        # La matriz completa solo en códigos chicos, para ver dónde difiere si una prueba falla.
        "matriz": m if qr.get_version() <= 6 else None,
    }


def main():
    casos = []
    # Elección automática de versión y máscara.
    for texto in TEXTOS:
        for nivel in NIVELES:
            casos.append(caso(texto, nivel))
    # Las 8 máscaras con los 4 niveles.
    for mascara in range(8):
        for nivel in NIVELES:
            casos.append(caso("https://example.com/mascara", nivel, mascara=mascara))
    # Las 40 versiones: tablas de bloques, alineación y bits de versión.
    for version in range(1, 41):
        for nivel in NIVELES:
            casos.append(caso("qr.mx", nivel, version=version, mascara=version % 8))
    datos = {"qrcodegen": version_paquete("qrcodegen"), "casos": casos}
    DESTINO.write_text(json.dumps(datos), encoding="utf-8", newline="\n")
    print(f"{len(casos)} casos en {DESTINO}")


if __name__ == "__main__":
    main()
