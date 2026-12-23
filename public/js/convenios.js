/* ==============================================================================
   PORTAL WEB OFICIAL · INGENIERÍA DE SISTEMAS E INFORMÁTICA · UNAL SEDE MEDELLÍN
   Arquitectura de software, maquetación y desarrollo integral por:
   Santiago Escobar Arias · Representante Estudiantil de Sistemas e Informática
   Facultad de Minas — Universidad Nacional de Colombia, Sede Medellín
   Contacto: saescobara@unal.edu.co | Instagram: @s_escobar__ | WhatsApp: (+57) 312 377 2091
   Firma de autoría: SEA-SIS-UNAL-2026-AUTH-F45123
   Huella SHA-256: f45123e9c6328f942d84c447bcbfbc58f68513a98ed11862fca064413f831c2c
   Todos los derechos reservados © 2026. Ver LICENSE.
   ============================================================================== */

/* =============================================
   MÓDULO CONVENIOS Y BENEFICIOS
   Datos (carpeta data/convenios):
   - indice.json: tipos y la ficha corta de cada convenio (se pide al abrir la página)
   - <id>.json: el detalle y los pasos de cada uno (se pide solo cuando la persona lo abre)
   ============================================= */

const estado = { indice: null, filtro: 'todos', abierto: null };

