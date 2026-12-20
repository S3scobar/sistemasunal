/* =============================================
   MI AVANCE · VISTAS DEL TABLERO
   HTML de cada parte de la pantalla con sesión iniciada: perfil, cifras, pestañas
   (Ruta, Métricas, Logros, Bitácora), desglose de semestre y vitrina de logros.
   Usa el estado y las utilidades de avance.js (se cargan juntos), METRICAS y GRAFICAS.
   ============================================= */

const PESTANAS = [
  { id: 'ruta', texto: 'Ruta' },
  { id: 'metricas', texto: 'Métricas' },
  { id: 'logros', texto: 'Logros' },
  { id: 'bitacora', texto: 'Bitácora' },
];
const NOMBRE_RAREZA = { mitico: 'Mítico', platino: 'Platino', oro: 'Oro', plata: 'Plata', bronce: 'Bronce' };
const ESTADO_MATERIA = { APROBADA: 'Aprobada', REPROBADA: 'Reprobada', CANCELADA: 'Cancelada' };
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const textoEstado = (e) => ESTADO_MATERIA[e] || 'En curso';

/* ---------- Perfil ---------- */
function pintarPerfil(avance, puntos, totalLogros, desbloqueados) {
  const pasoXp = (avance.aprobados / avance.exigidos) * 100;
  const pasoCurso = Math.min(100 - pasoXp, (avance.inscritos / avance.exigidos) * 100);
  const faltan = EXTRAS.faltanParaSiguienteNivel(avance);
  const avatar = typeof AVATAR_SISTEMAS !== 'undefined' ? AVATAR_SISTEMAS.renderAvatarJugador() : '<img src="img/logo-sistemas.jpg" alt="" width="88" height="88">';
  return `
    <section class="perfil" aria-label="Tu perfil">
      <div class="perfil__avatar">
        <svg class="perfil__anillo" viewBox="0 0 120 120" aria-hidden="true">
          <circle class="perfil__anillo-pista" cx="60" cy="60" r="54" pathLength="100"></circle>
          <circle class="perfil__anillo-curso" cx="60" cy="60" r="54" pathLength="100" style="--ini: ${pasoXp}; --len: ${pasoCurso}"></circle>
          <circle class="perfil__anillo-valor" cx="60" cy="60" r="54" pathLength="100" style="--pct: ${pasoXp}"></circle>
        </svg>
        ${avatar}
        <span class="perfil__nivel">Nivel <b data-cuenta="${avance.nivel}">${avance.nivel}</b></span>
      </div>
      <div class="perfil__id">
        <label class="perfil__nombre-wrap">
          <span class="visualmente-oculto">Tu nombre</span>
          <input class="perfil__nombre" id="nombre-jugador" type="text" maxlength="40" value="${esc(estado.nombre)}" placeholder="Escribe tu nombre">
        </label>
        <p class="perfil__rango">${esc(EXTRAS.rangoNivel(avance.nivel))}${estado.racha && estado.racha.dias > 1 ? ` <span class="perfil__racha" title="Días seguidos entrando a Mi avance en este dispositivo">${ICONOS_LOGRO.fuego}racha de ${estado.racha.dias} días</span>` : ''}</p>
        <div class="perfil__xp" role="img" aria-label="${avance.aprobados} de ${avance.exigidos} créditos aprobados">
          <span class="perfil__xp-relleno" style="--ancho: ${pasoXp}%"></span>
          <span class="perfil__xp-curso" style="--inicio: ${pasoXp}%; --ancho: ${pasoCurso}%"></span>
        </div>
        <p class="perfil__xp-texto"><span><b>${avance.aprobados}</b> de ${avance.exigidos} créditos</span><span>${formatear(avance.porcentaje, 1)} %</span></p>
        <p class="perfil__siguiente">${faltan ? `Te ${faltan === 1 ? 'falta <b>1</b> crédito' : `faltan <b>${faltan}</b> créditos`} para el nivel ${avance.nivel + 1}` : 'Nivel máximo alcanzado'}</p>
      </div>
      <div class="perfil__puntos">
        <p class="perfil__puntos-valor"><b data-cuenta="${puntos}">${formatear(puntos)}</b> puntos</p>
        <p class="perfil__puntos-logros">${desbloqueados} de ${totalLogros} logros</p>
        <button type="button" class="tb-boton" data-compartir-jugador>Compartir tarjeta</button>
      </div>
    </section>`;
}

