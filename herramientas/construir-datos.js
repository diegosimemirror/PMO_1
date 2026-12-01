// ============================================================
// Construir el archivo de datos del sitio
// Insumo:    datos/capitulos/*.json, datos/marco.json y datos/glosario.json (apuntes en español)
// Resultado: js/datos.js, que define window.DATOS para que la página funcione sin servidor
// Uso:       node herramientas/construir-datos.js   (ejecutar desde la carpeta del repositorio)
// ============================================================

// --- Paquetes ---
// fs y path vienen con Node.js (no se instalan): leer y escribir archivos, y armar rutas
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const leer = (archivo) => JSON.parse(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'));

// ============================================================
// PROCESO 1: Definir las partes del libro
// Insumo:    índice del libro
// Resultado: lista de 5 partes con su pregunta guía (se usa en la ruta y en la visión global)
// ============================================================
const PARTES = [
  { numero: 0, corto: 'Orientación', titulo_es: 'Orientación', titulo_en: 'Introduction and How to Read This Guide',
    idea: 'Para qué sirve la guía, a quién se dirige y cómo se conectan sus partes.',
    pregunta: '¿Qué propone el libro y cómo leerlo?' },
  { numero: 1, corto: 'Mentalidad', titulo_es: 'Parte 1 · Una nueva mentalidad PMO', titulo_en: 'Part 1: Building a New PMO Mindset',
    idea: 'Qué es hoy una PMO: una proveedora de servicios que existe para generar valor a sus clientes.',
    pregunta: '¿Cómo hay que pensar una PMO hoy?' },
  { numero: 2, corto: 'Marco', titulo_es: 'Parte 2 · El marco PMO Value Ring™', titulo_en: 'Part 2: The PMO Value Ring™ Framework',
    idea: 'Las piezas de la PMO: el contexto de la organización, los tres pilares y el ciclo de experiencia del cliente.',
    pregunta: '¿Con qué piezas se diseña una PMO?' },
  { numero: 3, corto: 'Volante', titulo_es: 'Parte 3 · El volante que genera valor', titulo_en: 'Part 3: Exploring the Value-Generating PMO Flywheel',
    idea: 'Diez pasos que giran sin parar: de dar a conocer la PMO a que su valor sea reconocido.',
    pregunta: '¿Cómo se pone a funcionar la PMO, vuelta tras vuelta?' },
  { numero: 4, corto: 'Apéndices', titulo_es: 'Apéndices · Herramientas de evaluación', titulo_en: 'Part 4: Appendices',
    idea: 'Tres instrumentos: expectativas de los clientes, madurez de los servicios y competencias críticas.',
    pregunta: '¿Con qué se mide y se evalúa la PMO?' },
];

// ============================================================
// PROCESO 2: Elegir qué listas entran en cada lección
// Insumo:    las listas de cada capítulo (en la ficha se muestran todas)
// Resultado: por capítulo, los índices de las listas de la lección y cuáles se ejercitan ordenando
//   leccion: índices (desde 0) de datos/capitulos/cNN.json → listas, en el orden en que aparecen
//   ordenadas: índices de listas cuyo orden importa (línea de tiempo, etapas, niveles, pasos)
// ============================================================
const CURADURIA = {
  c01: { leccion: [0], ordenadas: [0] },
  c03: { leccion: [0, 1, 3, 5, 4], ordenadas: [3] },
  c04: { leccion: [0, 3], ordenadas: [] },
  c05: { leccion: [1, 0, 3, 6, 2], ordenadas: [] },
  c06: { leccion: [0, 1, 3, 2], ordenadas: [] },
  c07: { leccion: [0, 1, 2, 3, 5, 4], ordenadas: [5] },
  c08: { leccion: [0, 3, 1], ordenadas: [3] },
  c09: { leccion: [0, 1], ordenadas: [] },
  c10: { leccion: [0, 1, 2], ordenadas: [] },
  c11: { leccion: [0, 1, 4, 5, 6], ordenadas: [] },
  c12: { leccion: [0, 1], ordenadas: [0] },
  c13: { leccion: [0, 1, 2], ordenadas: [0, 1] },
  c14: { leccion: [0, 4], ordenadas: [] },
  c15: { leccion: [0, 3], ordenadas: [] },
  c16: { leccion: [0, 2], ordenadas: [2] },
  c17: { leccion: [0, 4, 3], ordenadas: [] },
  c18: { leccion: [0, 1], ordenadas: [] },
  c19: { leccion: [0], ordenadas: [] },
  c20: { leccion: [0, 2, 5], ordenadas: [] },
  c21: { leccion: [0, 3], ordenadas: [] },
  c22: { leccion: [0, 3], ordenadas: [] },
  c23: { leccion: [0, 3, 4], ordenadas: [] },
  c24: { leccion: [0], ordenadas: [] },
  x2: { leccion: [0, 1], ordenadas: [] },
  x3: { leccion: [0, 1], ordenadas: [0, 1] },
  x4: { leccion: [0], ordenadas: [] },
};

// Capa del marco PMO Value Ring™ que se resalta en la portada de cada capítulo de la Parte 2
const CAPA_DEL_CAPITULO = { c10: 'base', c11: 'estructurales', c12: 'ciclo' };

// ============================================================
// PROCESO 3: Leer y validar los capítulos
// Insumo:    archivos datos/capitulos/*.json
// Resultado: lista de capítulos ordenada (01 … 24, luego X2 … X4) y avisos si algo falta
// ============================================================
const avisos = [];
const archivos = fs.readdirSync(path.join(RAIZ, 'datos', 'capitulos')).filter((f) => f.endsWith('.json'));
const capitulos = archivos.map((f) => leer(path.join('datos', 'capitulos', f)));

// Orden: primero los capítulos por número y después los apéndices
capitulos.sort((a, b) => (a.numero || 100 + Number(a.id.slice(1))) - (b.numero || 100 + Number(b.id.slice(1))));

capitulos.forEach((c) => {
  const cur = CURADURIA[c.id] || { leccion: [], ordenadas: [] };
  if (!CURADURIA[c.id]) avisos.push(`${c.id}: sin curaduría de listas`);
  // Marcar listas ordenadas y guardar qué listas van en la lección
  (c.listas || []).forEach((l, k) => { if (cur.ordenadas.includes(k)) l.ordenada = true; });
  c.listasLeccion = cur.leccion.filter((k) => c.listas && c.listas[k]);
  if (CAPA_DEL_CAPITULO[c.id]) c.capa = CAPA_DEL_CAPITULO[c.id];

  // Validaciones: campos obligatorios, preguntas con 4 opciones y respuesta válida
  ['titulo_es', 'titulo_en', 'idea_central', 'por_que_importa'].forEach((campo) => { if (!c[campo]) avisos.push(`${c.id}: falta ${campo}`); });
  (c.preguntas || []).forEach((q, k) => {
    if (!Array.isArray(q.opciones) || q.opciones.length < 2) avisos.push(`${c.id} pregunta ${k}: opciones inválidas`);
    if (!(q.correcta >= 0 && q.correcta < q.opciones.length)) avisos.push(`${c.id} pregunta ${k}: respuesta fuera de rango`);
  });
  (c.listas || []).forEach((l, k) => (l.items || []).forEach((it, j) => { if (!it.es) avisos.push(`${c.id} lista ${k} ítem ${j}: sin nombre`); }));
});

// ============================================================
// PROCESO 4: Barajar las opciones de cada pregunta
// Insumo:    preguntas con la respuesta correcta concentrada en la opción B
// Resultado: mismas preguntas con las opciones en otro orden (fijo, para que no cambie en cada visita)
// ============================================================
// semilla(): convierte un texto en un número; así el orden barajado siempre sale igual
function semilla(texto) {
  let h = 2166136261;
  for (const ch of texto) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const conteoCorrecta = [0, 0, 0, 0];
capitulos.forEach((c) => (c.preguntas || []).forEach((q) => {
  let s = semilla(q.enunciado);
  const orden = q.opciones.map((_, k) => k);
  for (let i = orden.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = s % (i + 1);
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  q.opciones = orden.map((k) => q.opciones[k]);
  q.correcta = orden.indexOf(q.correcta);
  conteoCorrecta[q.correcta] = (conteoCorrecta[q.correcta] || 0) + 1;
}));

// ============================================================
// PROCESO 5: Escribir js/datos.js
// Insumo:    partes, capítulos, marco y glosario
// Resultado: un solo archivo JavaScript que la página carga antes de app.js
// ============================================================
const DATOS = {
  generado: new Date().toISOString().slice(0, 10),
  partes: PARTES,
  capitulos,
  marco: leer('datos/marco.json'),
  glosario: leer('datos/glosario.json'),
};
const salida = `// Archivo generado por herramientas/construir-datos.js; no editar a mano.\nwindow.DATOS = ${JSON.stringify(DATOS)};\n`;
fs.writeFileSync(path.join(RAIZ, 'js', 'datos.js'), salida);

// --- Verificación ---
const total = (campo) => capitulos.reduce((s, c) => s + (c[campo] || []).length, 0);
console.log(`Capítulos: ${capitulos.length} | listas: ${total('listas')} | tarjetas: ${total('tarjetas')} | preguntas: ${total('preguntas')} | términos: ${total('terminos')} | glosario: ${DATOS.glosario.length}`);
console.log(`Posición de la respuesta correcta (A, B, C, D): ${conteoCorrecta.join(', ')}`);
console.log(`Tamaño de js/datos.js: ${(salida.length / 1024).toFixed(0)} KB`);
console.log(avisos.length ? `Avisos:\n- ${avisos.join('\n- ')}` : 'Sin avisos.');