// Íconos propios y genéricos (no son los logos de las empresas)
const ICONOS = {
  fantasma: '<path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>',
  birrete: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/>',
  funcion: '<path d="M15 4h-2a3 3 0 0 0-3 3v10a3 3 0 0 1-3 3H6"/><path d="M6 11h8M14 14l5 5M19 14l-5 5"/>',
  documento: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  cubo: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  codigo: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  nota: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  manos: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  alianza: '<path d="m11 17 2 2a1 1 0 0 0 1.4 0l4.6-4.6a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0l-.6.6"/><path d="m13 7-2-2a1 1 0 0 0-1.4 0L5 9.6a2 2 0 0 0 0 2.8l1.4 1.4a2 2 0 0 0 2.8 0l.6-.6"/><line x1="8" y1="12" x2="16" y2="12"/>',
};
const icono = (nombre) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre] || ''}</svg>`;
const FLECHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const EXTERNO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

const tipoDe = (id) => estado.indice.tipos.find((t) => t.id === id);
// Solo se enlazan direcciones http(s)
const urlSegura = (url) => (/^https?:\/\//i.test(url) || /^[a-z0-9-]+\.html(#[\w-]*)?$/i.test(url) ? url : '#');


/* ---------- Aliado destacado (siempre de primero, no depende del filtro) ---------- */

/* Mini animaciones de las materias de Math con Jean (SVG + CSS; aparecen al segundo de abrir la lista) */
const S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const ANIM_MATERIA = {
  'Geometría vectorial': `<svg viewBox="0 0 32 32" ${S}><path d="M5 27h22M5 27V5" opacity=".45"/><path d="M5 27l17-5" opacity=".6"/><g class="an-gira"><path d="M5 27l18-14M23 13l-5.2.6M23 13l-1.6 5"/></g></svg>`,
  'Cálculo diferencial': `<svg viewBox="0 0 32 32" ${S}><path d="M3 27C10 27 11 5 29 5" opacity=".6"/><g class="an-tangente"><path d="M-5 0h10" stroke-width="1.8"/><circle r="2" fill="currentColor" stroke="none"/></g></svg>`,
  'Cálculo integral': `<svg viewBox="0 0 32 32" ${S}><path d="M3 28h27" opacity=".5"/><g fill="currentColor" stroke="none">${[0,1,2,3,4].map((i) => `<rect class="an-barra" style="--d:${i*.14}s" x="${4+i*5.4}" y="${22-i*3.6}" width="4.4" height="${6+i*3.6}" rx=".8"/>`).join('')}</g><path d="M3 24C10 22 18 14 30 6" opacity=".9"/></svg>`,
  'Álgebra lineal': `<svg viewBox="0 0 32 32" ${S}><path d="M4 28h24M4 28V4" opacity=".4"/><path class="an-matriz" d="M8 24V12h12v12z" fill="currentColor" fill-opacity=".18"/></svg>`,
  'Cálculo en varias variables': `<svg viewBox="0 0 32 32" ${S}><ellipse class="an-onda" style="--d:0s" cx="16" cy="19" rx="12" ry="5"/><ellipse class="an-onda" style="--d:.25s" cx="16" cy="17" rx="8" ry="3.4"/><ellipse class="an-onda" style="--d:.5s" cx="16" cy="15" rx="4" ry="1.8"/><circle cx="16" cy="6" r="2" fill="currentColor" stroke="none" class="an-cae"/></svg>`,
  'Ecuaciones diferenciales': `<svg viewBox="0 0 32 32" ${S}><path d="M3 16h26" opacity=".35"/><path class="an-traza" pathLength="1" d="M3 16C5 4 8 4 9.5 16S13 28 14.8 16 17.5 8.5 19 16s2.4 5 3.4 0 1.6-2.6 2.4 0 1.4 1 2.4 0"/></svg>`,
  'Estadística 1': `<svg viewBox="0 0 32 32" ${S}><path d="M3 28h26" opacity=".5"/><g fill="currentColor" stroke="none">${[5,10,15,10,5].map((h, i) => `<rect class="an-barra" style="--d:${i*.12}s" x="${4+i*5.2}" y="${28-h-3}" width="4.2" height="${h+3}" rx=".8"/>`).join('')}</g><path d="M3 26C9 26 11 6 16 6s7 20 13 20" opacity=".9"/></svg>`,
  'Física mecánica': `<svg viewBox="0 0 32 32" ${S}><path d="M8 4h16" opacity=".6"/><g class="an-pendulo"><path d="M16 4v17"/><circle cx="16" cy="24" r="3.4" fill="currentColor"/></g></svg>`,
  'Química general': `<svg viewBox="0 0 32 32" ${S}><circle cx="16" cy="16" r="2.6" fill="currentColor" stroke="none"/><g class="an-orbita"><ellipse cx="16" cy="16" rx="13" ry="5" opacity=".55"/><circle cx="29" cy="16" r="1.9" fill="currentColor" stroke="none"/></g><g class="an-orbita an-orbita--b"><ellipse cx="16" cy="16" rx="13" ry="5" opacity=".55"/><circle cx="3" cy="16" r="1.9" fill="currentColor" stroke="none"/></g></svg>`,
};
const animMateria = (m) => `<span class="aliado__anim" aria-hidden="true">${ANIM_MATERIA[m] || ''}</span>`;

// Cerrada es un cupón que cuenta el beneficio; al abrirla salen los pasos, las materias y los enlaces
function pintarAliado() {
  const a = estado.indice.destacado;
  const zona = $('#aliado');
  if (!a) { zona.hidden = true; return; }
  const materias = a.cursos.flatMap((g) => g.materias);
  const abierta = $('.aliado')?.open;            // si la abrieron antes de que llegaran los datos, sigue abierta
  zona.innerHTML = `
    <details class="aliado" id="${esc(a.id)}"${abierta ? ' open' : ''}>
      <summary class="aliado__cupon">
        <span class="aliado__cinta"><span aria-hidden="true">//</span> ${esc(a.cinta)}</span>
        <span class="aliado__gancho">
          <img src="img/${esc(a.id)}.png" alt="${esc(a.nombre)}" width="220" height="219">
          <span>
            <strong class="aliado__titulo">${esc(a.descuento.titulo)}</strong>
            <span class="aliado__para">${esc(a.descuento.texto)}</span>
          </span>
        </span>
        <span class="aliado__corte" aria-hidden="true"></span>
        <span class="aliado__rota" aria-hidden="true">
          ${materias.map((m, i) => `<span${i ? '' : ' data-ve'}>${animMateria(m)}${esc(m)}</span>`).join('')}
        </span>
        <span class="aliado__claves">${[a.datos[0], a.datos.at(-1), a.datos.at(-2)].map((d) => `<span>${esc(d)}</span>`).join('')}</span>
        <span class="aliado__abrir"><span class="aliado__abrir-no">Ver cómo obtenerlo</span><span class="aliado__abrir-si">Ocultar</span>${FLECHA}</span>
      </summary>
      <div class="aliado__cuerpo">
        <h3 class="aliado__lema"><span aria-hidden="true">&gt;</span> ${esc(a.lema)}</h3>
        <p class="aliado__desc">${esc(a.descripcion)}</p>
        <div class="aliado__descuento">
          ${a.descuento.pasos?.length ? `
            <p class="aliado__como">${esc(a.descuento.comoTitulo || 'Cómo usarlo')}</p>
            <ol class="aliado__pasos">
              ${a.descuento.pasos.map((p) => `<li><span class="aliado__paso-n" aria-hidden="true"></span><span><strong>${esc(p.titulo)}</strong> ${esc(p.texto)}</span></li>`).join('')}
            </ol>` : ''}
          ${a.descuento.ayuda ? `<p class="aliado__ayuda">${esc(a.descuento.ayuda)}</p>` : ''}
          ${a.descuento.boton ? `<a class="aliado__boton aliado__boton--principal aliado__boton--codigo" href="${esc(urlSegura(a.descuento.boton.url))}">${esc(a.descuento.boton.texto)}</a>` : ''}
        </div>
        <details class="aliado__materias">
          <summary>Ver las ${materias.length} materias</summary>
          ${a.cursos.map((g) => `<p class="aliado__area">${esc(g.area)}</p><ul>${g.materias.map((m) => `<li><span class="aliado__nombre">${esc(m)}</span>${animMateria(m)}</li>`).join('')}</ul>`).join('')}
        </details>
        <ul class="aliado__datos">${a.datos.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        <div class="aliado__acciones">
          ${a.enlaces.map((e) => `
            <a class="aliado__boton ${e.principal ? 'aliado__boton--principal' : ''}" href="${esc(urlSegura(e.url))}" target="_blank" rel="noopener noreferrer">
              ${esc(e.texto)}${EXTERNO}
            </a>`).join('')}
        </div>
        <p class="aliado__nota">${esc(a.nota)}</p>
      </div>
    </details>`;
  zona.hidden = false;
  rotarMaterias();
}

// En el cupón pasan una por una las materias que cubre
function rotarMaterias() {
  const nombres = $$('.aliado__rota > span');
  if (nombres.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    nombres[i].removeAttribute('data-ve');
    i = (i + 1) % nombres.length;
    nombres[i].setAttribute('data-ve', '');
  }, 2400);
}


/* ---------- Filtros ---------- */

function pintarFiltros() {
  const { tipos, convenios } = estado.indice;
  const opciones = [{ id: 'todos', nombre: 'Todos', total: convenios.length },
    ...tipos.map((t) => ({ id: t.id, nombre: t.nombre, total: convenios.filter((c) => c.tipo === t.id).length }))];

  $('#filtros').innerHTML = opciones.map((o) => `
    <button class="filtro" type="button" data-filtro="${esc(o.id)}" aria-pressed="${o.id === estado.filtro}">
      ${esc(o.nombre)} <span class="filtro__total">${o.total}</span>
    </button>`).join('');

  const tipo = tipoDe(estado.filtro);
  $('#filtros-nota').textContent = tipo ? tipo.descripcion : 'Los convenios son acuerdos de la Universidad; los beneficios son programas de las empresas para estudiantes.';
}

$('#filtros').addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-filtro]');
  if (!boton) return;
  estado.filtro = boton.dataset.filtro;
  pintarFiltros();
  pintarLista();
});


/* ---------- Lista desplegable ---------- */

function pintarLista() {
  const visibles = estado.indice.convenios.filter((c) => estado.filtro === 'todos' || c.tipo === estado.filtro);
  // Si el abierto ya no se ve con este filtro, se cierra
  if (estado.abierto && !visibles.some((c) => c.id === estado.abierto)) estado.abierto = null;

  $('#lista').innerHTML = visibles.map((c) => {
    const abierto = c.id === estado.abierto;
    return `
      <li class="item ${abierto ? 'item--abierto' : ''}" id="item-${esc(c.id)}" style="--color: ${esc(c.color)}">
        <h3 class="item__titulo">
          <button class="item__boton" type="button" data-id="${esc(c.id)}" aria-expanded="${abierto}" aria-controls="panel-${esc(c.id)}">
            <span class="item__icono">${icono(c.icono)}</span>
            <span class="item__texto">
              <span class="item__etiquetas">
                <span class="etiqueta etiqueta--${esc(c.tipo)}">${esc(tipoDe(c.tipo).nombre)}</span>
                <span class="item__categoria">${esc(c.categoria)}</span>
              </span>
              <span class="item__nombre">${esc(c.nombre)}</span>
              <span class="item__resumen">${esc(c.resumen)}</span>
            </span>
            <span class="item__flecha">${FLECHA}</span>
          </button>
        </h3>
        <div class="item__panel" id="panel-${esc(c.id)}" role="region" aria-labelledby="item-${esc(c.id)}" ${abierto ? '' : 'hidden'}></div>
      </li>`;
  }).join('');

  if (estado.abierto) pintarDetalle(estado.abierto);
}

$('#lista').addEventListener('click', (evento) => {
  const boton = evento.target.closest('.item__boton');
  if (boton) alternar(boton.dataset.id);
});

function alternar(id, { desplazar = false } = {}) {
  estado.abierto = estado.abierto === id ? null : id;
  history.replaceState(null, '', estado.abierto ? `#${estado.abierto}` : location.pathname + location.search);

  $$('.item').forEach((item) => {
    const abierto = item.id === `item-${estado.abierto}`;
    item.classList.toggle('item--abierto', abierto);
    $('.item__boton', item).setAttribute('aria-expanded', abierto);
    $('.item__panel', item).hidden = !abierto;
  });
  if (estado.abierto) {
    pintarDetalle(estado.abierto);
    if (desplazar) $(`#item-${CSS.escape(estado.abierto)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}


/* ---------- Detalle (se pide al abrir) ---------- */

const lista = (items, clase = '') => `<ul class="${clase}">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;

function pintarDetalle(id) {
  const panel = $(`#panel-${CSS.escape(id)}`);
  if (!panel) return;
  panel.innerHTML = '<p class="cargando">Cargando…</p>';

  cargarDatos(`convenios/${id}`)
    .then((d) => {
      if (estado.abierto !== id) return;                 // la persona abrió otro mientras cargaba
      panel.innerHTML = `
        <p class="detalle__que">${esc(d.queEs)}</p>

        ${d.alianzas?.length ? `
          <section class="alianzas-bloque">
            <h4>Alianzas Estratégicas para el Bienestar</h4>
            ${d.alianzasIntro ? `<p class="alianzas-intro">${esc(d.alianzasIntro)}</p>` : ''}
            <div class="alianzas-grid">
              ${d.alianzas.map((a) => `
                <div class="alianza-casilla-azul">
                  <div class="alianza-casilla__cuerpo">
                    <span class="alianza-casilla__tag">${esc(a.tipo || 'Alianza Estratégica')}</span>
                    <h5 class="alianza-casilla__nombre">${esc(a.nombre)}</h5>
                    <p class="alianza-casilla__desc">${esc(a.descripcion)}</p>
                  </div>
                  <div class="alianza-casilla__pie">
                    <a href="${esc(urlSegura(a.url))}" target="_blank" rel="noopener noreferrer" class="alianza-casilla__btn">
                      <span>${esc(a.btnTexto || 'Leer más')}</span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>
                    </a>
                  </div>
                </div>`).join('')}
            </div>
          </section>` : ''}

        <div class="detalle__datos">
          <section class="bloque">
            <h4>Quién puede usarlo</h4>${lista(d.quienes)}
          </section>
          <section class="bloque">
            <h4>Qué incluye</h4>${lista(d.incluye)}
          </section>
          <section class="bloque">
            <h4>Qué necesitas</h4>${lista(d.requisitos)}
          </section>
        </div>

        <section class="pasos-bloque">
          <h4>Cómo activarlo</h4>
          <ol class="pasos">
            ${d.pasos.map((p) => `
              <li class="paso">
                <div><strong>${esc(p.titulo)}</strong><p>${esc(p.texto)}</p></div>
              </li>`).join('')}
          </ol>
        </section>

        <div class="enlaces">
          ${d.enlaces.map((e) => `
            <a class="boton ${e.principal ? 'boton--principal' : ''}" href="${esc(urlSegura(e.url))}" target="_blank" rel="noopener noreferrer">
              ${esc(e.texto)}${EXTERNO}
            </a>`).join('')}
        </div>

        ${d.soporte ? `
          <p class="soporte"><strong>Soporte:</strong> ${esc(d.soporte.texto)}${d.soporte.correo
            ? ` <a href="mailto:${esc(d.soporte.correo)}">${esc(d.soporte.correo)}</a>.` : ''}</p>` : ''}

        ${d.consejos?.length ? `<section class="consejos"><h4>Consejos</h4>${lista(d.consejos)}</section>` : ''}

        ${d.porConfirmar?.length ? `
          <aside class="por-confirmar">
            <h4>Por confirmar</h4>${lista(d.porConfirmar)}
          </aside>` : ''}

        <p class="fuentes">Fuentes: ${d.fuentes.map((f) =>
          `<a href="${esc(urlSegura(f.url))}" target="_blank" rel="noopener noreferrer">${esc(f.titulo)}</a>`).join(' · ')}</p>`;
    })
    .catch((error) => mostrarErrorDeCarga(panel, error));
}


// Si cambia el enlace (#id) con la página ya abierta, se abre ese convenio
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (!estado.indice || id === estado.abierto || !estado.indice.convenios.some((c) => c.id === id)) return;
  if (!$(`#item-${CSS.escape(id)}`)) {            // está oculto por el filtro: se muestran todos
    estado.filtro = 'todos';
    pintarFiltros();
    pintarLista();
  }
  alternar(id, { desplazar: true });
});


/* ---------- Inicio ---------- */

cargarDatos('convenios/indice')
  .then((indice) => {
    estado.indice = indice;
    const deLaDireccion = location.hash.slice(1);
    if (indice.convenios.some((c) => c.id === deLaDireccion)) estado.abierto = deLaDireccion;
    pintarAliado();
    pintarFiltros();
    pintarLista();
    if (estado.abierto) $(`#item-${CSS.escape(estado.abierto)}`)?.scrollIntoView({ block: 'start' });
  })
  .catch((error) => mostrarErrorDeCarga($('#lista'), error));
