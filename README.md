# QR permanente

[![CI](https://github.com/oswa900/qr-permanente/actions/workflows/ci.yml/badge.svg)](https://github.com/oswa900/qr-permanente/actions/workflows/ci.yml)
[![Página](https://github.com/oswa900/qr-permanente/actions/workflows/pages.yml/badge.svg)](https://oswa900.github.io/qr-permanente/)
![Sin dependencias](https://img.shields.io/badge/dependencias-0-informational)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

Convierte cualquier enlace en un código QR que no caduca.

**[Abrir la página](https://oswa900.github.io/qr-permanente/)**

![Página con un enlace de GitHub y su código QR](docs/img/claro.png)

## Por qué no caduca

Muchos generadores de QR crean códigos "dinámicos": el código apunta a un enlace corto de su
empresa, que luego redirige al tuyo. Si cancelas la suscripción o el servicio cierra, el código
impreso deja de funcionar.

Aquí el enlace va escrito dentro del código. No hay redirecciones, cuentas ni servidores, así que
el código funciona mientras exista la página a la que apunta. Todo se calcula en el navegador:
el enlace nunca sale del equipo.

## Qué hace

- Genera el código mientras escribes y agrega `https://` si pegas solo el dominio.
- Cuatro niveles de corrección de errores, del 7 % al 30 % de daño recuperable.
- Colores propios con aviso cuando el contraste no alcanza para escanear.
- Descarga en PNG (512, 1024 o 2048 px, con módulos nítidos) o en SVG para imprenta.
- Copia la imagen al portapapeles.
- Modo claro y oscuro, navegable con teclado, y adaptada a celular.

| Modo oscuro | Celular |
| --- | --- |
| ![Modo oscuro](docs/img/oscuro.png) | ![Vista en celular](docs/img/celular.png) |

## El codificador

[`web/js/qr.js`](web/js/qr.js) implementa la norma ISO/IEC 18004 sin librerías: modo byte con
UTF-8, versiones 1 a 40, Reed-Solomon en GF(256), bloques intercalados, patrones de función,
bits de formato y de versión, y elección de máscara por penalización (sección 7.8.3).

Se valida de dos formas, y la CI corre ambas en cada cambio:

1. **Módulo por módulo contra [qrcodegen](https://www.nayuki.io/page/qr-code-generator-library)**,
   la implementación de referencia de Nayuki. Son 236 casos: elección automática de versión y
   máscara, las 8 máscaras y las 40 versiones en los 4 niveles
   ([`scripts/referencias.py`](scripts/referencias.py)).
2. **Con un lector real**: [`scripts/leer_con_opencv.py`](scripts/leer_con_opencv.py) dibuja los
   códigos y los decodifica con OpenCV.

Primero usé [segno](https://github.com/heuer/segno) como referencia y no coincidía en algunos
casos. Resultó que segno agrega un byte `0x00` de relleno cuando el flujo de bits ya termina en
un byte completo, y la norma no lo pide (sección 7.4.10). Por eso la referencia es qrcodegen.

## Estructura

```
web/
  index.html        página
  css/estilo.css    estilos (guías de interfaz de Apple)
  js/qr.js          codificador QR
  js/exportar.js    SVG y PNG
  js/enlace.js      normaliza el enlace y el nombre del archivo
  js/color.js       contraste WCAG entre código y fondo
  js/app.js         interfaz
tests/              pruebas con node:test y referencias de qrcodegen
scripts/            genera referencias y lee códigos con OpenCV
```

## Correr en local

Requiere Node 20 o más reciente. No hay nada que instalar para la página ni para las pruebas.

```bash
npm test          # 18 pruebas
npm run serve     # http://localhost:8000
```

Para regenerar las referencias y probar con OpenCV:

```bash
pip install -r requirements-dev.txt
python scripts/referencias.py
python scripts/leer_con_opencv.py
```

## Licencia

MIT. Hecho por Jesús Oswaldo Muñiz Martínez.