/* ---------- Cifras ---------- */
function pintarCifras(avance, historia) {
  const cifras = [
    { etiqueta: 'Créditos aprobados', valor: avance.aprobados, sufijo: ` de ${avance.exigidos}` },
    { etiqueta: 'Por cursar', valor: avance.pendientes },
    { etiqueta: 'Inscritos ahora', valor: avance.inscritos },
    { etiqueta: 'PAPA', valor: historia.papa, decimales: 1 },
    { etiqueta: 'Materias aprobadas', valor: avance.materiasAprobadas },
    { etiqueta: 'Semestres cursados', valor: avance.semestresCursados },
  ].filter((c) => c.valor !== null && c.valor !== undefined);
  return `
    <dl class="cifras" aria-label="Estadísticas">
      ${cifras.map((c) => `
        <div class="cifras__item">
          <dt>${esc(c.etiqueta)}</dt>
          <dd><b data-cuenta="${c.valor}" data-decimales="${c.decimales || 0}">${formatear(c.valor, c.decimales || 0)}</b>${c.sufijo ? `<small>${c.sufijo}</small>` : ''}</dd>
        </div>`).join('')}
    </dl>`;
}

/* ---------- Ruta: curva, meta y desglose ---------- */
function pintarGraduacion(avance) {
  if (avance.completo) {
    return `
      <aside class="meta" aria-label="Graduación estimada">
        <h2 class="tb-titulo">Graduación estimada</h2>
        <p class="meta__valor meta__valor--listo">Créditos completos</p>
        <p class="meta__texto">Ya cubriste los créditos exigidos del plan. Revisa con tu facultad los requisitos de grado.</p>
      </aside>`;
  }
  return `
    <aside class="meta meta--compacta" aria-label="Graduación estimada">
      <h2 class="tb-titulo">Graduación estimada</h2>
      <div class="meta__fila">
        <p class="meta__valor">${esc(avance.graduacion ? etiquetaPeriodo(avance.graduacion) : '')}</p>
        <p class="meta__ritmo-cifra"><b id="ritmo-valor" class="meta__oro" data-texto="${avance.ritmo}">${avance.ritmo}</b><span>cr por semestre</span></p>
      </div>
      <p class="meta__texto">${avance.semestresFaltantes === 1 ? 'Te falta <b>1</b> semestre' : `Te faltan <b>${avance.semestresFaltantes}</b> semestres`}, contando el que tienes inscrito.</p>
      <label class="meta__ritmo" for="ritmo">
        <span>Cambia el ritmo y mira qué pasa</span>
        <input type="range" id="ritmo" min="6" max="24" step="1" value="${avance.ritmo}">
        <span class="meta__ritmo-escala"><span>6 cr</span><span>24 cr</span></span>
      </label>
      ${avance.ritmo !== avance.ritmoCalculado ? `<button type="button" class="tb-boton tb-boton--suave" id="ritmo-reiniciar">Volver a mi ritmo (${avance.ritmoCalculado} cr)</button>` : ''}
      <p class="meta__aviso">Es una estimación con tu ritmo reciente. Depende de prerrequisitos, oferta de cursos y del trabajo de grado.</p>
    </aside>`;
}

function semestreElegido(curva) {
  const elegibles = curva.puntos.filter((p) => p.tipo !== 'inicio');
  if (elegibles.some((p) => p.clave === estado.semestre)) return estado.semestre;
  // Por defecto, el semestre en curso: ahí se registran las materias que estás viendo
  const curso = elegibles.find((p) => p.tipo === 'curso');
  if (curso) return curso.clave;
  const hechos = elegibles.filter((p) => p.tipo === 'hecho');
  return (hechos.at(-1) || elegibles[0] || {}).clave ?? null;
}

