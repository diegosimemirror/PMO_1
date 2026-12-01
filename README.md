# PMO paso a paso

Guía de estudio interactiva de *Project Management Offices: A Practice Guide* (PMI, 2025).

**Sitio:** https://diegosimemirror.github.io/PMO_1/

Sirve para tres cosas:

1. **Concientizar:** cada lección empieza con por qué importa el tema y termina con preguntas para aplicarlo a tu organización.
2. **Comprender:** las lecciones presentan una idea por pantalla y piden responder, unir y ordenar. La visión global muestra el libro en una página, con el marco PMO Value Ring™ y el volante de 10 pasos. Las fichas reúnen todo el detalle de cada capítulo.
3. **Memorizar:** hay tarjetas con repaso espaciado (cajas de Leitner), listas para completar de memoria y rondas de preguntas tipo examen.

El avance se guarda solo en el navegador de cada persona (localStorage). No hay servidor ni cuentas.

## Contenido

| Qué | Cantidad |
| --- | --- |
| Lecciones (capítulos 1-24 y apéndices X2-X4) | 26 |
| Listas y clasificaciones | 189 |
| Tarjetas de repaso | 331 + 152 términos |
| Preguntas con explicación | 185 |
| Términos del glosario | 43 |

## Cómo está hecho

| N.º | Proceso | Insumo | Método | Resultado |
| --- | --- | --- | --- | --- |
| 1 | Extraer el texto | PDF del libro (copia personal, no se sube) | `pdftotext` | Texto plano, solo en la PC |
| 2 | Escribir los apuntes | Texto por capítulo | Resumen en español con palabras propias; nombres oficiales en inglés | `datos/capitulos/*.json`, `datos/marco.json`, `datos/glosario.json` |
| 3 | Construir los datos | Los JSON de `datos/` | `node herramientas/construir-datos.js`: elige las listas de cada lección, baraja las opciones y valida | `js/datos.js` |
| 4 | Mostrar el sitio | `js/datos.js` | `js/app.js` (vistas y ejercicios) y `js/diagramas.js` (SVG) | `index.html` |

Para corregir un contenido, edita el JSON del capítulo y vuelve a correr el paso 3.

## Derechos

El sitio resume con palabras propias el contenido del libro y remite a sus páginas. No reproduce su texto ni sus figuras; los diagramas son esquemas propios. Las definiciones oficiales están en el libro. PMI y PMO Value Ring son marcas de Project Management Institute, Inc. Esta guía no está afiliada a PMI.
