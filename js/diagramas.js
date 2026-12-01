/* ============================================================
   Diagramas del sitio (SVG dibujado con código)
   Insumo:    los pasos del volante (capítulos 14-23) y el marco (datos/marco.json)
   Resultado: dos funciones que devuelven el SVG como texto:
     Diagramas.anillo(marco, { resaltar })  → esquema del PMO Value Ring™ (capas concéntricas)
     Diagramas.volante(pasos, { resaltar }) → los 10 pasos en círculo, agrupados en 5 etapas
   Los ángulos se miden en grados desde las 3 en punto y crecen en sentido horario;
   el paso 1 empieza a las 12 en punto (−90°), como en la figura 9-1 del libro.
   ============================================================ */
(function () {
  'use strict';

  let contador = 0; // para que cada SVG tenga identificadores propios
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rad = (g) => (g * Math.PI) / 180;
  const punto = (cx, cy, r, g) => [cx + r * Math.cos(rad(g)), cy + r * Math.sin(rad(g))].map((v) => v.toFixed(1)).join(' ');

  // sector(): forma de anillo entre dos radios y dos ángulos (una «rebanada» de dona)
  function sector(cx, cy, r1, r2, a1, a2) {
    const grande = a2 - a1 > 180 ? 1 : 0;
    return `M ${punto(cx, cy, r2, a1)} A ${r2} ${r2} 0 ${grande} 1 ${punto(cx, cy, r2, a2)}
      L ${punto(cx, cy, r1, a2)} A ${r1} ${r1} 0 ${grande} 0 ${punto(cx, cy, r1, a1)} Z`;
  }

  // textoEnArco(): texto que sigue la curva; en la mitad de abajo se dibuja al revés para que se lea derecho
  function textoEnArco(id, cx, cy, r, a1, a2, texto, clase) {
    const medio = (a1 + a2) / 2;
    const abajo = Math.sin(rad(medio)) > 0.15;
    const grande = a2 - a1 > 180 ? 1 : 0;
    const d = abajo
      ? `M ${punto(cx, cy, r, a2)} A ${r} ${r} 0 ${grande} 0 ${punto(cx, cy, r, a1)}`
      : `M ${punto(cx, cy, r, a1)} A ${r} ${r} 0 ${grande} 1 ${punto(cx, cy, r, a2)}`;
    return `<path id="${id}" d="${d}" fill="none"/>
      <text class="${clase}" dominant-baseline="central"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(texto)}</textPath></text>`;
  }

  const sinPrefijo = (t) => String(t || '').replace(/^(Paso|Step)\s*\d+\s*[:\-–]\s*/i, '');

  // ============================================================
  // 1. El anillo del marco PMO Value Ring™
  // ============================================================
  function anillo(marco, opciones = {}) {
    const n = ++contador;
    const W = 640;
    const c = W / 2;
    const M = 8;
    const capa = (id) => marco.capas.find((x) => x.id === id) || { elementos: [] };
    const clase = (id) => `capa clic ${opciones.resaltar === id ? 'on' : opciones.resaltar ? 'tenue' : ''}`;
    const nombreCapa = (id) => esc(capa(id).nombre_es || id);
    let s = `<svg class="diagrama anillo" viewBox="0 0 ${W} ${W}" role="group" aria-label="Esquema del marco PMO Value Ring">`;

    // Fondo: los cuatro elementos base de la organización, uno por lado
    const base = capa('base').elementos;
    const lados = [
      { pts: `${M},${M} ${W - M},${M} ${c},${c}`, x: c, y: M + 22, rot: 0 },
      { pts: `${W - M},${M} ${W - M},${W - M} ${c},${c}`, x: W - M - 22, y: c, rot: 90 },
      { pts: `${W - M},${W - M} ${M},${W - M} ${c},${c}`, x: c, y: W - M - 22, rot: 0 },
      { pts: `${M},${W - M} ${M},${M} ${c},${c}`, x: M + 22, y: c, rot: -90 },
    ];
    // Orden de la figura: estrategia arriba, estructura a la derecha, industria abajo, cultura a la izquierda
    const nombresBase = [base[0], base[2], base[3], base[1]].map((e) => (e ? e.es.replace(/ organizacional$/, '') : ''));
    s += `<g class="${clase('base')}" data-capa="base" tabindex="0" role="button" aria-label="${nombreCapa('base')}"><title>${nombreCapa('base')}</title>`;
    lados.forEach((l, k) => {
      s += `<polygon class="forma" points="${l.pts}"/>
        <text class="rotulo" x="${l.x}" y="${l.y}" text-anchor="middle" dominant-baseline="central" transform="rotate(${l.rot} ${l.x} ${l.y})">${esc(nombresBase[k])}</text>`;
    });
    s += '</g>';

    // Tercer anillo: los tres pilares estructurales
    const pilares = capa('estructurales').elementos;
    const arcosPilar = [[-150, -30], [-30, 90], [90, 210]]; // mandato arriba, gobernanza abajo-derecha, estrategia abajo-izquierda
    s += `<g class="${clase('estructurales')}" data-capa="estructurales" tabindex="0" role="button" aria-label="${nombreCapa('estructurales')}"><title>${nombreCapa('estructurales')}</title>`;
    arcosPilar.forEach(([a1, a2], k) => {
      s += `<path class="forma" d="${sector(c, c, 232, 274, a1 + 0.6, a2 - 0.6)}"/>`;
      s += textoEnArco(`p${n}-${k}`, c, c, 253, a1, a2, pilares[k] ? pilares[k].es : '', 'rotulo');
    });
    s += '</g>';

    // Segundo anillo: las cinco etapas del ciclo de experiencia del cliente (cada una abarca dos pasos)
    const etapas = capa('ciclo').elementos;
    s += `<g class="${clase('ciclo')}" data-capa="ciclo" tabindex="0" role="button" aria-label="${nombreCapa('ciclo')}"><title>${nombreCapa('ciclo')}</title>`;
    for (let k = 0; k < 5; k++) {
      const a1 = -90 + k * 72;
      const a2 = a1 + 72;
      s += `<path class="forma" d="${sector(c, c, 186, 228, a1 + 0.6, a2 - 0.6)}"/>`;
      s += textoEnArco(`e${n}-${k}`, c, c, 207, a1, a2, etapas[k] ? `${k + 1}. ${etapas[k].es}` : '', 'rotulo');
    }
    s += '</g>';

    // Primer anillo: los diez pasos del volante
    s += `<g class="${clase('volante')}" data-capa="volante" tabindex="0" role="button" aria-label="${nombreCapa('volante')}"><title>${nombreCapa('volante')}</title>`;
    for (let k = 0; k < 10; k++) {
      const a1 = -90 + k * 36;
      const medio = a1 + 18;
      const [x, y] = punto(c, c, 128, medio).split(' ');
      s += `<path class="forma" d="${sector(c, c, 72, 182, a1 + 0.6, a1 + 36 - 0.6)}"/>
        <text class="numero" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${k + 1}</text>`;
    }
    s += '</g>';

    // Centro: el cliente de la PMO
    s += `<g class="${clase('cliente')} centro" data-capa="cliente" tabindex="0" role="button" aria-label="${nombreCapa('cliente')}"><title>${nombreCapa('cliente')}</title>
      <circle class="forma" cx="${c}" cy="${c}" r="68"/>
      <text class="rotulo-centro" x="${c}" y="${c - 11}" text-anchor="middle" dominant-baseline="central">Cliente</text>
      <text class="rotulo-centro" x="${c}" y="${c + 13}" text-anchor="middle" dominant-baseline="central">de la PMO</text></g>`;
    return `${s}</svg>`;
  }

  // ============================================================
  // 2. El volante de 10 pasos
  // ============================================================
  function volante(pasos, opciones = {}) {
    const n = ++contador;
    const W = 1100;
    const H = 640;
    const cx = W / 2;
    const cy = H / 2;
    const R = 205;
    const etapas = ['Exploración', 'Diseño', 'Despliegue', 'Mejora', 'Realización'];
    let s = `<svg class="diagrama volante" viewBox="0 0 ${W} ${H}" role="group" aria-label="Volante de 10 pasos de la PMO">
      <defs><marker id="flecha${n}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" class="punta"/></marker></defs>`;

    // Anillo interior con las cinco etapas (cada etapa agrupa dos pasos)
    etapas.forEach((e, k) => {
      const a1 = -90 + k * 72;
      s += `<path class="etapa-v" d="${sector(cx, cy, 128, 162, a1 + 1, a1 + 72 - 1)}"/>`;
      s += textoEnArco(`v${n}-${k}`, cx, cy, 145, a1, a1 + 72, e, 'rotulo-etapa');
    });

    // Flechas entre pasos consecutivos: muestran el giro en sentido horario
    for (let k = 0; k < 10; k++) {
      const a1 = -90 + k * 36 + 18 + 8;
      const a2 = a1 + 36 - 16;
      s += `<path class="giro" d="M ${punto(cx, cy, R, a1)} A ${R} ${R} 0 0 1 ${punto(cx, cy, R, a2)}" marker-end="url(#flecha${n})"/>`;
    }

    // Centro
    s += `<circle class="centro-v" cx="${cx}" cy="${cy}" r="70"/>
      <text class="rotulo-centro" x="${cx}" y="${cy - 11}" text-anchor="middle" dominant-baseline="central">Cliente</text>
      <text class="rotulo-centro" x="${cx}" y="${cy + 13}" text-anchor="middle" dominant-baseline="central">de la PMO</text>`;

    // Los diez pasos: círculo con número y rótulo afuera
    pasos.forEach((c, k) => {
      const g = -90 + k * 36 + 18;
      const [x, y] = punto(cx, cy, R, g).split(' ').map(Number);
      const coseno = Math.cos(rad(g));
      const seno = Math.sin(rad(g));
      const [lx, ly] = punto(cx, cy, R + 44, g).split(' ').map(Number);
      const ancla = coseno > 0.25 ? 'start' : coseno < -0.25 ? 'end' : 'middle';
      const desplazamiento = seno < -0.5 ? -12 : seno > 0.5 ? 12 : 0;
      const on = opciones.resaltar === c.paso.numero;
      const nombre = sinPrefijo(c.titulo_es);
      const nombreEn = sinPrefijo(c.titulo_en);
      s += `<g class="nodo-v clic ${on ? 'on' : ''}" data-paso="${c.paso.numero}" tabindex="0" role="button" aria-label="Paso ${c.paso.numero}: ${esc(nombre)}">
        <title>Paso ${c.paso.numero}: ${esc(nombre)} (${esc(nombreEn)})</title>
        <circle class="forma" cx="${x}" cy="${y}" r="30"/>
        <text class="numero" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${c.paso.numero}</text>
        <text class="rotulo" x="${lx}" y="${ly + desplazamiento - 10}" text-anchor="${ancla}" dominant-baseline="central">${esc(nombre)}</text>
        <text class="rotulo-en" x="${lx}" y="${ly + desplazamiento + 12}" text-anchor="${ancla}" dominant-baseline="central">${esc(nombreEn)}</text></g>`;
    });
    return `${s}</svg>`;
  }

  window.Diagramas = { anillo, volante };
})();