function pintarRuta(avance, curva, semestres) {
  const seleccion = semestreElegido(curva);
  return `
    <div class="ruta">
      <section class="ruta__curva" aria-labelledby="ruta-titulo">
        <div class="ruta__cabeza">
          <h2 class="tb-titulo" id="ruta-titulo">Créditos acumulados por semestre</h2>
          <ul class="leyenda" aria-hidden="true">
            <li class="leyenda__item leyenda__item--hecho">Cursado</li><li class="leyenda__item leyenda__item--curso">En curso</li><li class="leyenda__item leyenda__item--proyectado">Proyección</li>
          </ul>
        </div>
        <p class="ruta__ayuda">Toca un checkpoint para ver el desglose de ese semestre.</p>
        <div class="curva-scroll" tabindex="0" data-lenis-prevent aria-label="Curva de créditos, se desplaza de lado">${GRAFICAS.curva(curva, { seleccion })}</div>
      </section>
      ${pintarGraduacion(avance)}
      <section class="ruta__detalle" id="ruta-detalle" aria-live="polite">${pintarDetalleSemestre(seleccion, curva, semestres, avance)}</section>
    </div>`;
}

function pintarMateriasSemestre(materias) {
  return `
    <div class="tb-tabla-wrap" data-lenis-prevent>
      <table class="tb-tabla">
        <thead><tr><th scope="col">Materia</th><th scope="col" class="num">Cr</th><th scope="col">Tipo</th><th scope="col" class="num">Nota</th><th scope="col">Estado</th></tr></thead>
        <tbody>${materias.map((m) => `
          <tr class="tb-tabla__fila--${m.estado === 'APROBADA' ? 'ok' : m.estado === 'REPROBADA' ? 'mal' : m.estado === 'CANCELADA' ? 'cancelada' : 'curso'}">
            <td>${esc(m.nombre)} <small>${esc(m.codigo)}</small></td><td class="num">${m.creditos}</td><td>${esc(m.tipologia)}</td>
            <td class="num">${m.nota !== null ? formatear(m.nota, 1) : '<span class="tb-sin">sin nota</span>'}</td><td>${textoEstado(m.estado)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function pintarLogrosDelSemestre(etiqueta) {
  const del = [...(estado.vistas || new Map()).values()].filter((v) => v.ok && v.semestre === etiqueta);
  if (!del.length) return '';
  return `
    <div class="semestre__logros">
      <h4 class="semestre__subtitulo">Logros que desbloqueaste</h4>
      <ul class="semestre__chips">${del.map((v) => `<li><button type="button" class="chip-logro chip-logro--${v.categoria}" data-abrir-logro="${esc(v.id)}"><span class="chip-logro__icono">${v.iconoSvg}</span>${esc(v.nombre)}</button></li>`).join('')}</ul>
    </div>`;
}

function pintarDetalleSemestre(clave, curva, semestres, avance) {
  const punto = curva.puntos.find((p) => p.clave === clave);
  if (!punto) return '<p class="tb-vacio">Cuando cierres tu primer semestre aquí verás el desglose de cada uno.</p>';
  if (punto.tipo === 'proyectado') {
    return `
      <header class="semestre__cabeza"><h3 class="semestre__titulo">${esc(punto.etiqueta)}</h3><p class="semestre__tipo">Proyección</p></header>
      <p class="semestre__texto">Si sigues con <b>${avance.ritmo}</b> créditos por semestre, aquí sumarías <b>${punto.creditos}</b> créditos y llegarías a <b>${punto.acumulado}</b> de ${curva.exigidos}.</p>`;
  }
  const s = semestres.find((x) => x.clave === clave);
  if (punto.tipo === 'curso') return pintarSemestreEnCurso(punto, s);
  if (!s) return '';
  const cifras = [
    ['Aprobados', `${s.aprobados} cr`], ['Reprobados', `${s.reprobados} cr`], ['Cancelados', `${s.cancelados} cr`],
    [s.estado === 'curso' ? 'Inscritos' : 'Promedio estimado', s.estado === 'curso' ? `${s.enCurso} cr` : (s.promedio !== null ? formatear(s.promedio, 2) : 'sin notas')],
  ];
  return `
    <header class="semestre__cabeza">
      <h3 class="semestre__titulo">${esc(s.etiqueta)}</h3>
      <p class="semestre__tipo">${s.estado === 'curso' ? 'En curso' : `${plural(s.materias.length, 'materia', 'materias')}, ${punto.acumulado} créditos acumulados`}</p>
    </header>
    <dl class="semestre__cifras">${cifras.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${pintarMateriasSemestre(s.materias)}
    ${pintarLogrosDelSemestre(s.etiqueta)}
    ${s.estado === 'cerrado' ? '<p class="semestre__nota">El promedio sale de tus notas y créditos de ese semestre. Puede diferir un poco del PAPPI oficial.</p>' : ''}`;
}

/* ---------- Métricas ---------- */
/* ---------- Semestre en curso: materias elegidas de la malla y su nota definitiva ---------- */
const ESTADO_CURSO = { APROBADA: ['ok', 'Aprobada'], REPROBADA: ['mal', 'Reprobada'], INSCRITA: ['curso', 'Sin nota'] };

function pintarSemestreEnCurso(punto, s) {
  const c = estado.curso;
  const delSia = s ? s.materias.filter((m) => !m.manual) : [];
  const cifras = s ? [['Aprobados', `${s.aprobados} cr`], ['Reprobados', `${s.reprobados} cr`], ['Sin nota', `${s.enCurso} cr`], ['Promedio estimado', s.promedio !== null ? formatear(s.promedio, 2) : 'sin notas']] : [];
  return `
    <header class="semestre__cabeza">
      <h3 class="semestre__titulo">${esc(punto.etiqueta)}</h3>
      <p class="semestre__tipo">En curso</p>
    </header>
    ${cifras.length ? `<dl class="semestre__cifras">${cifras.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
    ${delSia.length ? pintarMateriasSemestre(delSia) : ''}
    ${pintarCursando()}`;
}

function pintarCursando() {
  const c = estado.curso;
  if (!c.cargado) return '<p class="tb-vacio">Cargando tus materias en curso…</p>';
  const elegidas = c.elegidas || [];
  const llevas = CURSO.totalCreditos(elegidas);
  const restantes = Math.max(0, c.objetivo - llevas);
  const materias = CURSO.comoMaterias(elegidas, estado.catalogo, c.periodo);
  const opciones = CURSO.opciones(estado.catalogo, estado.historia, elegidas);
  const grupos = [['fundamentacion', 'Fundamentación'], ['disciplinar', 'Disciplinar']];
  const lleno = restantes === 0 || elegidas.length >= CURSO.MAX_MATERIAS;
  const opcion = (o) => `<option value="${esc(o.codigo)}"${o.creditos > restantes ? ' disabled' : ''}>${esc(o.nombre)} · ${o.creditos} cr</option>`;
  return `
    <section class="cursando" aria-labelledby="cursando-titulo">
      <div class="cursando__cabeza">
        <h4 class="semestre__subtitulo" id="cursando-titulo">Materias que estás viendo</h4>
        <p class="cursando__cuenta"><b>${llevas}</b> de ${c.objetivo} cr inscritos</p>
      </div>
      <span class="cursando__pista" aria-hidden="true" style="--ancho: ${c.objetivo ? Math.min(100, (llevas / c.objetivo) * 100) : 0}%"></span>
      ${materias.length ? `
      <ul class="cursando__lista">
        ${materias.map((m, i) => {
          const [clase, texto] = ESTADO_CURSO[m.estado];
          return `
          <li class="cursando__materia cursando__materia--${clase}">
            <span class="cursando__nombre">${esc(m.nombre)} <small>${m.codigo === 'LE' ? 'LE' : esc(m.codigo)} · ${m.creditos} cr</small></span>
            <label class="cursando__nota"><span class="visualmente-oculto">Nota definitiva de ${esc(m.nombre)}</span>
              <input type="text" inputmode="decimal" maxlength="3" placeholder="—" autocomplete="off" value="${m.nota !== null ? formatear(m.nota, 1) : ''}" data-curso-nota="${i}" aria-describedby="cursando-ayuda">
            </label>
            <span class="cursando__estado-materia">${texto}</span>
            <button type="button" class="cursando__quitar" data-curso-quitar="${i}" aria-label="Quitar ${esc(m.nombre)}">×</button>
          </li>`;
        }).join('')}
      </ul>` : ''}
      ${lleno ? (restantes === 0 && c.objetivo ? '<p class="cursando__listo">Ya registraste todos tus créditos inscritos.</p>' : '') : `
      <form class="cursando__agregar" data-curso-agregar>
        <label class="cursando__campo"><span>Asignatura de la malla</span>
          <select class="tb-select" name="materia" required>
            <option value="">Elige una asignatura…</option>
            <option value="LE">Libre elección (LE)</option>
            ${grupos.map(([id, nombre]) => `<optgroup label="${nombre}">${opciones.filter((o) => o.grupo === id).map(opcion).join('')}</optgroup>`).join('')}
          </select>
        </label>
        <div class="cursando__le" data-curso-le hidden>
          <label class="cursando__campo"><span>Créditos</span>
            <select class="tb-select" name="creditos">${Array.from({ length: Math.min(10, restantes) }, (_, k) => `<option${k + 1 === Math.min(3, restantes) ? ' selected' : ''}>${k + 1}</option>`).join('')}</select>
          </label>
          <label class="cursando__campo"><span>Nombre (opcional)</span><input class="cursando__texto" name="nombre" maxlength="40" autocomplete="off" placeholder="Ej. Cátedra de inglés"></label>
        </div>
        <button type="submit" class="tb-boton">Agregar</button>
      </form>
      <p class="cursando__faltan">Te faltan <b>${restantes}</b> cr por registrar.</p>`}
      <p class="cursando__ayuda" id="cursando-ayuda">Pon la nota definitiva cuando la tengas. Mueve tu PAPA, tu promedio y la proyección; los logros solo se desbloquean al actualizar tu historia del SIA.</p>
      <p class="cursando__estado" data-curso-estado aria-live="polite">${esc(c.estado)}</p>
    </section>`;
}

function pintarMetricas(avance, historia, semestres) {
  const tasa = METRICAS.tasaAprobacion(historia);
  const dist = METRICAS.distribucionNotas(historia);
  const d = METRICAS.destacados(semestres, historia);
  const comp = METRICAS.composicion(historia.resumen, TIPOLOGIAS);
  const conNotas = dist.some((x) => x.cuenta > 0);
  const datos = [
    ['Ritmo reciente', `${avance.ritmoCalculado} cr por semestre`],
    ['Mejor semestre', d.mejorSemestre ? `${d.mejorSemestre.etiqueta}, ${formatear(d.mejorSemestre.promedio, 2)}` : 'Sin datos'],
    ['Mejor nota', d.mejorNota ? `${formatear(d.mejorNota.nota, 1)} en ${d.mejorNota.nombre}` : 'Sin datos'],
    ['Materias con 5.0', d.cincos], ['Materias canceladas', d.canceladas],
  ];
  return `
    <div class="metricas">
      <section class="metricas__bloque metricas__bloque--ancho" aria-labelledby="m-rend">
        <h2 class="tb-titulo" id="m-rend">Rendimiento por semestre</h2>
        <div class="metricas__rend">
          <dl class="metricas__clave">
            <div><dt>PAPA</dt><dd>${historia.papa !== null ? formatear(historia.papa, 1) : 'Sin datos'}</dd></div>
            <div><dt>Créditos aprobados de los que cursaste</dt><dd>${tasa.pct !== null ? `${formatear(tasa.pct, 1)} %` : 'Sin datos'}</dd></div>
          </dl>
          ${GRAFICAS.lineaPromedios(semestres.filter((s) => s.estado === 'cerrado'), { papa: historia.papa }) || '<p class="tb-vacio">Aún no hay notas: aparecerán cuando cierres tu primer semestre.</p>'}
        </div>
      </section>
      <section class="metricas__bloque" aria-labelledby="m-notas">
        <h2 class="tb-titulo" id="m-notas">Cómo se reparten tus notas</h2>
        ${conNotas ? GRAFICAS.barras(dist.map((x) => ({ etiqueta: x.etiqueta, valor: x.cuenta, clase: x.id }))) : '<p class="tb-vacio">Sin notas todavía.</p>'}
        <p class="metricas__pie">Número de materias en cada rango de nota.</p>
      </section>
      <section class="metricas__bloque" aria-labelledby="m-datos">
        <h2 class="tb-titulo" id="m-datos">Destacados</h2>
        <dl class="metricas__datos">${datos.map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      </section>
      ${comp.length ? `
      <section class="metricas__bloque metricas__bloque--ancho" aria-labelledby="m-comp">
        <h2 class="tb-titulo" id="m-comp">Avance por componente</h2>
        ${GRAFICAS.apilada(comp)}
      </section>` : ''}
    </div>`;
}

/* ---------- Logros ---------- */
function pintarMedalla(v, opciones = {}) {
  return `<span class="medalla medalla--${v.categoria}${v.ok ? '' : ' medalla--bloqueada'}${opciones.grande ? ' medalla--grande' : ''}" aria-hidden="true">
    <span class="medalla__icono">${v.ok ? v.iconoSvg : ICONOS_LOGRO.candado}</span><span class="medalla__brillo"></span></span>`;
}

function pintarVitrina(vistas) {
  const lista = METRICAS.vitrina(vistas, estado.vitrina || []);
  const huecos = Array.from({ length: Math.max(0, 3 - lista.length) });
  return `
    <section class="vitrina" aria-labelledby="vitrina-titulo">
      <div class="vitrina__cabeza">
        <h2 class="tb-titulo" id="vitrina-titulo">Tu vitrina</h2>
        <button type="button" class="tb-boton tb-boton--suave" data-editar-vitrina aria-pressed="${Boolean(estado.editandoVitrina)}">${estado.editandoVitrina ? 'Listo' : 'Elegir logros'}</button>
      </div>
      <p class="vitrina__ayuda">${estado.editandoVitrina ? 'Toca hasta 3 logros desbloqueados para fijarlos aquí.' : 'Sale primero en tu tarjeta para compartir.'}</p>
      <ol class="vitrina__lista">
        ${lista.map((v) => `<li><button type="button" class="vitrina__item vitrina__item--${v.categoria}" data-abrir-logro="${esc(v.id)}" data-tilt>
          ${pintarMedalla(v, { grande: true })}
          <span class="vitrina__nombre">${esc(v.nombre)}</span>
          <span class="vitrina__rareza">${NOMBRE_RAREZA[v.categoria]}${v.pct === 0 ? ', nadie más lo tiene' : v.pct !== null ? `, ${formatear(v.pct, 1)} % lo tiene` : ''}</span>
        </button></li>`).join('')}
        ${huecos.map(() => '<li class="vitrina__hueco"><span>Desbloquea un logro para este lugar</span></li>').join('')}
      </ol>
    </section>`;
}

function pintarProximos(vistas) {
  const lista = METRICAS.proximos(vistas);
  if (!lista.length) return '';
  return `
    <section class="proximos" aria-labelledby="proximos-titulo">
      <h2 class="tb-titulo" id="proximos-titulo">Los tienes cerca</h2>
      <ul class="proximos__lista">
        ${lista.map((v) => `<li><button type="button" class="proximo proximo--${v.categoria}" data-abrir-logro="${esc(v.id)}">
          ${pintarMedalla({ ...v, ok: true })}
          <span class="proximo__cuerpo">
            <span class="proximo__nombre">${esc(v.nombre)} <small>+${esc(v.puntos)} pts</small></span>
            <span class="tb-progreso" aria-hidden="true"><span style="--ancho: ${v.progreso.pct}%"></span></span>
            <span class="proximo__texto">${esc(v.progreso.texto)}</span>
          </span>
        </button></li>`).join('')}
      </ul>
    </section>`;
}

function pintarColeccion(vistas) {
  return `
    <ul class="coleccion" aria-label="Colección por rareza">
      ${METRICAS.coleccion(vistas).map((c) => `
        <li class="coleccion__fila coleccion__fila--${c.categoria}${c.listos === c.total ? ' coleccion__fila--completa' : ''}">
          <span class="coleccion__nombre">${NOMBRE_RAREZA[c.categoria]}</span>
          <span class="coleccion__marcas" aria-hidden="true">${Array.from({ length: c.total }, (_, i) => `<i${i < c.listos ? ' class="is-lleno"' : ''}></i>`).join('')}</span>
          <span class="coleccion__cuenta">${c.listos} de ${c.total}</span>
        </li>`).join('')}
    </ul>`;
}

function pintarFiltrosLogros(vistas) {
  const enProgreso = vistas.filter((v) => !v.ok && v.progreso && v.progreso.pct > 0).length;
  const listos = vistas.filter((v) => v.ok).length;
  const filtros = [
    ['todos', `Todos ${vistas.length}`], ...(enProgreso ? [['progreso', `En progreso ${enProgreso}`]] : []), ['desbloqueados', `Completados ${listos}`],
    ...METRICAS.coleccion(vistas).map((c) => [c.categoria, `${NOMBRE_RAREZA[c.categoria]} ${c.listos}/${c.total}`]),
  ];
  return `<div class="logros__filtros" role="toolbar" aria-label="Filtrar logros">${filtros.map(([id, texto], i) => `<button type="button" class="logros__filtro${i === 0 ? ' is-activo' : ''}" data-filtro="${id}" aria-pressed="${i === 0}">${texto}</button>`).join('')}</div>`;
}

function pintarLogro(v) {
  const nuevo = estado.nuevosIds && estado.nuevosIds.has(v.id);
  const fijado = (estado.vitrina || []).includes(v.id);
  const pctTexto = v.pct !== null ? (v.pct === 0 ? 'Nadie lo tiene aún' : `${formatear(v.pct, 1)} % lo tiene`) : '';
  const estadoTexto = v.ok ? (v.semestre ? `Desbloqueado en ${v.semestre}` : 'Desbloqueado') : 'Bloqueado';
  return `<li class="logro logro--${v.categoria} ${v.ok ? 'logro--listo' : 'logro--bloqueado'}${fijado ? ' logro--fijado' : ''}" data-id="${esc(v.id)}" data-categoria="${v.categoria}" data-progreso="${!v.ok && v.progreso && v.progreso.pct > 0 ? 1 : 0}" role="button" tabindex="0" aria-label="${esc(v.nombre)}: ${v.ok ? 'desbloqueado' : 'bloqueado'}${fijado ? ', en tu vitrina' : ''}. Ver detalle">
    ${nuevo ? '<span class="logro__nuevo">Nuevo</span>' : ''}
    ${pintarMedalla(v)}
    <span class="logro__cuerpo">
      <span class="logro__rareza logro__rareza--${v.categoria}">${NOMBRE_RAREZA[v.categoria]}</span>
      <span class="logro__nombre">${esc(v.nombre)}</span>
      <span class="logro__desc">${esc(v.descripcion)}</span>
      ${!v.ok && v.progreso ? `<span class="logro__progreso"><span class="tb-progreso" aria-hidden="true"><span style="--ancho: ${v.progreso.pct}%"></span></span><span class="logro__progreso-texto">${esc(v.progreso.texto)}</span></span>` : ''}
      <span class="logro__pie"><span class="logro__estado">${estadoTexto}</span><span class="logro__pts">+${esc(v.puntos)} pts</span></span>
      ${pctTexto ? `<span class="logro__comunidad">${pctTexto}</span>` : ''}
    </span>
  </li>`;
}

function pintarLogros(vistas) {
  if (!vistas.length) {
    return '<section class="logros"><p class="tb-vacio">Muy pronto: los logros que desbloquearás con tu avance y que sumarán a tus puntos.</p></section>';
  }
  const listos = vistas.filter((v) => v.ok);
  const puntos = listos.reduce((s, v) => s + (Number(v.puntos) || 0), 0);
  return `
    <div class="logros${estado.editandoVitrina ? ' logros--editando' : ''}">
      <div class="logros__arriba">
        ${pintarVitrina(vistas)}
        <section class="logros__resumen" aria-labelledby="coleccion-titulo">
          <h2 class="tb-titulo" id="coleccion-titulo">Colección</h2>
          <p class="logros__total"><b>${listos.length}</b> de ${vistas.length} desbloqueados, <b>${formatear(puntos)}</b> puntos</p>
          ${pintarColeccion(vistas)}
        </section>
      </div>
      ${pintarProximos(vistas)}
      <section class="logros__todos" aria-label="Todos los logros">
        ${pintarFiltrosLogros(vistas)}
        <ul class="logros__rejilla">${vistas.slice().sort((a, b) => (b.ok - a.ok) || METRICAS.masRaro(a, b)).map(pintarLogro).join('')}</ul>
      </section>
    </div>`;
}

/* ---------- Bitácora ---------- */
function pintarBitacora(historia, semestres) {
  const materias = [...historia.materias].sort((a, b) => clavePeriodo(b.periodo) - clavePeriodo(a.periodo) || a.nombre.localeCompare(b.nombre, 'es'));
  if (!materias.length) return '<section class="bitacora"><p class="tb-vacio">Aún no tienes asignaturas finalizadas en el SIA. Muchos éxitos en tu primer semestre.</p></section>';
  return `
    <section class="bitacora" aria-labelledby="bitacora-titulo">
      <div class="bitacora__cabeza">
        <h2 class="tb-titulo" id="bitacora-titulo">${plural(materias.length, 'materia leída', 'materias leídas')}</h2>
        <div class="bitacora__filtros">
          <label><span>Semestre</span><select class="tb-select" data-filtro-bitacora="semestre"><option value="">Todos</option>${semestres.slice().reverse().map((s) => `<option value="${esc(s.etiqueta)}">${esc(s.etiqueta)}</option>`).join('')}</select></label>
          <label><span>Estado</span><select class="tb-select" data-filtro-bitacora="estado"><option value="">Todos</option><option>Aprobada</option><option>Reprobada</option><option>Cancelada</option><option>En curso</option></select></label>
        </div>
      </div>
      <div class="tb-tabla-wrap" data-lenis-prevent>
        <table class="tb-tabla tb-tabla--bitacora">
          <thead><tr><th scope="col">Materia</th><th scope="col" class="num">Cr</th><th scope="col">Tipo</th><th scope="col">Periodo</th><th scope="col" class="num">Nota</th><th scope="col">Estado</th></tr></thead>
          <tbody>${materias.map((m) => `
            <tr data-semestre="${esc(etiquetaPeriodo(m.periodo))}" data-estado="${textoEstado(m.estado)}" class="tb-tabla__fila--${m.estado === 'REPROBADA' ? 'mal' : 'ok'}">
              <td>${esc(m.nombre)} <small>${esc(m.codigo)}</small></td><td class="num">${m.creditos}</td><td>${esc(m.tipologia)}</td>
              <td>${esc(etiquetaPeriodo(m.periodo))}</td><td class="num">${m.nota !== null ? formatear(m.nota, 1) : '<span class="tb-sin">sin nota</span>'}</td><td>${textoEstado(m.estado)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <p class="tb-vacio" data-bitacora-vacia hidden>No hay materias con esos filtros.</p>
    </section>`;
}

/* ---------- Tablero completo ---------- */
function pintarTablero({ avance, historia, historiaSia, puntos, desbloqueados, curva, semestres, vistas }) {
  const panel = (id, html) => `<div class="pestana-panel" role="tabpanel" id="panel-${id}" data-pestana="${id}" aria-labelledby="pest-${id}" hidden>${html}</div>`;
  return `
    ${estado.verificacion && !estado.verificacion.ok ? `<p class="aviso-juego">Ojo: esta historia no pasó la verificación de Ingeniería de Sistemas. ${esc(estado.verificacion.motivos[0] || '')} Copia la página completa del SIA y pégala de nuevo en «Actualizar o recargar mi historia académica».</p>` : ''}
    ${pintarPerfil(avance, puntos, estado.logros.length, desbloqueados)}
    ${pintarCifras(avance, historia)}
    <div class="pestanas-juego" role="tablist" aria-label="Secciones de Mi avance">
      ${PESTANAS.map((t) => `<button type="button" class="pestana-juego" role="tab" id="pest-${t.id}" data-pestana="${t.id}" aria-controls="panel-${t.id}">${t.texto}${t.id === 'logros' && estado.logros.length ? ` <span class="pestana-juego__cuenta">${desbloqueados}/${estado.logros.length}</span>` : ''}</button>`).join('')}
      <span class="pestanas-juego__indicador" aria-hidden="true"></span>
    </div>
    ${panel('ruta', pintarRuta(avance, curva, semestres))}
    ${panel('metricas', pintarMetricas(avance, historia, semestres))}
    ${panel('logros', pintarLogros(vistas))}
    ${panel('bitacora', pintarBitacora(historiaSia || historia, METRICAS.semestres(historiaSia || historia)))}
    ${pintarPromocion()}`;
}
