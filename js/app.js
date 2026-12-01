/* ============================================================
   PMO paso a paso: la aplicación de estudio
   Insumo:    window.DATOS (lo crea herramientas/construir-datos.js a partir de datos/)
   Resultado: siete vistas: ruta, visión global, lección, ficha, repaso, listas, práctica y glosario
   Todo corre en el navegador; el avance se guarda en localStorage (solo en este equipo).
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  // 1. Utilidades pequeñas
  // ============================================================
  const D = window.DATOS;
  const app = document.getElementById('app');
  const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

  // esc(): convierte un texto en HTML seguro (evita que «<» o «&» rompan la página)
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // nodo(): convierte un trozo de HTML en un elemento de la página
  function nodo(htmlTexto) {
    const t = document.createElement('template');
    t.innerHTML = htmlTexto.trim();
    return t.content.firstElementChild;
  }

  // barajar(): devuelve una copia de la lista en orden aleatorio (no cambia la original)
  function barajar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // normalizar(): minúsculas, sin tildes ni signos; sirve para comparar lo que escribe la persona
  function normalizar(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // primeraOracion(): acorta una descripción larga a su primera oración
  function primeraOracion(t, max = 170) {
    t = String(t || '').trim();
    if (t.length <= max) return t;
    const m = t.match(/^.*?[.;](\s|$)/);
    if (m && m[0].length <= max + 40) return m[0].trim();
    return t.slice(0, max).replace(/\s\S*$/, '') + '…';
  }

  // sinPistas(): quita del texto lo que delata el orden («Paso 3:», «Nivel 1:», «(1980)») en los ejercicios de ordenar
  function sinPistas(t) {
    const limpio = String(t || '')
      .replace(/^(paso|step|nivel|level|etapa|stage|fase)\s*\d+\s*[:.\-–]\s*/i, '')
      .replace(/^\d+\s*[.):\-–]\s*/, '')
      .replace(/\s*\([^)]*\d[^)]*\)\s*$/, '')
      .trim();
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
  }

  // diaHoy(): número de días desde 1970 en hora local (para programar los repasos)
  const diaHoy = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const li = (t) => `<li>${esc(t)}</li>`;

  // ============================================================
  // 2. Avance guardado en el navegador
  // ============================================================
  const CLAVE = 'pmo-paso-a-paso-v1';
  let estado;
  try { estado = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { estado = {}; }
  estado.lecciones = estado.lecciones || {};     // { c03: { completada, aciertos, total, fecha } }
  estado.tarjetas = estado.tarjetas || {};       // { 'c03-t2': { caja, proxima } }
  estado.reflexiones = estado.reflexiones || {}; // { c03: ['respuesta 1', ...] }
  estado.listas = estado.listas || {};           // { 'c03-1': mejor puntaje }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* navegador sin espacio */ } }

  // ============================================================
  // 3. Índices de los datos
  // ============================================================
  const CAPS = D.capitulos;
  const porId = Object.fromEntries(CAPS.map((c) => [c.id, c]));
  const etiquetaCap = (c) => (c.numero ? `Capítulo ${c.numero}` : `Apéndice ${c.id.toUpperCase()}`);
  const corto = (c) => (c.numero ? String(c.numero) : c.id.toUpperCase());
  const siguienteCap = (c) => CAPS[CAPS.indexOf(c) + 1];
  const completada = (c) => !!(estado.lecciones[c.id] && estado.lecciones[c.id].completada);
  const primeraPendiente = () => CAPS.find((c) => !completada(c));
  const pasosVolante = CAPS.filter((c) => c.paso).sort((a, b) => a.paso.numero - b.paso.numero);

  // Todas las listas del libro, con su capítulo (se usan en «Recordar listas» y en las preguntas «¿cuál no pertenece?»)
  const TODAS_LISTAS = [];
  CAPS.forEach((c) => (c.listas || []).forEach((l, k) => TODAS_LISTAS.push({ cap: c, lista: l, clave: `${c.id}-${k}` })));

  // ============================================================
  // 4. Navegación entre vistas (la parte de la dirección después de #)
  // ============================================================
  let alPulsarNumero = null;   // la pregunta activa recibe las teclas 1-4
  let alPulsarEnter = null;    // el botón principal de la lección recibe Enter

  const VISTAS = {
    '': vistaRuta, mapa: vistaMapa, leccion: vistaLeccion, ficha: vistaFicha,
    repaso: vistaRepaso, listas: vistaListas, practica: vistaPractica, glosario: vistaGlosario,
  };

  function enrutar() {
    const [vista, id] = location.hash.replace(/^#\/?/, '').split('/');
    const mostrar = VISTAS[vista || ''] || vistaRuta;
    document.body.classList.remove('modo-leccion');
    alPulsarNumero = null; alPulsarEnter = null;
    app.innerHTML = '';
    mostrar(id ? decodeURIComponent(id) : undefined);
    document.querySelectorAll('.barra nav a').forEach((a) =>
      a.classList.toggle('activo', a.getAttribute('href') === `#/${vista || ''}`));
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', enrutar);

  document.addEventListener('keydown', (e) => {
    const escribiendo = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (escribiendo || e.ctrlKey || e.metaKey || e.altKey) return;
    if (alPulsarNumero && /^[1-6]$/.test(e.key)) { alPulsarNumero(Number(e.key)); e.preventDefault(); }
    if (alPulsarEnter && e.key === 'Enter' && e.target.tagName !== 'A') { alPulsarEnter(); e.preventDefault(); }
  });

  // ============================================================
  // 5. Piezas visuales compartidas
  // ============================================================

  // Mapa del libro: las cinco partes con un punto por lección; marca dónde estás
  function mapaLibro(actual) {
    return `<div class="mapa-libro" aria-label="Dónde estás en el libro">${D.partes.map((p) => {
      const caps = CAPS.filter((c) => c.parte === p.numero);
      const enEsta = actual && actual.parte === p.numero;
      return `<div class="mapa-parte ${enEsta ? 'actual' : ''}"><b>${esc(p.corto)}</b>
        <div class="mapa-puntos">${caps.map((c) => `<a href="#/leccion/${c.id}" title="${esc(etiquetaCap(c) + ': ' + c.titulo_es)}"
          class="${actual && c.id === actual.id ? 'actual' : completada(c) ? 'hecho' : ''}"></a>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }

  // Diagrama de proceso (insumo → método → resultado) de un paso del volante
  function procesoHTML(p) {
    return `<div class="proceso">
      <div><h3>Insumo</h3><ul>${(p.entradas || []).map(li).join('')}</ul></div>
      <div><h3>Método</h3><ol>${(p.actividades || []).map(li).join('')}</ol></div>
      <div><h3>Resultado</h3><ul>${(p.salidas || []).map(li).join('')}</ul></div></div>`;
  }

  // Figura que acompaña la portada de cada lección
  function figuraDeCapitulo(c) {
    if (c.paso) return window.Diagramas.volante(pasosVolante, { resaltar: c.paso.numero });
    if (c.id === 'c13') return window.Diagramas.volante(pasosVolante, {});
    if (D.marco && c.capa) return window.Diagramas.anillo(D.marco, { resaltar: c.capa });
    if (D.marco && c.id === 'c09') return window.Diagramas.anillo(D.marco, {});
    return '';
  }

  // ============================================================
  // 6. Vista: la ruta (portada)
  // ============================================================
  function vistaRuta() {
    const pendiente = primeraPendiente();
    const hechas = CAPS.filter(completada).length;
    app.append(nodo(`<section class="intro">
      <h1>La guía de PMO de PMI, una idea a la vez</h1>
      <p>Lecciones cortas basadas en <i>Project Management Offices: A Practice Guide</i> (PMI, 2025).
      Cada lección te pregunta antes de explicarte, te pide tocar, unir y ordenar las piezas, y termina con lo que debes recordar.</p>
      <div class="fila-botones">
        ${pendiente ? `<a class="boton principal" href="#/leccion/${pendiente.id}">${hechas ? 'Continuar' : 'Empezar'}: ${esc(etiquetaCap(pendiente))}</a>` : ''}
        <a class="boton" href="#/mapa">Ver el libro en una página</a>
      </div>
      <p class="suave" style="margin-top:16px">${hechas} de ${CAPS.length} lecciones completadas.</p>
    </section>`));

    app.append(nodo(`<section class="tres-modos">
      <div class="caja-suave"><b>1. Concientizar</b>Cada lección empieza con por qué importa y termina con preguntas para tu organización.</div>
      <div class="caja-suave"><b>2. Comprender</b>Una idea por pantalla, con ejercicios. La <a href="#/mapa">visión global</a> conecta todo; las fichas dan el detalle.</div>
      <div class="caja-suave"><b>3. Memorizar</b><a href="#/repaso">Tarjetas</a> con repaso espaciado, <a href="#/listas">listas</a> para completar de memoria y <a href="#/practica">preguntas</a> tipo examen.</div>
    </section>`));

    D.partes.forEach((p) => {
      const caps = CAPS.filter((c) => c.parte === p.numero);
      const seccion = nodo(`<section class="parte">
        <div class="parte-cabecera"><h2>${esc(p.titulo_es)}</h2><span class="en">${esc(p.titulo_en)}</span></div>
        <p class="suave">${esc(p.idea)}</p><ol class="camino"></ol></section>`);
      const camino = seccion.querySelector('.camino');
      caps.forEach((c) => {
        const clase = completada(c) ? 'hecho' : c === pendiente ? 'siguiente' : '';
        camino.append(nodo(`<li class="nodo ${clase}">
          <span class="nodo-circulo">${completada(c) ? '✓' : esc(corto(c))}</span>
          <div class="nodo-texto"><b>${esc(c.titulo_es)}</b><span>${esc(c.idea_central)}</span></div>
          <div class="nodo-acciones">
            <a class="boton ${c === pendiente ? 'principal' : ''}" href="#/leccion/${c.id}">${completada(c) ? 'Repetir' : 'Lección'}</a>
            <a class="boton" href="#/ficha/${c.id}">Ficha</a></div></li>`));
      });
      app.append(seccion);
    });
  }

  // ============================================================
  // 7. Vista: visión global (el libro en una página)
  // ============================================================
  function vistaMapa() {
    const col = nodo(`<div>
      <section class="intro"><h1>El libro en una página</h1>
        <p>El libro avanza en tres movimientos: primero cambia la manera de pensar la PMO, luego da un marco para
        diseñarla y al final la pone a girar como un volante que genera valor. Los apéndices traen las herramientas para evaluarla.</p>
        ${mapaLibro(null)}</section>
      <section class="seccion"><h2>La lógica, parte por parte</h2><div class="tabla-scroll"><table class="tabla">
        <thead><tr><th>Parte</th><th>Pregunta que responde</th><th>Capítulos</th></tr></thead><tbody>
        ${D.partes.map((p) => `<tr><td>${esc(p.titulo_es)}</td><td>${esc(p.pregunta)}</td>
          <td>${CAPS.filter((c) => c.parte === p.numero).map((c) => `<a href="#/ficha/${c.id}">${esc(corto(c))}</a>`).join(', ')}</td></tr>`).join('')}
        </tbody></table></div></section>
    </div>`);
    app.append(col);

    // 7.1 El marco PMO Value Ring™ (diagrama interactivo)
    if (D.marco) {
      const s = nodo(`<section class="seccion"><h2>El marco: PMO Value Ring™</h2>
        <p class="suave">${esc(D.marco.descripcion || '')} Toca una capa para ver qué contiene.</p>
        <div class="global-dos"><div class="figura-anillo">${window.Diagramas.anillo(D.marco, {})}</div>
        <div class="panel-detalle caja-suave" id="panel-anillo"><p class="etiqueta">Toca una capa del diagrama</p>
        <p>Cada capa corresponde a un capítulo de la Parte 2.</p></div></div></section>`);
      app.append(s);
      const panel = s.querySelector('#panel-anillo');
      const mostrarCapa = (id) => {
        const capa = D.marco.capas.find((x) => x.id === id);
        if (!capa) return;
        s.querySelectorAll('[data-capa]').forEach((g) => g.classList.toggle('on', g.dataset.capa === id));
        const cap = CAPS.find((c) => c.numero === capa.capitulo);
        panel.innerHTML = `<p class="etiqueta">${esc(capa.posicion || '')}</p><h3>${esc(capa.nombre_es)} <span class="en">(${esc(capa.nombre_en)})</span></h3>
          <p>${esc(capa.descripcion)}</p><ol class="lista-simple">${(capa.elementos || []).map((e) =>
            `<li><b>${esc(e.es)}</b> <span class="en">${esc(e.en || '')}</span><br>${esc(e.detalle || '')}</li>`).join('')}</ol>
          ${cap ? `<div class="fila-botones"><a class="boton principal" href="#/leccion/${cap.id}">Lección del capítulo ${cap.numero}</a><a class="boton" href="#/ficha/${cap.id}">Ficha</a></div>` : ''}`;
      };
      activarClics(s, '[data-capa]', (g) => mostrarCapa(g.dataset.capa));
    }

    // 7.2 El volante de 10 pasos (diagrama interactivo)
    if (pasosVolante.length) {
      const s = nodo(`<section class="seccion"><h2>El movimiento: el volante de 10 pasos</h2>
        <p class="suave">Cada vuelta del volante deja a la PMO con más valor reconocido y, por eso, con más impulso para la siguiente. Toca un paso.</p>
        <div class="volante-ancho">${window.Diagramas.volante(pasosVolante, {})}</div>
        <div class="caja-suave" id="panel-volante"><p class="etiqueta">Toca un paso del volante</p>
        <p>Verás su insumo, su método y su resultado, como en un mapa de procesos.</p></div></section>`);
      app.append(s);
      const panel = s.querySelector('#panel-volante');
      activarClics(s, '[data-paso]', (g) => {
        const c = pasosVolante.find((x) => String(x.paso.numero) === g.dataset.paso);
        s.querySelectorAll('[data-paso]').forEach((x) => x.classList.toggle('on', x === g));
        panel.innerHTML = `<p class="etiqueta">Paso ${c.paso.numero} · ${esc(c.titulo_en.replace(/^Step \d+:\s*/, ''))}</p>
          <h3>${esc(c.titulo_es.replace(/^Paso \d+:\s*/, ''))}</h3><p>${esc(c.paso.objetivo)}</p>
          ${procesoHTML(c.paso)}
          <p><b>Conecta con:</b> ${esc(c.paso.conecta_con || '')}</p>
          <div class="fila-botones"><a class="boton principal" href="#/leccion/${c.id}">Lección</a><a class="boton" href="#/ficha/${c.id}">Ficha</a></div>`;
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }

    // 7.3 Cada capítulo en una frase
    app.append(nodo(`<section class="seccion"><h2>Cada capítulo en una frase</h2>
      <p class="suave">Lee esta tabla de arriba abajo: es el argumento completo del libro.</p>
      <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Cap.</th><th>Título</th><th>Idea central</th></tr></thead><tbody>
      ${CAPS.map((c) => `<tr><td>${esc(corto(c))}</td><td><a href="#/ficha/${c.id}">${esc(c.titulo_es)}</a><br><span class="en">${esc(c.titulo_en)}</span></td>
        <td>${esc(c.idea_central)}</td></tr>`).join('')}</tbody></table></div></section>`));
  }

  // activarClics(): hace que las piezas de un diagrama respondan a clic y a la tecla Enter
  function activarClics(raiz, selector, accion) {
    raiz.querySelectorAll(selector).forEach((g) => {
      g.addEventListener('click', () => accion(g));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); accion(g); } });
    });
  }

  // ============================================================
  // 8. Vista: ficha del capítulo (visión específica, todo a la vista)
  // ============================================================
  function vistaFicha(id) {
    const c = porId[id] || CAPS[0];
    const tablaLista = (l) => `<h3>${esc(l.nombre_es)} ${l.nombre_en ? `<span class="en">(${esc(l.nombre_en)})</span>` : ''}${l.pagina ? ` <span class="suave">· p. ${esc(l.pagina)}</span>` : ''}</h3>
      ${l.nota ? `<p class="suave">${esc(l.nota)}</p>` : ''}
      <div class="tabla-scroll"><table class="tabla"><tbody>${(l.items || []).map((it, k) =>
        `<tr><td>${k + 1}. ${esc(it.es)}${it.en ? `<br><span class="en">${esc(it.en)}</span>` : ''}</td><td>${esc(it.detalle || '')}</td></tr>`).join('')}</tbody></table></div>`;

    let extra = '';
    if (c.paso) extra += `<section class="seccion"><h2>El paso como proceso</h2><p>${esc(c.paso.objetivo)}</p>${procesoHTML(c.paso)}
      <p><b>Conecta con:</b> ${esc(c.paso.conecta_con || '')}</p></section>`;
    if (c.mapa_expectativas) extra += `<section class="seccion"><h2>De la expectativa al servicio</h2><div class="tabla-scroll"><table class="tabla">
      <thead><tr><th>Resultado esperado por el cliente</th><th>Servicios recomendados</th></tr></thead><tbody>
      ${c.mapa_expectativas.map((m) => `<tr><td>${esc(m.expectativa_es)}${m.expectativa_en ? `<br><span class="en">${esc(m.expectativa_en)}</span>` : ''}</td>
        <td>${esc((m.servicios || []).join('; '))}</td></tr>`).join('')}</tbody></table></div></section>`;
    if (c.servicios) extra += `<section class="seccion"><h2>Los niveles de madurez de cada servicio</h2><div class="tabla-scroll"><table class="tabla">
      <thead><tr><th>Servicio</th><th>Qué mide y cómo progresa (nivel 1 → 5)</th></tr></thead><tbody>
      ${c.servicios.map((s) => `<tr><td>${esc(s.es)}${s.en ? `<br><span class="en">${esc(s.en)}</span>` : ''}</td>
        <td>${esc(s.que_mide || '')}<ol class="lista-simple">${(s.niveles || []).map(li).join('')}</ol></td></tr>`).join('')}</tbody></table></div></section>`;
    if (c.perfiles) extra += `<section class="seccion"><h2>Competencias críticas por servicio</h2><div class="tabla-scroll"><table class="tabla">
      <thead><tr><th>Servicio</th><th>Competencias críticas</th></tr></thead><tbody>
      ${c.perfiles.map((p) => `<tr><td>${esc(p.servicio_es)}${p.servicio_en ? `<br><span class="en">${esc(p.servicio_en)}</span>` : ''}</td>
        <td>${esc((p.competencias || []).join('; '))}</td></tr>`).join('')}</tbody></table></div></section>`;

    app.append(nodo(`<article class="ficha-cap">
      <nav class="indice-fichas" aria-label="Fichas">${CAPS.map((x) => `<a href="#/ficha/${x.id}" class="${x === c ? 'actual' : ''}" title="${esc(x.titulo_es)}">${esc(corto(x))}</a>`).join('')}</nav>
      <p class="etiqueta">${esc(etiquetaCap(c))} · páginas ${esc(c.paginas)}</p>
      <h1>${esc(c.titulo_es)}</h1><p class="en">${esc(c.titulo_en)}</p>
      <div class="fila-botones"><a class="boton principal" href="#/leccion/${c.id}">Hacer la lección</a>
        <a class="boton" href="#/repaso/${c.id}">Repasar sus tarjetas</a></div>
      <div class="global-dos" style="margin-top:32px"><div>
        <div class="caja-suave"><p class="etiqueta">En una frase</p><p class="lectura">${esc(c.idea_central)}</p></div>
        <section class="seccion"><h2>Por qué importa</h2><p>${esc(c.por_que_importa)}</p></section>
        <section class="seccion"><h2>Resumen</h2>${(c.resumen || []).map((p) => `<p class="lectura">${esc(p)}</p>`).join('')}</section>
      </div><div>${figuraDeCapitulo(c)}
        <section class="seccion"><h2>Lo que debes poder explicar</h2><ul class="lista-simple">${(c.puntos_clave || []).map(li).join('')}</ul></section>
      </div></div>
      <section class="seccion"><h2>Listas y clasificaciones</h2>${(c.listas || []).map(tablaLista).join('')}</section>
      ${extra}
      <section class="seccion"><h2>Términos</h2><dl class="glosario">${(c.terminos || []).map((t) =>
        `<dt>${esc(t.es)} <span class="en">${esc(t.en || '')}</span></dt><dd>${esc(t.definicion)}</dd>`).join('')}</dl></section>
      ${(c.trampas || []).length ? `<section class="seccion"><h2>Ojo con estas confusiones</h2><ul class="lista-simple">${c.trampas.map(li).join('')}</ul></section>` : ''}
      ${(c.reflexion || []).length ? `<section class="seccion"><h2>Para tu organización</h2><ul class="lista-simple">${c.reflexion.map(li).join('')}</ul></section>` : ''}
    </article>`));
    activarClics(app, '[data-paso]', (g) => { const x = pasosVolante.find((p) => String(p.paso.numero) === g.dataset.paso); if (x) location.hash = `#/ficha/${x.id}`; });
    activarClics(app, '[data-capa]', (g) => { const capa = D.marco.capas.find((k) => k.id === g.dataset.capa); const x = capa && CAPS.find((p) => p.numero === capa.capitulo); if (x) location.hash = `#/ficha/${x.id}`; });
  }

  // ============================================================
  // 9. El motor de sesiones (lecciones y práctica)
  //    Muestra una pantalla a la vez con una barra de progreso y un botón principal abajo.
  // ============================================================
  function iniciarSesion(pasos, salir) {
    document.body.classList.add('modo-leccion');
    const raiz = nodo(`<div class="leccion">
      <div class="leccion-barra"><a class="cerrar" href="${salir}" aria-label="Salir de la lección">×</a>
        <div class="progreso" role="progressbar" aria-label="Avance"><span></span></div><span class="contador"></span></div>
      <div class="leccion-cuerpo" aria-live="polite"></div>
      <div class="leccion-acciones"><div class="leccion-acciones-dentro"><span class="pista"></span><button class="boton principal"></button></div></div>
    </div>`);
    app.append(raiz);
    const cuerpo = raiz.querySelector('.leccion-cuerpo');
    const relleno = raiz.querySelector('.progreso span');
    const contador = raiz.querySelector('.contador');
    const acciones = raiz.querySelector('.leccion-acciones');
    const pista = raiz.querySelector('.pista');
    const boton = raiz.querySelector('.leccion-acciones .boton');
    let i = 0;
    let accionBoton = null;

    const api = {
      marcador: { aciertos: 0, total: 0, fallos: [] },
      totalPasos: pasos.length,
      boton(texto, habilitado = true, accion = null) { boton.textContent = texto; boton.disabled = !habilitado; accionBoton = accion; },
      pista(texto, tipo) { pista.textContent = texto || ''; acciones.classList.remove('acierto', 'error'); if (tipo) acciones.classList.add(tipo); },
      avanzar() { i++; mostrar(); },
      registrar(ok, referencia) { api.marcador.total++; if (ok) api.marcador.aciertos++; else if (referencia) api.marcador.fallos.push(referencia); },
    };
    boton.addEventListener('click', () => { if (!boton.disabled && accionBoton) accionBoton(); });
    alPulsarEnter = () => boton.click();

    function mostrar() {
      if (i >= pasos.length) { location.hash = salir; return; }
      const paso = pasos[i];
      cuerpo.innerHTML = '';
      cuerpo.style.animation = 'none'; void cuerpo.offsetWidth; cuerpo.style.animation = '';
      relleno.style.width = `${Math.round(((i + 1) / pasos.length) * 100)}%`;
      contador.textContent = `${i + 1} / ${pasos.length}`;
      alPulsarNumero = null;
      api.pista('');
      api.boton('Continuar', true, api.avanzar);
      PANTALLAS[paso.tipo](paso, cuerpo, api);
      window.scrollTo(0, 0);
    }
    mostrar();
  }

  // ============================================================
  // 10. Tipos de pantalla
  // ============================================================
  const PANTALLAS = {

    // 10.1 Portada de la lección: dónde estás y por qué importa
    portada(paso, cont, api) {
      const c = paso.cap;
      const minutos = Math.max(4, Math.round(api.totalPasos * 0.45));
      cont.innerHTML = `<p class="paso-numero">${esc(etiquetaCap(c))} · páginas ${esc(c.paginas)}</p>
        <h1>${esc(c.titulo_es)}</h1><p class="en">${esc(c.titulo_en)}</p>
        ${mapaLibro(c)}
        ${figuraDeCapitulo(c)}
        <div class="caja-suave" style="margin-top:16px"><p class="etiqueta">Por qué importa</p><p>${esc(c.por_que_importa)}</p></div>
        <p class="suave" style="margin-top:16px">${api.totalPasos} pantallas · unos ${minutos} minutos</p>`;
      api.boton('Empezar', true, api.avanzar);
    },

    // 10.2 Una idea por pantalla
    texto(paso, cont) {
      cont.innerHTML = `<p class="paso-numero">${esc(paso.etiqueta)}</p><p class="lectura">${esc(paso.texto)}</p>`;
    },

    // 10.3 Pregunta de opción múltiple con respuesta inmediata
    pregunta(paso, cont, api) {
      const q = paso.q;
      let elegida = null;
      let resuelta = false;
      cont.innerHTML = `${paso.gancho ? '<p class="etiqueta">Antes de empezar, usa tu intuición</p>' : `<p class="paso-numero">${esc(paso.etiqueta || 'Comprueba')}</p>`}
        <h2>${esc(q.enunciado)}</h2><div class="opciones"></div><div class="retro oculto"></div>`;
      const caja = cont.querySelector('.opciones');
      const retro = cont.querySelector('.retro');
      const botones = q.opciones.map((t, k) => {
        const b = nodo(`<button class="opcion"><span class="letra">${LETRAS[k]}</span><span>${esc(t)}</span></button>`);
        b.addEventListener('click', () => elegir(k));
        caja.append(b);
        return b;
      });
      function elegir(k) {
        if (resuelta) return;
        elegida = k;
        botones.forEach((b, j) => b.classList.toggle('elegida', j === k));
        api.boton('Comprobar', true, comprobar);
      }
      function comprobar() {
        resuelta = true;
        const ok = elegida === q.correcta;
        botones.forEach((b, j) => {
          b.disabled = true; b.classList.remove('elegida');
          if (j === q.correcta) b.classList.add('correcta'); else if (j === elegida) b.classList.add('incorrecta');
        });
        if (!paso.gancho) api.registrar(ok, { q, cap: paso.cap });
        const titulo = ok ? (paso.gancho ? '¡Bien! Ya lo intuías.' : '¡Correcto!')
          : (paso.gancho ? 'Todavía no, y es normal: para eso es la lección.' : 'No exactamente.');
        retro.className = `retro ${ok ? 'bien' : 'mal'}`;
        retro.innerHTML = `<b>${titulo}</b>${esc(q.explicacion)}`;
        api.pista(ok ? 'Correcto' : 'Lee la explicación', ok ? 'acierto' : 'error');
        api.boton('Continuar', true, api.avanzar);
        alPulsarNumero = null;
      }
      api.boton('Comprobar', false);
      alPulsarNumero = (n) => { if (n <= q.opciones.length) elegir(n - 1); };
    },

    // 10.4 Explorar: tocar cada tarjeta para descubrir su contenido
    explorar(paso, cont, api) {
      const l = paso.lista;
      const items = l.items || [];
      const exigir = items.length <= 8;
      const abiertas = new Set();
      cont.innerHTML = `<p class="paso-numero">Explora</p><h2>${esc(l.nombre_es)}</h2>
        ${l.nombre_en ? `<p class="en">${esc(l.nombre_en)}${l.pagina ? ` · p. ${esc(l.pagina)}` : ''}</p>` : ''}
        <p>${exigir ? `Toca cada una de las ${items.length} tarjetas.` : `Son ${items.length}. Toca las que quieras ver; en la ficha del capítulo están todas en una tabla.`}</p>
        <div class="fichas ${items.length > 8 ? 'largas' : ''}"></div>
        ${l.nota ? `<div class="caja-suave"><p class="etiqueta">Para recordar</p><p>${esc(l.nota)}</p></div>` : ''}`;
      const rejilla = cont.querySelector('.fichas');
      items.forEach((it, k) => {
        const b = nodo(`<button class="ficha-item">${paso.ordenada ? `<span class="num">${k + 1}</span>` : ''}<b>${esc(it.es)}</b>
          ${it.en ? `<span class="en">${esc(it.en)}</span>` : ''}<span class="detalle">${esc(it.detalle || '')}</span></button>`);
        b.addEventListener('click', () => { b.classList.add('abierta'); abiertas.add(k); actualizar(); });
        rejilla.append(b);
      });
      function actualizar() {
        if (!exigir) return;
        const faltan = items.length - abiertas.size;
        api.boton(faltan ? `Faltan ${faltan}` : 'Continuar', !faltan, api.avanzar);
      }
      actualizar();
    },

    // 10.5 Emparejar: unir cada elemento de la izquierda con su pareja de la derecha
    emparejar(paso, cont, api) {
      const pares = paso.pares;
      cont.innerHTML = `<p class="paso-numero">Une las parejas</p><h2>${esc(paso.titulo)}</h2>
        <p>${esc(paso.instruccion)}</p><div class="emparejar"><div class="col izq"></div><div class="col der"></div></div>`;
      let izqSel = null;
      let derSel = null;
      let hechos = 0;
      let errores = 0;
      const crear = (texto, k, lado) => {
        const b = nodo(`<button class="par">${esc(texto)}</button>`);
        b.dataset.k = k;
        b.addEventListener('click', () => {
          if (b.disabled) return;
          if (lado === 'izq') izqSel = b; else derSel = b;
          [...cont.querySelectorAll('.par')].forEach((x) => x.classList.toggle('elegido', x === izqSel || x === derSel));
          probar();
        });
        cont.querySelector(`.${lado}`).append(b);
      };
      pares.forEach((p, k) => crear(p.a, k, 'izq'));
      barajar(pares.map((p, k) => ({ b: p.b, k }))).forEach((p) => crear(p.b, p.k, 'der'));
      function probar() {
        if (!izqSel || !derSel) return;
        const par = [izqSel, derSel];
        if (izqSel.dataset.k === derSel.dataset.k) {
          par.forEach((b) => { b.classList.remove('elegido'); b.classList.add('hecho'); b.disabled = true; });
          hechos++;
        } else {
          errores++;
          par.forEach((b) => { b.classList.remove('elegido'); b.classList.add('fallo'); });
          setTimeout(() => par.forEach((b) => b.classList.remove('fallo')), 450);
        }
        izqSel = null; derSel = null;
        if (hechos === pares.length) {
          api.registrar(errores === 0);
          api.pista(errores ? `Listo, con ${errores} intento${errores > 1 ? 's' : ''} fallido${errores > 1 ? 's' : ''}` : '¡Perfecto, sin errores!', errores ? '' : 'acierto');
          api.boton('Continuar', true, api.avanzar);
        }
      }
      api.boton('Une todas las parejas', false);
    },

    // 10.6 Ordenar: tocar las piezas en el orden correcto
    ordenar(paso, cont, api) {
      const banco = barajar(paso.items.map((t, k) => ({ t, k })));
      let colocadas = [];
      let resuelto = false;
      cont.innerHTML = `<p class="paso-numero">Ordena</p><h2>${esc(paso.titulo)}</h2><p>${esc(paso.instruccion)}</p>
        <div class="ordenar-zona"></div><div class="ordenar-banco"></div><div class="retro oculto"></div>`;
      const zona = cont.querySelector('.ordenar-zona');
      const bancoEl = cont.querySelector('.ordenar-banco');
      const retro = cont.querySelector('.retro');
      function dibujar() {
        zona.innerHTML = ''; bancoEl.innerHTML = '';
        colocadas.forEach((p, pos) => {
          const b = nodo(`<button class="pieza"><span>${esc(p.t)}</span></button>`);
          b.addEventListener('click', () => { if (resuelto) return; colocadas.splice(pos, 1); dibujar(); });
          zona.append(b);
        });
        banco.filter((p) => !colocadas.includes(p)).forEach((p) => {
          const b = nodo(`<button class="pieza">${esc(p.t)}</button>`);
          b.addEventListener('click', () => { colocadas.push(p); dibujar(); });
          bancoEl.append(b);
        });
        api.boton('Comprobar', colocadas.length === paso.items.length, comprobar);
      }
      function comprobar() {
        resuelto = true;
        const ok = colocadas.every((p, pos) => p.k === pos);
        [...zona.children].forEach((b, pos) => { b.classList.add(colocadas[pos].k === pos ? 'bien' : 'mal'); b.disabled = true; });
        api.registrar(ok);
        if (!ok) {
          retro.className = 'retro mal';
          retro.innerHTML = `<b>El orden correcto es:</b><ol class="lista-simple">${paso.items.map(li).join('')}</ol>`;
        }
        api.pista(ok ? '¡Orden correcto!' : 'Compara con el orden correcto', ok ? 'acierto' : 'error');
        api.boton('Continuar', true, api.avanzar);
      }
      dibujar();
    },

    // 10.7 El paso del volante como proceso: insumo → método → resultado
    proceso(paso, cont) {
      const c = paso.cap;
      cont.innerHTML = `<p class="paso-numero">El paso como proceso</p><h2>${esc(c.titulo_es)}</h2>
        <p>${esc(c.paso.objetivo)}</p>${procesoHTML(c.paso)}
        <div class="caja-suave"><p class="etiqueta">Qué entrega al paso siguiente</p><p>${esc(c.paso.conecta_con || '')}</p></div>`;
    },

    // 10.8 Confusiones frecuentes
    ojo(paso, cont) {
      cont.innerHTML = `<p class="paso-numero">Ojo con esto</p><h2>Confusiones que el capítulo corrige</h2>
        <div class="opciones">${paso.cap.trampas.map((t) => `<div class="caja-suave">${esc(t)}</div>`).join('')}</div>`;
    },

    // 10.9 Reflexión: aplicar el capítulo a la propia organización (se guarda en el navegador)
    reflexion(paso, cont) {
      const c = paso.cap;
      const guardadas = estado.reflexiones[c.id] || [];
      cont.innerHTML = `<p class="paso-numero">Aplícalo</p><h2>Piensa en tu organización</h2>
        <p class="suave">Escribe una respuesta breve, aunque sea de una línea. Se guarda solo en este navegador.</p>
        ${c.reflexion.map((q, k) => `<label class="bloque-reflexion"><b>${esc(q)}</b>
          <textarea rows="3" data-k="${k}">${esc(guardadas[k] || '')}</textarea></label>`).join('')}`;
      cont.querySelectorAll('textarea').forEach((t) => t.addEventListener('input', () => {
        estado.reflexiones[c.id] = estado.reflexiones[c.id] || [];
        estado.reflexiones[c.id][Number(t.dataset.k)] = t.value;
        guardar();
      }));
    },

    // 10.10 Cierre de la lección: puntaje, idea central y puntos clave
    cierre(paso, cont, api) {
      const c = paso.cap;
      const m = api.marcador;
      estado.lecciones[c.id] = { completada: true, aciertos: m.aciertos, total: m.total, fecha: new Date().toISOString().slice(0, 10) };
      guardar();
      const sig = siguienteCap(c);
      cont.innerHTML = `<p class="etiqueta">Lección completada</p><h1>${esc(c.titulo_es)}</h1>
        <p>Acertaste <b>${m.aciertos} de ${m.total}</b> ejercicios a la primera.</p>
        <div class="caja-suave"><p class="etiqueta">En una frase</p><p class="lectura">${esc(c.idea_central)}</p></div>
        <h2 style="margin-top:32px">Lo que debes poder explicar sin mirar</h2>
        <ul class="lista-simple">${(c.puntos_clave || []).map(li).join('')}</ul>
        <div class="fila-botones"><a class="boton" href="#/ficha/${c.id}">Ver la ficha completa</a>
          <a class="boton" href="#/repaso/${c.id}">Repasar sus tarjetas</a></div>`;
      api.pista(m.total && m.aciertos === m.total ? 'Sin errores' : '', m.total && m.aciertos === m.total ? 'acierto' : '');
      api.boton(sig ? `Siguiente: ${etiquetaCap(sig)}` : 'Volver a la ruta', true, () => { location.hash = sig ? `#/leccion/${sig.id}` : '#/'; });
    },

    // 10.11 Resultado de una ronda de práctica
    resultado(paso, cont, api) {
      const m = api.marcador;
      cont.innerHTML = `<p class="etiqueta">Ronda terminada</p><h1>${m.aciertos} de ${m.total} correctas</h1>
        ${m.fallos.length ? `<h2>Para volver a mirar</h2><ul class="lista-simple">${m.fallos.map((f) =>
          `<li>${esc(f.q.enunciado)} <a href="#/ficha/${f.cap.id}">(${esc(etiquetaCap(f.cap))})</a></li>`).join('')}</ul>` : '<p>Sin errores. Excelente.</p>'}`;
      api.boton('Otra ronda', true, () => { enrutar(); });
    },
  };

  // ============================================================
  // 11. Armar una lección a partir de los datos de un capítulo
  //     Orden: portada → pregunta de intuición → ideas intercaladas con listas y preguntas
  //            → proceso (si es un paso del volante) → términos → confusiones → preguntas → reflexión → cierre
  // ============================================================
  function construirLeccion(c) {
    const pasos = [{ tipo: 'portada', cap: c }];
    const preguntas = (c.preguntas || []).map((q) => q);
    let iGancho = preguntas.findIndex((q) => q.nivel === 'aplicar');
    if (iGancho < 0) iGancho = 0;
    const gancho = preguntas.splice(iGancho, 1)[0];
    if (gancho) pasos.push({ tipo: 'pregunta', q: gancho, gancho: true, cap: c });

    const textos = c.resumen || [];
    const bloques = (c.listasLeccion || []).map((k) => bloqueLista(c.listas[k], c)).filter((b) => b.length);
    // Repartir los bloques de listas a lo largo de las ideas (después de la idea «hueco»)
    const hueco = (j) => Math.max(0, Math.round(((j + 1) * textos.length) / (bloques.length + 1)) - 1);
    textos.forEach((t, k) => {
      pasos.push({ tipo: 'texto', texto: t, etiqueta: `Idea ${k + 1} de ${textos.length}` });
      bloques.forEach((b, j) => { if (hueco(j) === k) pasos.push(...b); });
      if (k % 2 === 1 && preguntas.length > 2) pasos.push({ tipo: 'pregunta', q: preguntas.shift(), cap: c });
    });

    if (c.paso) {
      pasos.push({ tipo: 'proceso', cap: c });
      const act = c.paso.actividades || [];
      // Para ordenar basta el nombre corto de cada actividad (lo que va antes de los dos puntos)
      const cortas = act.map((a) => sinPistas(/^[^:]{4,60}:/.test(a) ? a.split(':')[0] : a));
      if (act.length >= 3 && act.length <= 8) pasos.push({ tipo: 'ordenar', titulo: `El método del paso ${c.paso.numero}`, instruccion: 'Toca las actividades en el orden en que ocurren.', items: cortas });
    }

    // Términos: grupos de 4 para unir con su definición
    const T = c.terminos || [];
    const grupos = [];
    for (let k = 0; k < T.length; k += 4) grupos.push(T.slice(k, k + 4));
    if (grupos.length > 1 && grupos[grupos.length - 1].length < 2) grupos[grupos.length - 2].push(...grupos.pop());
    grupos.filter((g) => g.length >= 2).forEach((g) => pasos.push({
      tipo: 'emparejar', titulo: 'Términos clave', instruccion: 'Une cada término con su definición.',
      pares: g.map((t) => ({ a: t.en ? `${t.es} (${t.en})` : t.es, b: t.definicion })),
    }));

    if ((c.trampas || []).length) pasos.push({ tipo: 'ojo', cap: c });
    preguntas.forEach((q) => pasos.push({ tipo: 'pregunta', q, cap: c, etiqueta: 'Comprueba' }));
    if ((c.reflexion || []).length) pasos.push({ tipo: 'reflexion', cap: c });
    pasos.push({ tipo: 'cierre', cap: c });
    return pasos;
  }

  // bloqueLista(): pantallas para una lista: explorar y luego ordenar, unir o encontrar al intruso
  function bloqueLista(l, c) {
    if (!l) return [];
    const items = l.items || [];
    const n = items.length;
    const bloque = [{ tipo: 'explorar', lista: l, ordenada: l.ordenada }];
    const conDetalle = items.every((i) => i.detalle);
    if (l.ordenada && n >= 3 && n <= 10) {
      bloque.push({ tipo: 'ordenar', titulo: l.nombre_es, instruccion: 'Toca los elementos en el orden correcto.', items: items.map((i) => sinPistas(i.es)) });
    } else if (n >= 3 && n <= 8 && conDetalle) {
      const elegidos = n > 5 ? barajar(items).slice(0, 5) : items;
      bloque.push({ tipo: 'emparejar', titulo: l.nombre_es, instruccion: 'Une cada elemento con su descripción.',
        pares: elegidos.map((i) => ({ a: i.es, b: primeraOracion(i.detalle) })) });
    } else if (n > 8) {
      const q = preguntaIntruso(l, c);
      if (q) bloque.push({ tipo: 'pregunta', q, cap: c, etiqueta: '¿Cuál no pertenece?' });
    }
    return bloque;
  }

  // preguntaIntruso(): tres elementos de la lista y uno de otra lista del libro; hay que hallar el ajeno
  function preguntaIntruso(l, c) {
    const propios = new Set();
    l.items.forEach((i) => { propios.add(normalizar(i.es)); if (i.en) propios.add(normalizar(i.en)); });
    const candidatos = [];
    TODAS_LISTAS.forEach((x) => {
      if (x.cap.id === c.id || !x.cap.listasLeccion || !x.cap.listasLeccion.includes(x.cap.listas.indexOf(x.lista))) return;
      x.lista.items.forEach((i) => {
        if (i.es.length > 80 || propios.has(normalizar(i.es)) || (i.en && propios.has(normalizar(i.en)))) return;
        candidatos.push({ texto: i.es, origen: x });
      });
    });
    if (!candidatos.length || l.items.length < 3) return null;
    const intruso = candidatos[Math.floor(Math.random() * candidatos.length)];
    const tres = barajar(l.items).slice(0, 3).map((i) => i.es);
    const opciones = barajar([...tres, intruso.texto]);
    return {
      enunciado: `¿Cuál de estas opciones NO forma parte de «${l.nombre_es}»?`,
      opciones,
      correcta: opciones.indexOf(intruso.texto),
      explicacion: `«${intruso.texto}» viene de otra lista: «${intruso.origen.lista.nombre_es}» (${etiquetaCap(intruso.origen.cap)}). Las otras tres sí forman parte de «${l.nombre_es}».`,
    };
  }

  function vistaLeccion(id) {
    const c = porId[id];
    if (!c) { location.hash = '#/'; return; }
    iniciarSesion(construirLeccion(c), '#/');
  }

  // ============================================================
  // 12. Vista: repaso con tarjetas (repetición espaciada, método de cajas de Leitner)
  //     Caja 1: hoy · caja 2: en 1 día · caja 3: en 3 días · caja 4: en 7 días · caja 5: en 15 días
  // ============================================================
  const INTERVALOS = [0, 0, 1, 3, 7, 15];

  function mazoCompleto() {
    const mazo = [];
    CAPS.forEach((c) => {
      (c.tarjetas || []).forEach((t, k) => mazo.push({ id: `${c.id}-t${k}`, cap: c, frente: t.frente, reverso: t.reverso }));
      (c.terminos || []).forEach((t, k) => mazo.push({ id: `${c.id}-g${k}`, cap: c,
        frente: `¿Qué es «${t.es}»${t.en ? ` (${t.en})` : ''}?`, reverso: t.definicion }));
    });
    return mazo;
  }

  function vistaRepaso(id) {
    const filtroCap = porId[id];
    let filtroParte = null;
    const s = nodo(`<section class="columna"><h1>Repasar</h1>
      <p>Tarjetas de pregunta y respuesta. Las que sabes vuelven en unos días; las que no, vuelven hoy mismo.
      Diez minutos diarios bastan para fijar el libro.</p>
      <div class="filtros"></div><div class="cajas"></div><div class="zona-carta"></div></section>`);
    app.append(s);
    const filtros = s.querySelector('.filtros');
    const zona = s.querySelector('.zona-carta');

    function dibujarFiltros() {
      const opciones = [{ t: 'Todo el libro', p: null }, ...D.partes.map((p) => ({ t: p.corto, p: p.numero }))];
      filtros.innerHTML = filtroCap
        ? `<button class="activo">${esc(etiquetaCap(filtroCap))}</button><button data-todo>Ver todo el libro</button>`
        : opciones.map((o) => `<button data-p="${o.p}" class="${filtroParte === o.p ? 'activo' : ''}">${esc(o.t)}</button>`).join('');
      filtros.querySelectorAll('button[data-p]').forEach((b) => b.addEventListener('click', () => {
        filtroParte = b.dataset.p === 'null' ? null : Number(b.dataset.p); dibujarFiltros(); empezar();
      }));
      const todo = filtros.querySelector('[data-todo]');
      if (todo) todo.addEventListener('click', () => { location.hash = '#/repaso'; });
    }

    function empezar() {
      const hoy = diaHoy();
      const mazo = mazoCompleto().filter((t) => (filtroCap ? t.cap === filtroCap : filtroParte === null || t.cap.parte === filtroParte));
      const conteo = [0, 0, 0, 0, 0, 0];
      mazo.forEach((t) => { const st = estado.tarjetas[t.id]; conteo[st ? st.caja : 0]++; });
      s.querySelector('.cajas').innerHTML = `<div><b>${conteo[0]}</b>nuevas</div><div><b>${conteo[1]}</b>caja 1</div>
        <div><b>${conteo[2]}</b>caja 2</div><div><b>${conteo[3]}</b>caja 3</div><div><b>${conteo[4] + conteo[5]}</b>caja 4–5</div>`;
      const vencidas = barajar(mazo.filter((t) => estado.tarjetas[t.id] && estado.tarjetas[t.id].proxima <= hoy));
      // Tarjetas nuevas: primero las de lecciones ya completadas, luego en el orden del libro
      const nuevas = mazo.filter((t) => !estado.tarjetas[t.id])
        .sort((a, b) => Number(completada(b.cap)) - Number(completada(a.cap))).slice(0, 15);
      const cola = [...vencidas.slice(0, 25), ...nuevas];
      sesionTarjetas(cola);
    }

    function sesionTarjetas(cola) {
      if (!cola.length) {
        zona.innerHTML = `<div class="caja-suave"><p class="etiqueta">Al día</p><p>No tienes tarjetas pendientes en este grupo.
          Vuelve mañana o haz una <a href="#/practica">ronda de práctica</a>.</p></div>`;
        return;
      }
      const t = cola[0];
      zona.innerHTML = `<p class="suave">${cola.length} por repasar hoy</p>
        <div class="repaso-carta" tabindex="0" role="button" aria-label="Voltear la tarjeta"><div>
          <h2>${esc(t.frente)}</h2><div class="reverso"><p class="lectura">${esc(t.reverso)}</p></div>
          <p class="fuente">${esc(etiquetaCap(t.cap))} · ${esc(t.cap.titulo_es)}</p></div></div>
        <div class="fila-botones acciones-carta"><button class="boton principal" data-a="ver">Mostrar respuesta</button></div>`;
      const carta = zona.querySelector('.repaso-carta');
      const acciones = zona.querySelector('.acciones-carta');
      const voltear = () => {
        carta.classList.add('volteada');
        acciones.innerHTML = `<button class="boton" data-a="no">Otra vez (1)</button><button class="boton principal" data-a="si">La sabía (2)</button>`;
        acciones.querySelector('[data-a=no]').addEventListener('click', () => responder(false));
        acciones.querySelector('[data-a=si]').addEventListener('click', () => responder(true));
        alPulsarNumero = (n) => { if (n === 1) responder(false); if (n === 2) responder(true); };
      };
      carta.addEventListener('click', voltear);
      acciones.querySelector('[data-a=ver]').addEventListener('click', voltear);
      alPulsarEnter = voltear;
      alPulsarNumero = null;
      function responder(sabia) {
        const st = estado.tarjetas[t.id] || { caja: 0 };
        st.caja = sabia ? Math.min(5, st.caja + 1) : 1;
        st.proxima = diaHoy() + INTERVALOS[st.caja];
        estado.tarjetas[t.id] = st;
        guardar();
        cola.shift();
        if (!sabia) cola.push(t);
        alPulsarEnter = null;
        sesionTarjetas(cola);
      }
    }

    dibujarFiltros();
    empezar();
  }

  // ============================================================
  // 13. Vista: recordar listas (escribir de memoria los elementos de una lista)
  // ============================================================
  function vistaListas(clave) {
    const elegida = TODAS_LISTAS.find((x) => x.clave === clave);
    if (!elegida) {
      const candidatas = TODAS_LISTAS.filter((x) => x.lista.items.length >= 3 && x.lista.items.length <= 30);
      app.append(nodo(`<section class="columna"><h1>Recordar listas</h1>
        <p>El libro está lleno de listas: tipos, pasos, pilares, servicios, competencias. Elige una y escribe de memoria
        todos los elementos que recuerdes; vale en español o en inglés y en cualquier orden.</p>
        ${CAPS.map((c) => {
          const propias = candidatas.filter((x) => x.cap === c);
          if (!propias.length) return '';
          return `<h3 style="margin-top:28px">${esc(etiquetaCap(c))} · ${esc(c.titulo_es)}</h3><ul class="lista-simple">${propias.map((x) => {
            const mejor = estado.listas[x.clave];
            return `<li><a href="#/listas/${x.clave}">${esc(x.lista.nombre_es)}</a> <span class="suave">(${x.lista.items.length}${mejor != null ? ` · tu mejor marca: ${mejor}` : ''})</span></li>`;
          }).join('')}</ul>`;
        }).join('')}</section>`));
      return;
    }
    const l = elegida.lista;
    const items = l.items;
    const encontrados = new Set();
    let rendido = false;
    const s = nodo(`<section class="columna"><p class="etiqueta"><a href="#/listas">Recordar listas</a> · ${esc(etiquetaCap(elegida.cap))}</p>
      <h1>${esc(l.nombre_es)}</h1><p>Son <b>${items.length}</b>. Escribe uno y pulsa Enter.</p>
      <form class="recordar-entrada"><input type="text" autocomplete="off" placeholder="Escribe un elemento…" aria-label="Elemento de la lista">
      <button class="boton principal" type="submit">Probar</button></form>
      <p class="aviso suave" aria-live="polite"></p><div class="recordar-huecos"></div>
      <div class="fila-botones"><button class="boton" data-a="rendirse">Mostrar los que faltan</button>
      <a class="boton" href="#/ficha/${elegida.cap.id}">Ver la ficha</a></div></section>`);
    app.append(s);
    const huecos = s.querySelector('.recordar-huecos');
    const aviso = s.querySelector('.aviso');
    const entrada = s.querySelector('input');
    function dibujar() {
      huecos.innerHTML = items.map((it, k) => {
        const lleno = encontrados.has(k);
        const clase = lleno ? 'lleno' : rendido ? 'revelado' : '';
        return `<div class="hueco ${clase}">${k + 1}. ${lleno || rendido ? `<b>${esc(it.es)}</b> <span class="en">${esc(it.en || '')}</span>` : '…'}</div>`;
      }).join('');
    }
    // coincide(): acepta el texto si es igual, si uno contiene al otro o si comparte la mayoría de palabras largas
    function coincide(texto, it) {
      const a = normalizar(texto);
      if (a.length < 3) return false;
      return [it.es, it.en].filter(Boolean).some((nombre) => {
        const b = normalizar(nombre);
        if (a === b || (a.length >= 5 && b.includes(a)) || (b.length >= 5 && a.includes(b))) return true;
        const palabras = b.split(' ').filter((p) => p.length >= 4);
        const mias = new Set(a.split(' '));
        const comunes = palabras.filter((p) => mias.has(p)).length;
        return palabras.length > 0 && comunes / palabras.length >= 0.6;
      });
    }
    s.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (rendido) return;
      const texto = entrada.value;
      const k = items.findIndex((it, j) => !encontrados.has(j) && coincide(texto, it));
      if (k >= 0) {
        encontrados.add(k);
        aviso.textContent = `Bien: «${items[k].es}». Llevas ${encontrados.size} de ${items.length}.`;
        estado.listas[elegida.clave] = Math.max(estado.listas[elegida.clave] || 0, encontrados.size);
        guardar();
      } else {
        aviso.textContent = items.some((it, j) => encontrados.has(j) && coincide(texto, it)) ? 'Ese ya lo tienes.' : 'No lo encuentro en esta lista. Prueba con otras palabras.';
      }
      entrada.value = '';
      dibujar();
    });
    s.querySelector('[data-a=rendirse]').addEventListener('click', () => { rendido = true; dibujar(); aviso.textContent = `Recordaste ${encontrados.size} de ${items.length}. Los rojos son para el próximo intento.`; });
    dibujar();
    entrada.focus();
  }

  // ============================================================
  // 14. Vista: práctica tipo examen (rondas de 10 preguntas al azar)
  // ============================================================
  let partePractica = null;
  function vistaPractica() {
    const s = nodo(`<section class="columna"><h1>Practicar</h1>
      <p>Rondas de 10 preguntas al azar, con la explicación de cada respuesta. Elige de qué parte del libro.</p>
      <div class="filtros"></div><div class="fila-botones"><button class="boton principal" data-a="ir">Empezar ronda</button></div>
      <p class="suave" style="margin-top:24px">Consejo: en la lección o en la práctica puedes responder con las teclas 1 a 4 y avanzar con Enter.</p></section>`);
    app.append(s);
    const filtros = s.querySelector('.filtros');
    const dibujar = () => {
      const opciones = [{ t: 'Todo el libro', p: null }, ...D.partes.map((p) => ({ t: p.corto, p: p.numero }))];
      filtros.innerHTML = opciones.map((o) => `<button data-p="${o.p}" class="${partePractica === o.p ? 'activo' : ''}">${esc(o.t)}</button>`).join('');
      filtros.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { partePractica = b.dataset.p === 'null' ? null : Number(b.dataset.p); dibujar(); }));
    };
    dibujar();
    s.querySelector('[data-a=ir]').addEventListener('click', () => {
      const todas = [];
      CAPS.filter((c) => partePractica === null || c.parte === partePractica)
        .forEach((c) => (c.preguntas || []).forEach((q) => todas.push({ tipo: 'pregunta', q, cap: c, etiqueta: `${etiquetaCap(c)} · ${c.titulo_es}` })));
      app.innerHTML = '';
      iniciarSesion([...barajar(todas).slice(0, 10), { tipo: 'resultado' }], '#/practica');
    });
  }

  // ============================================================
  // 15. Vista: glosario (términos del glosario del libro y de cada capítulo)
  // ============================================================
  function vistaGlosario() {
    const vistos = new Set();
    const entradas = [];
    const agregar = (t, origen) => {
      const llave = normalizar(t.en || t.es);
      if (vistos.has(llave)) return;
      vistos.add(llave);
      entradas.push({ ...t, origen });
    };
    (D.glosario || []).forEach((t) => agregar(t, null));
    CAPS.forEach((c) => (c.terminos || []).forEach((t) => agregar(t, c)));
    entradas.sort((a, b) => a.es.localeCompare(b.es, 'es'));
    const s = nodo(`<section class="columna"><h1>Glosario</h1>
      <p>${entradas.length} términos con su nombre oficial en inglés. Busca en español o en inglés.</p>
      <input class="buscador" type="search" placeholder="Buscar un término…" aria-label="Buscar en el glosario"><dl class="glosario"></dl></section>`);
    app.append(s);
    const lista = s.querySelector('dl');
    const dibujar = (filtro) => {
      const f = normalizar(filtro);
      lista.innerHTML = entradas.filter((t) => !f || normalizar(`${t.es} ${t.en} ${t.definicion}`).includes(f)).map((t) =>
        `<dt>${esc(t.es)} <span class="en">${esc(t.en || '')}</span></dt><dd>${esc(t.definicion)}${t.origen ? ` <a href="#/ficha/${t.origen.id}">(${esc(etiquetaCap(t.origen))})</a>` : ''}</dd>`).join('');
    };
    s.querySelector('input').addEventListener('input', (e) => dibujar(e.target.value));
    dibujar('');
  }

  // ============================================================
  // 16. Arranque
  // ============================================================
  window.PMO = { enrutar, construirLeccion }; // expuesto para las pruebas automáticas
  enrutar();
})();
