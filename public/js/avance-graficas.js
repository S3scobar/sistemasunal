/* =============================================
   MI AVANCE · GRÁFICOS
   SVG escrito a mano para los datos (sin librerías): curva de crecimiento con checkpoints,
   promedio por semestre, barras horizontales y composición por tipología.
   Devuelven HTML como texto; probados en tests/avance-graficas.test.mjs.
   ============================================= */
const GRAFICAS = (() => {
  'use strict';

  const ANCHO = 1000;
  const ALTO = 300;
  const MARGEN_X = 4;          // % a cada lado para que el primer y el último checkpoint no queden cortados
  const limpiar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (n) => `${Number(n.toFixed(1))}%`;
  const num = (n, d = 0) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });

  /** Posición de cada punto en % del lienzo (x de izquierda a derecha, y de arriba abajo). */
  function coordenadas(puntos, exigidos) {
    const n = puntos.length;
    return puntos.map((p, i) => ({
      x: n === 1 ? 50 : MARGEN_X + (i * (100 - MARGEN_X * 2)) / (n - 1),
      y: 100 - (Math.min(exigidos, p.acumulado) / (exigidos || 1)) * 100,
    }));
  }
  const trazo = (coords) => coords.map((c, i) => `${i ? 'L' : 'M'}${((c.x / 100) * ANCHO).toFixed(1)} ${((c.y / 100) * ALTO).toFixed(1)}`).join(' ');

  const TEXTO_TIPO = { inicio: 'punto de partida', hecho: 'semestre cursado', curso: 'semestre en curso', proyectado: 'proyección' };

  function curva(datos, opciones = {}) {
    const { puntos, exigidos } = datos;
    const coords = coordenadas(puntos, exigidos);
    const ultimoHecho = puntos.reduce((u, p, i) => (p.tipo === 'inicio' || p.tipo === 'hecho' ? i : u), 0);
    const real = coords.slice(0, ultimoHecho + 1);
    const futuro = coords.slice(ultimoHecho);
    const area = real.length > 1 ? `${trazo(real)} L${((real.at(-1).x / 100) * ANCHO).toFixed(1)} ${ALTO} L${((real[0].x / 100) * ANCHO).toFixed(1)} ${ALTO} Z` : '';
    const guias = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ y: 100 - f * 100, valor: Math.round(exigidos * f) }));
    const items = puntos.map((p, i) => {
      if (p.tipo === 'inicio') return '';
      const activo = opciones.seleccion === p.clave;
      return `
        <li class="curva__item curva__item--${p.tipo}" style="--x: ${coords[i].x.toFixed(2)}%; --y: ${coords[i].y.toFixed(2)}%">
          <button type="button" class="curva__punto" data-semestre="${p.clave}" aria-pressed="${activo}">
            <span class="visualmente-oculto">${limpiar(p.etiqueta)}, ${TEXTO_TIPO[p.tipo]}: ${p.acumulado} créditos acumulados. Ver detalle</span>
          </button>
          <span class="curva__valor" aria-hidden="true">${p.acumulado}</span>
          <span class="curva__periodo" aria-hidden="true">${limpiar(p.etiqueta)}</span>
        </li>`;
    }).join('');
    return `
      <div class="curva" style="--puntos: ${puntos.length}">
        <div class="curva__marco">
          <ul class="curva__eje" aria-hidden="true">${guias.map((g) => `<li style="--y: ${g.y}%">${g.valor}</li>`).join('')}</ul>
          <svg class="curva__lienzo" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            ${guias.map((g) => `<line class="curva__guia" x1="0" x2="${ANCHO}" y1="${(g.y / 100) * ALTO}" y2="${(g.y / 100) * ALTO}" vector-effect="non-scaling-stroke"/>`).join('')}
            ${area ? `<path class="curva__area" d="${area}"/>` : ''}
            ${real.length > 1 ? `<path class="curva__linea" d="${trazo(real)}" vector-effect="non-scaling-stroke" pathLength="1"/>` : ''}
            ${futuro.length > 1 ? `<path class="curva__proyeccion" d="${trazo(futuro)}" vector-effect="non-scaling-stroke"/>` : ''}
          </svg>
          <ol class="curva__puntos">${items}</ol>
        </div>
        <table class="visualmente-oculto">
          <caption>Créditos aprobados acumulados por semestre</caption>
          <tr><th scope="col">Semestre</th><th scope="col">Tipo</th><th scope="col">Créditos acumulados</th></tr>
          ${puntos.map((p) => `<tr><td>${limpiar(p.etiqueta)}</td><td>${TEXTO_TIPO[p.tipo]}</td><td>${p.acumulado}</td></tr>`).join('')}
        </table>
      </div>`;
  }

  /* ---------- Promedio por semestre ---------- */
  function escalaNotas(valores) {
    return { desde: valores.length && Math.min(...valores) >= 3 ? 3 : 0, hasta: 5 };
  }

  function lineaPromedios(semestres, opciones = {}) {
    const con = semestres.filter((s) => typeof s.promedio === 'number');
    if (!con.length) return '';
    const W = 600; const H = 220; const izq = 34; const der = 14; const arriba = 16; const abajo = 34;
    const { desde, hasta } = escalaNotas(con.map((s) => s.promedio));
    const x = (i) => Math.round((con.length === 1 ? (izq + W - der) / 2 : izq + (i * (W - izq - der)) / (con.length - 1)) * 10) / 10;
    const y = (v) => Math.round((arriba + (1 - (v - desde) / (hasta - desde)) * (H - arriba - abajo)) * 10) / 10;
    const marcas = [desde, (desde + hasta) / 2, hasta];
    const papa = typeof opciones.papa === 'number' && opciones.papa >= desde ? opciones.papa : null;
    return `
      <figure class="promedios">
        <svg class="promedios__lienzo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Promedio ponderado de cada semestre">
          ${marcas.map((v) => `<line class="promedios__guia" x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}"/><text class="promedios__eje" x="${izq - 8}" y="${y(v) + 4}" text-anchor="end">${num(v, 1)}</text>`).join('')}
          ${papa !== null ? `<line class="promedios__papa" x1="${izq}" x2="${W - der}" y1="${y(papa)}" y2="${y(papa)}"/><text class="promedios__papa-texto" x="${W - der}" y="${y(papa) - 6}" text-anchor="end">PAPA ${num(papa, 1)}</text>` : ''}
          <polyline class="promedios__linea" points="${con.map((s, i) => `${x(i)},${y(s.promedio)}`).join(' ')}"/>
          ${con.map((s, i) => `<circle class="promedios__punto" cx="${x(i)}" cy="${y(s.promedio)}" r="5"><title>${limpiar(s.etiqueta)}: ${num(s.promedio, 2)}</title></circle>
          <text class="promedios__periodo" x="${x(i)}" y="${H - 10}" text-anchor="middle">${limpiar(s.etiqueta)}</text>`).join('')}
        </svg>
        ${desde > 0 ? `<figcaption class="promedios__nota">El eje empieza en ${num(desde, 1)}.</figcaption>` : ''}
      </figure>`;
  }

  /* ---------- Barras horizontales ---------- */
  function barras(filas) {
    const max = Math.max(0, ...filas.map((f) => f.valor));
    return `
      <ul class="barras">
        ${filas.map((f) => `
          <li class="barras__fila${f.clase ? ` barras__fila--${f.clase}` : ''}" style="--ancho: ${max ? pct((f.valor / max) * 100) : '0%'}">
            <span class="barras__etiqueta">${limpiar(f.etiqueta)}</span>
            <span class="barras__pista" aria-hidden="true"><span class="barras__relleno"></span></span>
            <span class="barras__valor">${num(f.valor)}</span>
          </li>`).join('')}
      </ul>`;
  }

  /* ---------- Composición por tipología ---------- */
  function apilada(filas) {
    return `
      <ul class="composicion">
        ${filas.map((f) => `
          <li class="composicion__fila composicion__fila--${limpiar(f.grupo)}" style="--aprobado: ${pct(f.pctAprobado)}; --inscrito: ${pct(f.pctInscrito)}">
            <span class="composicion__nombre">${limpiar(f.nombre)}</span>
            <span class="composicion__cifra"><b>${f.aprobados} de ${f.exigidos}</b> cr${f.pendientes === 0 ? ', completo' : ''}</span>
            <span class="composicion__pista" aria-hidden="true"><span class="composicion__aprobado"></span><span class="composicion__inscrito"></span></span>
            ${f.inscritos ? `<span class="composicion__nota">${f.inscritos} cr inscritos este semestre</span>` : ''}
          </li>`).join('')}
      </ul>`;
  }

  return { coordenadas, trazo, curva, escalaNotas, lineaPromedios, barras, apilada };
})();

if (typeof module !== 'undefined') module.exports = GRAFICAS;
