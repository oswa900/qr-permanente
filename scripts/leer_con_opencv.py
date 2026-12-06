"""Comprueba que un lector real decodifica los códigos del proyecto.

Pide a Node que codifique varios enlaces con web/js/qr.js, dibuja cada matriz como imagen
y la lee con el detector de OpenCV. Es una prueba de punta a punta, complementaria a la
comparación módulo por módulo de tests/qr.test.mjs.

Uso:
    pip install opencv-python-headless numpy
    python scripts/leer_con_opencv.py
"""

import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
ENLACES = [
    "https://github.com/oswa900",
    "https://es.wikipedia.org/wiki/Código_QR",
    "https://www.google.com/maps/place/Celaya,+Gto./@20.5222,-100.8122,13z",
    "https://example.com/?d=" + "0123456789abcdef" * 20,
]

CODIGO_NODE = """
import { codificar } from "./web/js/qr.js";
const casos = JSON.parse(process.argv[1]);
console.log(JSON.stringify(casos.map(([t, n]) => codificar(t, { nivel: n }).modulos)));
"""


def imagen(modulos, escala=8, margen=4):
    m = np.array(modulos, dtype=np.uint8)
    m = np.pad(m, margen)
    return np.kron(1 - m, np.ones((escala, escala), dtype=np.uint8)) * 255


def main():
    casos = [[t, n] for t in ENLACES for n in "LMQH"]
    salida = subprocess.run(
        ["node", "--input-type=module", "-e", CODIGO_NODE, json.dumps(casos)],
        cwd=RAIZ, capture_output=True, text=True, encoding="utf-8", check=True,
    )
    detector = cv2.QRCodeDetector()
    fallas = 0
    for (texto, nivel), modulos in zip(casos, json.loads(salida.stdout)):
        leido, _, _ = detector.detectAndDecode(imagen(modulos))
        ok = leido == texto
        fallas += not ok
        print(f"{'ok   ' if ok else 'FALLA'} {nivel} v{(len(modulos) - 17) // 4:<2} {texto[:60]}")
    print(f"{len(casos) - fallas} de {len(casos)} leídos correctamente")
    sys.exit(1 if fallas else 0)


if __name__ == "__main__":
    main()
