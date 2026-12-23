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
   MÓDULO MI AVANCE — interfaz
   Lee la historia académica pegada (avance-lector.js), la guarda en el navegador
   y dibuja la "pantalla de jugador": nivel, XP, graduación estimada, misiones y logros.
   ============================================= */

const CLAVE_GUARDADO = 'sistemasunal.avance.v1';

const guardado = {
  leer() { try { return JSON.parse(localStorage.getItem(CLAVE_GUARDADO)) || null; } catch (e) { return null; } },
  escribir(datos) { try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(datos)); return true; } catch (e) { return false; } },
  borrar() { try { localStorage.removeItem(CLAVE_GUARDADO); } catch (e) { /* sin almacenamiento */ } },
};

const estado = { catalogo: null, verificacion: null, promo: null, aliado: null, correo: '', texto: '', nombre: '', ritmo: null, historia: null, logros: [], usuarioId: null, statsLogros: null, huellaLogros: null, pestana: 'ruta', vistas: null, avance: null, puntos: 0, racha: null, nuevosIds: null, celebrando: false, semestre: null, semestres: [], curva: null, fechas: null, vitrina: null, editandoVitrina: false, avanceSia: null, curso: { guardado: null, cargado: false, elegidas: null, periodo: null, objetivo: 0, estado: '' } };

const GRUPOS_COMPONENTE = {
  fundamentacion: { nombre: 'Fundamentación', color: 'var(--fundamentacion)' },
  disciplinar: { nombre: 'Formación disciplinar o profesional', color: 'var(--disciplinar)' },
  libre: { nombre: 'Libre elección', color: 'var(--libre)' },
};

const formatear = (n, d = 0) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Verificación de la historia (malla de Sistemas) ---------- */

// Catálogo de la malla para verificar la historia. Si no carga, la verificación falla (no se acepta nada sin poder comprobarlo).
let promesaCatalogo = null;
function cargarCatalogo() {
  if (!promesaCatalogo) {
    promesaCatalogo = Promise.all([
      cargarDatosOriginales('malla/asignaturas'), // sin cambios del panel: la verificación usa la malla oficial
      cargarDatos('malla/componentes'),
      cargarDatos('malla/verificacion').catch(() => ({})),
    ]).then(([asignaturas, componentes, extras]) => construirCatalogo(asignaturas, componentes, extras))
      .catch((e) => { console.warn('No se pudo cargar la malla para verificar:', e); promesaCatalogo = null; return null; });
  }
  return promesaCatalogo;
}

// Lo usa supabase-config.js al terminar el registro con SmartKey (ya se conoce el correo)
globalThis.VERIFICADOR_HISTORIA = async (texto, correo) => validarHistoriaSistemas(leerHistoria(texto), await cargarCatalogo(), { correo });


/* ---------- Iconos y Logros (definidos en data/logros.json) ---------- */

const normalizarTexto = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

const ICONOS_LOGRO = {
  gamepad: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="6"/></svg>`,
  'git-commit': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="1.05" y1="12" x2="7" y2="12"/><line x1="17.01" y1="12" x2="22.96" y2="12"/></svg>`,
  codigo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  cohete: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>`,
  bandera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  fenix: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 2v6h-6"/><path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>`,
  globo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  arbol: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="3"/><circle cx="6" cy="19" r="3"/><circle cx="18" cy="19" r="3"/><path d="M12 8v4"/><path d="M6 16v-1a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v1"/></svg>`,
  engranaje: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  rayo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  teorema: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 4H6l7 8-7 8h12"/></svg>`,
  terminal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  espada: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/></svg>`,
  'escudo-check': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  cpu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`,
  calavera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><path d="M8 20v2h8v-2"/><path d="M12.5 17l-.5-1-.5 1"/><path d="M16 20a3 3 0 0 0 3-3v-4a7 7 0 1 0-14 0v4a3 3 0 0 0 3 3z"/></svg>`,
  corona: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>`,
  dado: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="8" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8" cy="16" r="1.5"/><circle cx="16" cy="16" r="1.5"/></svg>`,
  fuego: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  armadura: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z"/><path d="M5 10v3a7 7 0 0 0 14 0v-3"/><path d="M9 14h6"/><path d="M12 14v4"/><path d="M7 21h10"/></svg>`,
  'trofeo-platino': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/><polygon points="12 4 13.5 7.5 17 8 14.5 10.5 15 14 12 12.2 9 14 9.5 10.5 7 8 10.5 7.5 12 4"/></svg>`,
  'corazon-intacto': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5v16"/></svg>`,
  reloj: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/><path d="M22 6l-3-3"/><path d="M6 19l-2 2"/></svg>`,
  trofeo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  gema: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 6 3-6M12 21 9 9M12 21l3-12"/></svg>`,
  nodos: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M11 7.3 6 16.7M13 7.3l5 9.4M7.5 19h9"/></svg>`,
  brujula: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/></svg>`,
  capas: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/></svg>`,
  sendero: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22V8M5 8h11l3 3-3 3H5z"/><path d="M9 22h6M12 8V3"/></svg>`,
  candado: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
};

function renderIconoLogro(logro, ok) {
  const clave = logro.icono || logro.id;
  if (clave && ICONOS_LOGRO[clave]) return ICONOS_LOGRO[clave];
  if (typeof clave === 'string' && clave.trim().startsWith('<svg')) return clave;
  if (typeof clave === 'string' && clave.length <= 4) {
    return `<span class="logro__emoji" aria-hidden="true">${esc(clave)}</span>`;
  }
  if (clave && clave.includes('commit')) return ICONOS_LOGRO['git-commit'];
  if (clave && clave.includes('gamepad')) return ICONOS_LOGRO.gamepad;
  if (clave && clave.includes('codigo')) return ICONOS_LOGRO.codigo;
  if (clave && (clave.includes('beta') || clave.includes('cohete'))) return ICONOS_LOGRO.cohete;
  if (clave && (clave.includes('teorema') || clave.includes('math'))) return ICONOS_LOGRO.teorema;
  if (clave && (clave.includes('rayo') || clave.includes('overclock'))) return ICONOS_LOGRO.rayo;
  if (clave && (clave.includes('corona') || clave.includes('honor') || clave.includes('elegido'))) return ICONOS_LOGRO.corona;
  if (clave && (clave.includes('cpu') || clave.includes('nucleo'))) return ICONOS_LOGRO.cpu;
  if (clave && (clave.includes('escudo') || clave.includes('candidate'))) return ICONOS_LOGRO['escudo-check'];
  if (clave && (clave.includes('bandera') || clave.includes('checkpoint'))) return ICONOS_LOGRO.bandera;
  if (clave && (clave.includes('espada') || clave.includes('guerra'))) return ICONOS_LOGRO.espada;
  if (clave && (clave.includes('arbol') || clave.includes('habilidad'))) return ICONOS_LOGRO.arbol;
  if (clave && (clave.includes('engranaje') || clave.includes('build'))) return ICONOS_LOGRO.engranaje;
  if (clave && (clave.includes('jefe') || clave.includes('calavera'))) return ICONOS_LOGRO.calavera;
  if (clave && (clave.includes('fuego') || clave.includes('combo'))) return ICONOS_LOGRO.fuego;
  if (clave && (clave.includes('reloj') || clave.includes('speedrun'))) return ICONOS_LOGRO.reloj;
  if (clave && (clave.includes('corazon') || clave.includes('no-hit'))) return ICONOS_LOGRO['corazon-intacto'];
  if (clave && (clave.includes('armadura') || clave.includes('ironman'))) return ICONOS_LOGRO.armadura;
  if (clave && (clave.includes('dado') || clave.includes('millon'))) return ICONOS_LOGRO.dado;
  if (clave && (clave.includes('fenix') || clave.includes('error'))) return ICONOS_LOGRO.fenix;
  if (clave && (clave.includes('globo') || clave.includes('polyglot') || clave.includes('ingles'))) return ICONOS_LOGRO.globo;
  if (clave && (clave.includes('terminal') || clave.includes('senior') || clave.includes('dev'))) return ICONOS_LOGRO.terminal;
  if (clave && (clave.includes('platino') || clave.includes('completionist'))) return ICONOS_LOGRO['trofeo-platino'];

  return ICONOS_LOGRO.trofeo;
}

// Logros que pide un logro "mítico" (sin anidar míticos entre sí para evitar ciclos)
function requisitosDeLogro(logro, avance, historia) {
  const ids = Array.isArray(logro.regla && logro.regla.ids) ? logro.regla.ids : [];
  return ids.map((id) => {
    const req = (estado.logros || []).find((x) => x.id === id);
    if (!req || (req.regla && req.regla.tipo === 'logros_requeridos')) return { id, nombre: id, ok: false };
    return { id, nombre: req.nombre, ok: logroDesbloqueado(req, avance, historia) };
  });
}

function logroDesbloqueado(logro, avance, historia) {
  const regla = logro.regla || {};
  const minimo = Number(regla.minimo);
  switch (regla.tipo) {
    case 'logros_requeridos': {
      const reqs = requisitosDeLogro(logro, avance, historia);
      return reqs.length > 0 && reqs.every((r) => r.ok);
    }
    case 'primiparo':
      return true;

    case 'creditos_aprobados':
      return avance.aprobados >= minimo;

    case 'avance':
      return avance.porcentaje >= minimo;

    case 'componente_completo': {
      const fila = historia.resumen[regla.clave];
      return Boolean(fila) && fila.exigidos > 0 && (fila.pendientes === 0 || fila.aprobados >= fila.exigidos);
    }

    case 'nota_en_grupo': {
      const claves = TIPOLOGIAS.filter((t) => t.grupo === regla.grupo).map((t) => t.clave);
      return historia.materias.some((m) => m.estado === 'APROBADA' && claves.includes(m.tipologia) && m.nota !== null && m.nota > minimo);
    }

    case 'papa':
      return historia.papa !== null && historia.papa >= minimo;

    case 'materias_aprobadas':
      return avance.materiasAprobadas >= minimo;

    case 'speedrun':
      // Graduado en menos de 10 semestres
      return Boolean((avance.completo || avance.porcentaje >= 100) && avance.semestresCursados > 0 && avance.semestresCursados < 10);

    case 'materias_con_nota': {
      const notaMeta = Number(regla.nota || 5.0);
      const cuenta = historia.materias.filter((m) => m.estado === 'APROBADA' && m.nota !== null && m.nota >= notaMeta).length;
      return cuenta >= minimo;
    }

    case 'sin_perder_materias': {
      // Carrera terminada y 0 materias reprobadas
      const terminada = avance.completo || avance.porcentaje >= 100;
      const huboReprobada = historia.materias.some((m) => m.estado === 'REPROBADA' || (m.nota !== null && m.nota < 3.0 && m.estado !== 'CANCELADA'));
      return terminada && !huboReprobada;
    }

    case 'sin_cancelar': {
      // Carrera terminada y 0 asignaturas canceladas
      const terminada = avance.completo || avance.porcentaje >= 100;
      const canceloAsignatura = historia.materias.some((m) => m.estado === 'CANCELADA' || normalizarTexto(m.estado).includes('CANCELAD'));
      return terminada && !canceloAsignatura;
    }

    case 'ingles_completo': {
      const materiasIngles = historia.materias.filter((m) => {
        const nom = normalizarTexto(m.nombre);
        return m.estado === 'APROBADA' && (nom.includes('INGLES') || nom.includes('ENGLISH'));
      });
      const tieneNivel4 = materiasIngles.some((m) => {
        const nom = normalizarTexto(m.nombre);
        return /\b(4|IV)\b/.test(nom) || nom.includes('SUFICIENCIA') || nom.includes('ACREDITACION') || nom.includes('CLASIFICACION');
      });
      // Acreditación de idioma: "Suficiencia en Lengua Extranjera", certificaciones, etc.
      const acreditaIdioma = historia.materias.some((m) => {
        if (m.estado !== 'APROBADA') return false;
        const nom = normalizarTexto(m.nombre);
        return nom.includes('LENGUA EXTRANJERA') || nom.includes('IDIOMA EXTRANJERO') || nom.includes('SEGUNDA LENGUA')
          || (nom.includes('SUFICIENCIA') && (nom.includes('LENGUA') || nom.includes('IDIOMA')));
      });
      return acreditaIdioma || tieneNivel4 || materiasIngles.length >= 4;
    }

    case 'materia_especifica': {
      // Valida si la aprobó, la cursó o la tiene matriculada/inscrita en este momento
      const patron = regla.patron ? normalizarTexto(regla.patron) : 'DATOS ESTAD';
      const enMaterias = historia.materias.some((m) => {
        const nom = normalizarTexto(m.nombre);
        return nom.includes(patron) || (nom.includes('MANEJO DE DATOS') && nom.includes('ESTAD'));
      });
      if (enMaterias) return true;

      // Por si aparece como materia matriculada en el periodo vigente en el texto pegado del SIA
      const textoRaw = normalizarTexto(estado.texto || '');
      return (textoRaw.includes('MANEJO DE DATOS') && textoRaw.includes('ESTAD')) ||
             textoRaw.includes('DATOS ESTADISTICOS') ||
             textoRaw.includes('3006913');
    }

    case 'reprobada_luego_aprobada': {
      const porMateria = new Map();
      historia.materias.forEach((m) => {
        const clave = m.codigo || normalizarTexto(m.nombre);
        const arr = porMateria.get(clave) || [];
        arr.push(m);
        porMateria.set(clave, arr);
      });
      for (const [, intentos] of porMateria) {
        const huboReprobada = intentos.some((m) => m.estado === 'REPROBADA' || (m.nota !== null && m.nota < 3.0 && m.estado !== 'CANCELADA'));
        const huboAprobada = intentos.some((m) => m.estado === 'APROBADA');
        if (huboReprobada && huboAprobada) return true;
      }
      return false;
    }

    case 'todas_nota_tipologia': {
      // Componente completo y TODAS las aprobadas de esa tipología con nota mayor o igual al mínimo (4.5 o más)
      const fila = historia.resumen[regla.clave];
      const completo = Boolean(fila) && fila.exigidos > 0 && (fila.pendientes === 0 || fila.aprobados >= fila.exigidos);
      const aprobadas = historia.materias.filter((m) => m.estado === 'APROBADA' && m.tipologia === regla.clave);
      return completo && aprobadas.length > 0 && aprobadas.every((m) => m.nota !== null && m.nota >= minimo);
    }

    case 'materia_con_nota': {
      const patron = normalizarTexto(regla.patron);
      return historia.materias.some((m) => m.estado === 'APROBADA' && m.nota !== null && m.nota >= minimo && normalizarTexto(m.nombre).includes(patron));
    }

    case 'materia_aprobada': {
      const patron = normalizarTexto(regla.patron);
      return historia.materias.some((m) => m.estado === 'APROBADA' && normalizarTexto(m.nombre).includes(patron));
    }

    case 'semestre_sin_perder': {
      // Semestre ordinario ya cerrado con >= N créditos cursados (sin contar canceladas) y ninguna asignatura reprobada
      const porPeriodo = new Map();
      historia.materias.forEach((m) => {
        if (!m.periodo || normalizarTexto(m.modalidad) !== 'ORDINARIA' || m.estado === 'CANCELADA') return;
        const k = clavePeriodo(m.periodo);
        const f = porPeriodo.get(k) || { creditos: 0, perdio: false, abierto: false };
        f.creditos += m.creditos;
        if (m.estado === 'REPROBADA') f.perdio = true;
        if (m.estado !== 'APROBADA' && m.estado !== 'REPROBADA') f.abierto = true;
        porPeriodo.set(k, f);
      });
      const meta = Number(regla.creditos || 20);
      return [...porPeriodo.values()].some((f) => !f.abierto && !f.perdio && f.creditos >= meta);
    }

    case 'avance_y_papa': {
      const minAvance = Number(regla.minimoAvance || 80);
      const minPapa = Number(regla.minimoPapa || 4.3);
      return avance.porcentaje >= minAvance && historia.papa !== null && historia.papa > minPapa;
    }

    default:
      return false;
  }
}



/* ---------- Vistas de logro, contexto para compartir y celebración ---------- */

const ORDEN_RAREZA = { mitico: 5, platino: 4, oro: 3, plata: 2, bronce: 1 };

function progresoDeLogro(l, avance, historia) {
  if (l.regla && l.regla.tipo === 'logros_requeridos') {
    const reqs = requisitosDeLogro(l, avance, historia);
    const hechos = reqs.filter((r) => r.ok).length;
    return { pct: reqs.length ? (hechos / reqs.length) * 100 : 0, texto: `${hechos} de ${reqs.length} logros requeridos` };
  }
  return EXTRAS.progresoLogro(l, avance, historia);
}

function vistaLogro(l, avance, historia) {
  const ok = logroDesbloqueado(l, avance, historia);
  // Solo hay escasez con datos reales de la comunidad (los valores de referencia no se presentan como reales)
  const pct = estado.statsLogros ? (estado.statsLogros[l.id] !== undefined ? estado.statsLogros[l.id] : 0) : null;
  return {
    id: l.id, nombre: l.nombre, descripcion: l.descripcion, puntos: l.puntos, categoria: l.categoria || 'bronce',
    iconoSvg: renderIconoLogro(l, ok), ok, pct, escasez: EXTRAS.escasez(pct),
    progreso: ok ? null : progresoDeLogro(l, avance, historia),
    requisitos: l.regla && l.regla.tipo === 'logros_requeridos' ? requisitosDeLogro(l, avance, historia) : null,
  };
}

function contextoJugador() {
  const vistas = [...(estado.vistas || new Map()).values()];
  const ok = vistas.filter((v) => v.ok);
  const raros = ok.slice().sort((a, b) => (a.pct !== null && b.pct !== null && a.pct !== b.pct)
    ? a.pct - b.pct
    : (ORDEN_RAREZA[b.categoria] - ORDEN_RAREZA[a.categoria]) || (b.puntos - a.puntos));
  const av = estado.avanceSia || estado.avance || { nivel: 1, porcentaje: 0 }; // la tarjeta para compartir muestra solo lo del SIA
  // La tarjeta muestra primero la vitrina (fijada o automática) y luego el resto por rareza
  const vitrina = METRICAS.vitrina(vistas, estado.vitrina || []);
  const vitrinaFijada = vitrina.some((v) => (estado.vitrina || []).includes(v.id));
  return {
    nombre: (estado.nombre || '').trim(), nivel: av.nivel, rango: EXTRAS.rangoNivel(av.nivel), puntos: estado.puntos || 0,
    totalDesbloqueados: ok.length, totalLogros: vistas.length, porcentaje: av.porcentaje,
    raros: [...vitrina, ...raros.filter((v) => !vitrina.includes(v))], vitrinaFijada, curva: estado.curva || null,
  };
}

// Celebra los logros que la persona aún no había visto (o da la bienvenida la primera vez)
function revisarCelebracion() {
  if (estado.celebrando || !estado.vistas || !estado.vistas.size) return;
  const ok = [...estado.vistas.values()].filter((v) => v.ok);
  if (!ok.length) return;
  const ordenar = (a, b) => (ORDEN_RAREZA[b.categoria] - ORDEN_RAREZA[a.categoria]) || (b.puntos - a.puntos);
  const clave = estado.usuarioId || 'local';
  const vistos = EXTRAS.leerVistos(clave);
  const nuevos = vistos ? ok.filter((v) => !vistos.includes(v.id)) : ok;
  estado.nuevosIds = new Set(vistos ? nuevos.map((v) => v.id) : []);
  if (!nuevos.length) return;
  estado.celebrando = true;
  setTimeout(() => {
    // Se vuelve a calcular por si llegaron los porcentajes de la comunidad mientras tanto
    const lista = [...(estado.vistas || new Map()).values()].filter((v) => v.ok && nuevos.some((n) => n.id === v.id)).sort(ordenar);
    const cerrar = () => {
      EXTRAS.guardarVistos(clave, [...estado.vistas.values()].filter((v) => v.ok).map((v) => v.id));
      estado.celebrando = false;
      if (estado.pestana !== 'logros') { /* los marcadores NUEVO siguen hasta la próxima visita */ }
    };
    if (!lista.length) { estado.celebrando = false; return; }
    EXTRAS.celebrar(lista, contextoJugador(), vistos ? 'nuevo' : 'bienvenida', cerrar);
  }, 1300);
}

/* ---------- Pintura ----------
   El HTML de cada parte está en avance-vistas.js; aquí se calcula, se pinta y se conectan los eventos. */

const claveVitrina = () => `sistemasunal.avance.vitrina.v1:${estado.usuarioId || 'local'}`;
function leerVitrina() {
  try { const v = JSON.parse(localStorage.getItem(claveVitrina())); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 3) : []; } catch { return []; }
}
function guardarVitrina(ids) {
  try { localStorage.setItem(claveVitrina(), JSON.stringify(ids)); } catch { /* sin almacenamiento */ }
}

// Reglas que se pueden fechar repitiendo la historia semestre a semestre. Las que dependen del
// resumen oficial del SIA o del texto completo pegado no se pueden reconstruir hacia atrás.
const REGLAS_SIN_FECHA = new Set(['componente_completo', 'todas_nota_tipologia', 'materia_especifica', 'papa', 'avance_y_papa']);
function fechasDeLogros(historia, semestres, desbloqueados) {
  const huella = `${estado.texto.length}:${estado.texto.slice(-80)}:${desbloqueados.map((l) => l.id).join('|')}`;
  if (estado.fechas && estado.fechas.huella === huella) return estado.fechas.mapa;
  const fechables = desbloqueados.filter((l) => !REGLAS_SIN_FECHA.has(l.regla && l.regla.tipo));
  const mapa = METRICAS.fecharLogros(semestres, historia, (parcial) => {
    const av = calcularAvance(parcial, estado.ritmo);
    return new Set(fechables.filter((l) => logroDesbloqueado(l, av, parcial)).map((l) => l.id));
  });
  estado.fechas = { huella, mapa };
  return mapa;
}

/* ---------- Código especial de promoción (Math con Jean) ----------
   El código lo crea el servidor (supabase/promocion.sql) solo si la historia guardada pasa la verificación.
   La tarjeta se comprueba en verificar.html, así que una imagen retocada no pasa. */

function enlaceWhatsAppPromo(codigo) {
  const d = estado.aliado && estado.aliado.descuento;
  if (!d || !d.whatsapp) return null;
  const mensaje = `Hola, Math con Jean\n\nMe interesaría comprar alguno de tus cursos.\nMe puedes compartir más info, adicional tengo un descuento de la página de mi carrera y puedes verificarlo en: ${EXTRAS.urlVerificar(codigo)}\n\nPor cierto, el descuento es del 20%`;
  return `${d.whatsapp}?text=${encodeURIComponent(mensaje)}`;
}

function pintarPromocionContenido() {
  const v = estado.verificacion;
  const p = estado.promo;
  const panel = (html) => `<div class="panel promo"><p class="panel__titulo">Código especial de promoción · Math con Jean</p>${html}</div>`;
  if (v && !v.ok) {
    return panel(`
      <p class="promo__texto">Para darte el código tenemos que verificar que tu historia académica es de Ingeniería de Sistemas e Informática, y la que tienes guardada no pasó esa revisión:</p>
      <ul class="promo__motivos">${v.motivos.slice(0, 3).map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
      <p class="promo__texto">Entra al SIA, abre <b>Historia Académica</b>, copia la página completa (<kbd>Ctrl</kbd> + <kbd>A</kbd>, <kbd>Ctrl</kbd> + <kbd>C</kbd>) y pégala en «Actualizar o recargar mi historia académica».</p>`);
  }
  if (!p || p.estado === 'cargando') return panel('<p class="promo__texto promo__cargando" role="status">Preparando tu código…</p>');
  if (p.estado === 'error') {
    return panel(`<p class="promo__texto">${esc(p.mensaje)}</p><button type="button" class="btn-juego btn-juego--mini" data-reintentar-promo>Reintentar</button>`);
  }
  const d = p.datos;
  const whatsapp = enlaceWhatsAppPromo(d.codigo);
  // Tarjeta de membresía: se nota más que un recuadro de texto y se reconoce como Math con Jean
  return `
    <div class="mcj">
      <div class="mcj-tarjeta">
        <div class="mcj-tarjeta__arriba">
          <img class="mcj-tarjeta__logo" src="img/math-con-jean.png" alt="Math con Jean" width="62" height="62">
          <p class="mcj-tarjeta__sello"><b>MIEMBRO</b><br>SISTEMAS · UNAL</p>
        </div>
        <p class="mcj-tarjeta__medio"><span class="mcj-tarjeta__pct">20%</span><span class="mcj-tarjeta__pct-txt">DE<br>DESCUENTO</span></p>
        <div class="mcj-tarjeta__abajo">
          <div>
            <button type="button" class="mcj-tarjeta__codigo" data-copiar-codigo aria-label="Copiar el código ${esc(d.codigo)}" title="Tocar para copiar">${esc(d.codigo)}</button>
            <p class="mcj-tarjeta__nombre">${esc(d.nombre)}</p>
          </div>
          <p class="mcj-tarjeta__ok">✓ VERIFICABLE</p>
        </div>
      </div>
      <div class="mcj__lado">
        <p class="mcj__kicker"><i aria-hidden="true"></i>BENEFICIO DESBLOQUEADO</p>
        <h2 class="mcj__titulo">Tienes <b>20&nbsp;%</b> de descuento en Math con Jean</h2>
        <p class="mcj__texto">Envíales tu tarjeta por WhatsApp. Ellos la validan en el portal y te aplican el descuento.</p>
        <div class="mcj__acciones">
          ${whatsapp ? `<a class="mcj__btn mcj__btn--wpp" href="${esc(whatsapp)}" target="_blank" rel="noopener noreferrer">Enviar a Math con Jean</a>` : ''}
          <button type="button" class="mcj__btn" data-compartir-promo>Compartir tarjeta</button>
        </div>
        <p class="mcj__nota">Personal e intransferible: no la publiques. Toca el código para copiarlo.</p>
      </div>
    </div>`;
}

function pintarPromocion() {
  return `<section class="promo-zona" id="codigo-promocion" aria-label="Código especial de promoción de Math con Jean"><div id="zona-promocion">${pintarPromocionContenido()}</div></section>`;
}

function repintarPromocion() {
  const zona = $('#zona-promocion');
  if (zona) zona.innerHTML = pintarPromocionContenido();
}

// Pide el código al servidor (que vuelve a verificar la historia guardada). Se llama al entrar y al actualizar la historia.
function cargarPromocion() {
  const v = estado.verificacion;
  if (!estado.usuarioId || !v || !v.ok) { estado.promo = null; repintarPromocion(); return Promise.resolve(); }
  if (estado.promo && (estado.promo.estado === 'cargando' || estado.promo.estado === 'listo')) return Promise.resolve();
  const usuario = estado.usuarioId;
  estado.promo = { estado: 'cargando' };
  repintarPromocion();
  return ServicioAuth.obtenerCodigoPromocion().then((r) => {
    if (estado.usuarioId !== usuario) return;           // cerró sesión mientras tanto
    estado.promo = r.ok ? { estado: 'listo', datos: r.datos } : { estado: 'error', mensaje: r.mensaje };
    repintarPromocion();
  });
}

const avisarMovimiento = (tipo, detalle) => document.dispatchEvent(new CustomEvent(`avance:${tipo}`, { detail: detalle }));
const PESTANA_DE_HASH = { misiones: 'metricas' };   // enlaces viejos a la pestaña que ya no existe

function activarPestana(juego, id, animar = true) {
  const botones = $$('.pestana-juego', juego);
  const paneles = $$('.pestana-panel', juego);
  id = PESTANA_DE_HASH[id] || id;
  if (!botones.some((b) => b.dataset.pestana === id)) id = 'ruta';
  estado.pestana = id;
  botones.forEach((b) => {
    const activa = b.dataset.pestana === id;
    b.classList.toggle('is-activa', activa);
    b.setAttribute('aria-selected', activa ? 'true' : 'false');
    b.tabIndex = activa ? 0 : -1;
    if (activa) {
      const barra = $('.pestanas-juego__indicador', juego);
      if (barra) { barra.style.setProperty('--x', `${b.offsetLeft}px`); barra.style.setProperty('--w', `${b.offsetWidth}px`); }
    }
  });
  paneles.forEach((p) => {
    const activo = p.dataset.pestana === id;
    p.hidden = !activo;
    if (activo && animar) avisarMovimiento('pestana', { panel: p });
  });
  // La pestaña queda en la URL (se puede compartir o recargar); el enlace al código de promoción se respeta
  if (animar && location.hash !== '#codigo-promocion' && location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
}

function animarCifras(contenedor) {
  const reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  contenedor.querySelectorAll('[data-cuenta]').forEach((el) => {
    const meta = parseFloat(el.dataset.cuenta);
    const dec = parseInt(el.dataset.decimales || '0', 10);
    if (reducido || Number.isNaN(meta) || meta === 0) return;
    const t0 = performance.now();
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / 900);
      el.textContent = formatear(meta * (1 - (1 - k) ** 3), dec);
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  });
}


function sincronizarLogros(desbloqueados) {
  // Solo se envía cuando cambia el conjunto de desbloqueados; al terminar se refrescan los porcentajes una vez.
  if (typeof ServicioAuth === 'undefined' || !ServicioAuth.sincronizarLogrosDesbloqueados || !estado.usuarioId) return;
  const ids = desbloqueados.map((l) => l.id).filter(Boolean);
  const huella = ids.slice().sort().join('|');
  if (huella === estado.huellaLogros) return;
  estado.huellaLogros = huella;
  ServicioAuth.sincronizarLogrosDesbloqueados(estado.usuarioId, ids).then((ok) => {
    if (!ok) { estado.huellaLogros = null; return; } // se reintentará en el próximo cálculo
    return ServicioAuth.obtenerEstadisticasLogros().then((stats) => {
      if (stats) { estado.statsLogros = stats; dibujar(); }
    });
  }).catch(() => { estado.huellaLogros = null; });
}

/* ---------- Semestre en curso (materias elegidas a mano, ver avance-curso.js) ---------- */

// Con la historia del SIA decide qué periodo está en curso y cuántos créditos tiene inscritos.
// Lo guardado de otro periodo ya no sirve (el SIA cerró ese semestre): se borra una vez.
function prepararCurso(avanceSia, historia) {
  const c = estado.curso;
  const enCurso = (avanceSia.proyeccion || []).find((p) => p.tipo === 'curso');
  c.periodo = enCurso ? enCurso.periodo : null;
  const clave = enCurso ? clavePeriodo(enCurso.periodo) : null;
  // Si el SIA ya lista materias de ese periodo, esas cuentan para el total inscrito
  const listadas = enCurso ? historia.materias.filter((m) => m.periodo && clavePeriodo(m.periodo) === clave && m.tipologia !== 'NIVELACIÓN' && !['APROBADA', 'REPROBADA', 'CANCELADA'].includes(m.estado)) : [];
  c.objetivo = enCurso ? Math.max(0, avanceSia.inscritos - listadas.reduce((s, m) => s + m.creditos, 0)) : 0;
  if (!c.cargado) return [];
  if (c.elegidas === null) {
    c.elegidas = CURSO.limpiar(c.guardado, clave);
    if (c.guardado && !c.elegidas.length) borrarCursoGuardado();
  }
  if (!enCurso) { if (c.elegidas.length) { c.elegidas = []; borrarCursoGuardado(); } return []; }
  return c.elegidas;
}

function borrarCursoGuardado() {
  estado.curso.guardado = null;
  if (typeof ServicioAuth !== 'undefined' && ServicioAuth.guardarSemestreCurso) ServicioAuth.guardarSemestreCurso(null, []).catch(() => {});
}

function cargarCurso() {
  const c = estado.curso;
  c.cargado = false; c.elegidas = null; c.guardado = null; c.estado = '';
  if (typeof ServicioAuth === 'undefined' || !ServicioAuth.obtenerSemestreCurso) { c.cargado = true; return; }
  ServicioAuth.obtenerSemestreCurso()
    .then((g) => { c.guardado = g; c.cargado = true; })
    .catch(() => { c.cargado = true; c.estado = 'No se pudieron cargar tus materias en curso.'; })
    .then(() => { if (estado.historia) dibujar(); });
}

let relojCurso = null;
function cambiarCurso(elegidas, enfocar) {
  const c = estado.curso;
  c.elegidas = elegidas;
  c.estado = 'Guardando…';
  estado.semestre = c.periodo ? clavePeriodo(c.periodo) : estado.semestre;
  dibujar();
  if (enfocar) $(enfocar)?.focus();
  clearTimeout(relojCurso);
  relojCurso = setTimeout(() => {
    const periodo = c.periodo ? clavePeriodo(c.periodo) : null;
    if (typeof ServicioAuth === 'undefined' || !ServicioAuth.guardarSemestreCurso) return;
    ServicioAuth.guardarSemestreCurso(periodo, c.elegidas)
      .then(() => { c.estado = 'Guardado en tu cuenta.'; })
      .catch(() => { c.estado = 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.'; })
      .then(() => { const caja = $('[data-curso-estado]'); if (caja) caja.textContent = c.estado; });
  }, 600);
}

function dibujar() {
  const historia = estado.historia;                       // la del SIA: la única que decide los logros
  const avanceSia = calcularAvance(historia, estado.ritmo);
  const elegidas = prepararCurso(avanceSia, historia);
  const vista = CURSO.aplicar(historia, elegidas, estado.catalogo, estado.curso.periodo);
  const avance = vista === historia ? avanceSia : calcularAvance(vista, estado.ritmo);
  const desbloqueados = estado.logros.filter((l) => logroDesbloqueado(l, avanceSia, historia));
  const puntos = desbloqueados.reduce((s, l) => s + (Number(l.puntos) || 0), 0);
  const semestres = METRICAS.semestres(vista);
  const curva = METRICAS.curva(semestres, avance);
  const fechas = fechasDeLogros(historia, METRICAS.semestres(historia), desbloqueados);
  if (!estado.vitrina) estado.vitrina = leerVitrina();

  // Datos compartidos con el detalle, la celebración y las tarjetas para compartir
  estado.avance = avance;
  estado.avanceSia = avanceSia;
  estado.puntos = puntos;
  estado.curva = curva;
  estado.semestres = semestres;
  estado.vistas = new Map(estado.logros.map((l) => {
    const v = vistaLogro(l, avanceSia, historia);
    return [l.id, { ...v, semestre: v.ok ? fechas.get(l.id) || null : null }];
  }));
  if (!estado.racha) estado.racha = EXTRAS.registrarVisita();
  sincronizarLogros(desbloqueados);

  const juego = $('#avance-juego');
  const sinAnimar = Boolean(juego.dataset.visto);   // al recalcular (p. ej. mover el ritmo) no se repiten las animaciones de entrada
  if (!sinAnimar) {
    const desdeHash = decodeURIComponent(location.hash.slice(1));
    if (PESTANAS.some((t) => t.id === desdeHash) || PESTANA_DE_HASH[desdeHash]) estado.pestana = desdeHash;
  }
  juego.classList.add('tablero');
  juego.classList.toggle('sin-animar', sinAnimar);
  juego.hidden = false;
  juego.innerHTML = pintarTablero({ avance, historia: vista, historiaSia: historia, puntos, desbloqueados: desbloqueados.length, curva, semestres, vistas: [...estado.vistas.values()] });
  marcarSemestres(avance.semestresCursados, semestres.some((s) => s.estado === 'curso'));
  if (!sinAnimar) animarCifras(juego);
  juego.dataset.visto = '1';
  conectarTablero(juego);
  activarPestana(juego, estado.pestana, false);
  avisarMovimiento('dibujado', { raiz: juego, animar: !sinAnimar });

  // Enlace desde Convenios (avance.html#codigo-promocion): baja hasta la tarjeta del código
  if (location.hash === '#codigo-promocion' && !estado.hashPromoAtendido) {
    estado.hashPromoAtendido = true;
    setTimeout(() => { const t = $('#codigo-promocion'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300);
  }

  revisarCelebracion();
}

// Encabezado: enciende los semestres cursados y deja latiendo el que está en curso
function marcarSemestres(cursados, enCurso) {
  const camino = $('#semestres');
  if (!camino) return;
  camino.dataset.real = '';
  $$('li', camino).forEach((li, i) => {
    if (i < cursados) li.dataset.estado = 'hecho';
    else if (i === cursados && enCurso) li.dataset.estado = 'curso';
    else delete li.dataset.estado;
  });
  const llevas = cursados ? `Llevas ${cursados} ${cursados === 1 ? 'semestre cursado' : 'semestres cursados'}` : '';
  $('.cab__texto').textContent = enCurso ? (llevas ? `${llevas} y uno en curso.` : 'Este es tu primer semestre.') : `${llevas || 'Tu camino de 10 semestres hasta el grado'}.`;
}

/* ---------- Eventos del tablero ---------- */

function elegirSemestre(juego, clave) {
  estado.semestre = clave;
  $$('.curva__punto', juego).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.semestre) === clave)));
  const detalle = $('#ruta-detalle', juego);
  if (!detalle) return;
  detalle.innerHTML = pintarDetalleSemestre(clave, estado.curva, estado.semestres, estado.avance);
  avisarMovimiento('semestre', { detalle });
}

function filtrarLogros(juego, btn) {
  $$('.logros__filtro', juego).forEach((b) => { b.classList.toggle('is-activo', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
  const filtro = btn.dataset.filtro;
  $$('.logro', juego).forEach((item) => {
    let visible = true;
    if (filtro === 'desbloqueados') visible = item.classList.contains('logro--listo');
    else if (filtro === 'bloqueados') visible = item.classList.contains('logro--bloqueado');
    else if (filtro === 'progreso') visible = item.dataset.progreso === '1';
    else if (METRICAS.RAREZAS.includes(filtro)) visible = item.dataset.categoria === filtro;
    item.hidden = !visible;
  });
  avisarMovimiento('filtro', { lista: $('.logros__rejilla', juego) });
}

function filtrarBitacora(juego) {
  const valor = (k) => ($(`[data-filtro-bitacora="${k}"]`, juego) || {}).value || '';
  const semestre = valor('semestre');
  const estadoMateria = valor('estado');
  let visibles = 0;
  $$('.tb-tabla--bitacora tbody tr', juego).forEach((tr) => {
    const ok = (!semestre || tr.dataset.semestre === semestre) && (!estadoMateria || tr.dataset.estado === estadoMateria);
    tr.hidden = !ok;
    if (ok) visibles += 1;
  });
  const vacio = $('[data-bitacora-vacia]', juego);
  if (vacio) vacio.hidden = visibles > 0;
}

// Con la vitrina en edición, tocar un logro desbloqueado lo fija o lo quita; si no, abre su detalle
function pulsarLogro(id) {
  const v = estado.vistas.get(id);
  if (!v) return;
  if (estado.editandoVitrina) {
    if (!v.ok) { EXTRAS.aviso('Solo puedes fijar logros desbloqueados.'); return; }
    const antes = estado.vitrina;
    estado.vitrina = METRICAS.alternarFijado(antes, id);
    if (estado.vitrina.length === antes.length && !antes.includes(id)) EXTRAS.aviso('Tu vitrina ya tiene 3 logros: quita uno primero.');
    guardarVitrina(estado.vitrina);
    dibujar();
    return;
  }
  EXTRAS.abrirDetalle(v, contextoJugador());
}

function conectarTablero(juego) {
  $$('.pestana-juego', juego).forEach((btn, i, todos) => {
    btn.addEventListener('click', () => activarPestana(juego, btn.dataset.pestana));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const siguiente = todos[(i + (e.key === 'ArrowRight' ? 1 : todos.length - 1)) % todos.length];
      siguiente.focus();
      activarPestana(juego, siguiente.dataset.pestana);
    });
  });

  let relojNombre = null;
  $('#nombre-jugador').addEventListener('input', (e) => {
    estado.nombre = e.target.value;
    guardado.escribir({ texto: estado.texto, nombre: estado.nombre, ritmo: estado.ritmo });
    clearTimeout(relojNombre);
    relojNombre = setTimeout(persistir, 700); // sincroniza con la cuenta al dejar de escribir
  });
  $('#nombre-jugador').addEventListener('blur', () => { clearTimeout(relojNombre); persistir(); });
  const ritmo = $('#ritmo');
  if (ritmo) {
    ritmo.addEventListener('input', (e) => { const v = $('#ritmo-valor'); v.textContent = e.target.value; v.dataset.texto = e.target.value; });
    ritmo.addEventListener('change', (e) => { estado.ritmo = Number(e.target.value); persistir(); dibujar(); });
  }
  const reiniciar = $('#ritmo-reiniciar');
  if (reiniciar) reiniciar.addEventListener('click', () => { estado.ritmo = null; persistir(); dibujar(); });
  $$('[data-filtro-bitacora]', juego).forEach((s) => s.addEventListener('change', () => filtrarBitacora(juego)));

  // Clics del tablero (se reasignan los manejadores: este contenedor se conserva entre dibujos)
  juego.onclick = (e) => {
    const avatarBtn = e.target.closest('[data-personalizar-avatar]');
    if (avatarBtn && typeof AVATAR_SISTEMAS !== 'undefined') {
      AVATAR_SISTEMAS.abrirPersonalizador(contextoJugador(), () => { persistir(); });
      return;
    }
    const quitar = e.target.closest('[data-curso-quitar]');
    if (quitar) { cambiarCurso(estado.curso.elegidas.filter((_, i) => i !== Number(quitar.dataset.cursoQuitar)), '[data-curso-agregar] select'); return; }
    const punto = e.target.closest('.curva__punto');
    if (punto) { elegirSemestre(juego, Number(punto.dataset.semestre)); return; }
    const filtro = e.target.closest('.logros__filtro');
    if (filtro) { filtrarLogros(juego, filtro); return; }
    if (e.target.closest('[data-editar-vitrina]')) { estado.editandoVitrina = !estado.editandoVitrina; dibujar(); $('[data-editar-vitrina]', juego)?.focus(); return; }
    const compartir = e.target.closest('[data-compartir-jugador]');
    if (compartir) { EXTRAS.compartirJugador(contextoJugador(), compartir); return; }
    const compartirPromo = e.target.closest('[data-compartir-promo]');
    if (compartirPromo) { if (estado.promo && estado.promo.datos) EXTRAS.compartirPromo(estado.promo.datos, compartirPromo); return; }
    const copiarCodigo = e.target.closest('[data-copiar-codigo]');
    if (copiarCodigo) { if (estado.promo && estado.promo.datos) EXTRAS.copiarCodigo(estado.promo.datos.codigo); return; }
    if (e.target.closest('[data-reintentar-promo]')) { estado.promo = null; cargarPromocion(); return; }
    const objetivo = e.target.closest('[data-abrir-logro]');
    if (objetivo) { const v = estado.vistas.get(objetivo.dataset.abrirLogro); if (v) EXTRAS.abrirDetalle(v, contextoJugador()); return; }
    const tarjeta = e.target.closest('.logro[data-id]');
    if (tarjeta) pulsarLogro(tarjeta.dataset.id);
  };
  juego.onchange = (e) => {
    const nota = e.target.closest('[data-curso-nota]');
    if (nota) {
      const i = Number(nota.dataset.cursoNota);
      const valor = CURSO.leerNota(nota.value);
      if (nota.value.trim() !== '' && valor === null) { nota.setCustomValidity('Escribe una nota entre 0.0 y 5.0'); nota.reportValidity(); return; }
      nota.setCustomValidity('');
      cambiarCurso(estado.curso.elegidas.map((m, j) => (j === i ? { ...m, nota: valor } : m)));
      return;
    }
    const sel = e.target.closest('[data-curso-agregar] select[name="materia"]');
    if (sel) { const le = sel.form.querySelector('[data-curso-le]'); if (le) le.hidden = sel.value !== 'LE'; }
  };
  juego.onsubmit = (e) => {
    const form = e.target.closest('[data-curso-agregar]');
    if (!form) return;
    e.preventDefault();
    const c = estado.curso;
    const codigo = form.materia.value;
    const restantes = c.objetivo - CURSO.totalCreditos(c.elegidas);
    if (!codigo || c.elegidas.length >= CURSO.MAX_MATERIAS) return;
    let nueva;
    if (codigo === 'LE') {
      const creditos = Number(form.creditos.value);
      if (!Number.isInteger(creditos) || creditos < 1 || creditos > restantes) return;
      nueva = { codigo: 'LE', creditos, nota: null, ...(form.nombre.value.trim() ? { nombre: form.nombre.value.trim().slice(0, 60) } : {}) };
    } else {
      const info = estado.catalogo && estado.catalogo.asignaturas.get(codigo);
      if (!info || info.creditos > restantes || c.elegidas.some((m) => m.codigo === codigo)) return;
      nueva = { codigo, creditos: info.creditos, nota: null };
    }
    cambiarCurso([...c.elegidas, nueva], '[data-curso-agregar] select');
  };
  juego.onkeydown = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const tarjeta = e.target.closest && e.target.closest('.logro[data-id]');
    if (tarjeta && e.target === tarjeta) { e.preventDefault(); pulsarLogro(tarjeta.dataset.id); }
  };
}


function persistir() {
  guardado.escribir({ texto: estado.texto, nombre: estado.nombre, ritmo: estado.ritmo });
  if (typeof ServicioAuth !== 'undefined' && ServicioAuth.actualizarHistoria) {
    return ServicioAuth.actualizarHistoria(estado.texto, estado.ritmo, estado.nombre).catch((e) => {
      console.warn('Error al sincronizar con el perfil:', e);
    });
  }
  return Promise.resolve();
}

function mostrarError(mensaje) {
  const caja = $('#entrada-error');
  if (caja) {
    caja.textContent = mensaje;
    caja.hidden = !mensaje;
  }
}

function procesar(texto, esCargaInicial) {
  const historia = leerHistoria(texto);
  const tieneDatos = historia.materias.length > 0 || (historia.resumen && Object.keys(historia.resumen).length > 0);
  if (!tieneDatos) {
    mostrarError('No encontré información académica en lo que pegaste. Abre la Historia Académica en el SIA, selecciona todo (Ctrl + A), copia (Ctrl + C) y pega de nuevo.');
    return false;
  }
  // Al actualizar la historia hay que verificarla antes de aceptarla. La que ya estaba guardada se muestra igual,
  // pero sin código de promoción y con un aviso, para que la persona la vuelva a pegar.
  const verificacion = validarHistoriaSistemas(historia, estado.catalogo, { correo: estado.correo });
  if (!verificacion.ok && !esCargaInicial) {
    mostrarError(`No pudimos verificar que esta sea tu historia académica de Ingeniería de Sistemas. ${verificacion.motivos.slice(0, 3).join(' ')}`);
    return false;
  }
  mostrarError('');
  estado.verificacion = verificacion;
  estado.texto = texto;
  estado.historia = historia;
  if (!esCargaInicial || !estado.nombre) estado.nombre = estado.nombre || historia.nombre || '';
  const btnBorrar = $('#btn-borrar');
  if (btnBorrar) btnBorrar.hidden = false;
  dibujar();
  const entrada = $('#entrada');
  if (entrada) entrada.open = false;
  return true;
}

/* ---------- Control de Autenticación y Vistas ---------- */

function aplicarSesion(usuario) {
  const tarjetaAuth = $('#tarjeta-auth');
  const barraSesion = $('#barra-sesion');
  const sesionCorreo = $('#sesion-correo');
  const zonaAvance = $('#zona-avance');

  if (tarjetaAuth) tarjetaAuth.hidden = true;
  if (barraSesion) barraSesion.hidden = false;
  if (sesionCorreo) sesionCorreo.textContent = usuario.correo || 'Estudiante Sistemas UNAL';
  if (zonaAvance) zonaAvance.hidden = false;

  estado.usuarioId = usuario.id || null;
  estado.correo = usuario.correo || '';
  estado.nombre = usuario.nombre || '';
  estado.ritmo = usuario.ritmo || null;
  estado.vitrina = null;          // la vitrina es de cada cuenta: se vuelve a leer al dibujar
  estado.semestre = null;
  estado.fechas = null;
  cargarCurso();

  // Consultar estadísticas globales de la comunidad si Supabase está activo
  if (typeof ServicioAuth !== 'undefined' && ServicioAuth.obtenerEstadisticasLogros) {
    // Primero lo último conocido (pintura inmediata con datos reales), luego se actualiza desde el servidor
    if (ServicioAuth.estadisticasEnCache && !estado.statsLogros) estado.statsLogros = ServicioAuth.estadisticasEnCache();
    ServicioAuth.obtenerEstadisticasLogros().then((stats) => {
      if (stats) {
        estado.statsLogros = stats;
        if (estado.historia) dibujar();
      }
    }).catch(() => {});
  }

  const textoAProcesar = usuario.historiaTexto || (guardado.leer()?.texto) || '';
  if (textoAProcesar) {
    $('#historia-texto').value = textoAProcesar;
    if (procesar(textoAProcesar, true)) cargarPromocion();
  } else {
    const entrada = $('#entrada');
    if (entrada) entrada.open = true;
  }
}

function aplicarSinSesion() {
  const tarjetaAuth = $('#tarjeta-auth');
  const barraSesion = $('#barra-sesion');
  const zonaAvance = $('#zona-avance');

  if (barraSesion) barraSesion.hidden = true;
  if (zonaAvance) zonaAvance.hidden = true;
  if (tarjetaAuth) tarjetaAuth.hidden = false;

  estado.texto = '';
  estado.nombre = '';
  estado.ritmo = null;
  estado.historia = null;
  estado.usuarioId = null;
  estado.correo = '';
  estado.verificacion = null;
  estado.promo = null;

  const juego = $('#avance-juego');
  if (juego) { juego.innerHTML = ''; delete juego.dataset.visto; }
  const historiaTexto = $('#historia-texto');
  if (historiaTexto) historiaTexto.value = '';
}

function mostrarAlertaAuth(el, mensaje, tipo = 'error') {
  if (!el) return;
  el.className = 'tarjeta-auth__alerta' + (tipo === 'exito' ? ' tarjeta-auth__alerta--exito' : '');
  el.textContent = mensaje;
  el.hidden = !mensaje;
}

function configurarTabsAuth() {
  const tabLogin = $('#tab-login');
  const tabRegistro = $('#tab-registro');
  const formLogin = $('#form-login');
  const formRegistro = $('#form-registro');
  const loginAlerta = $('#login-alerta');
  const registroAlerta = $('#registro-alerta');

  if (!tabLogin || !tabRegistro || !formLogin || !formRegistro) return;

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('is-activa');
    tabLogin.setAttribute('aria-selected', 'true');
    tabRegistro.classList.remove('is-activa');
    tabRegistro.setAttribute('aria-selected', 'false');
    formLogin.hidden = false;
    formRegistro.hidden = true;
    mostrarAlertaAuth(loginAlerta, '');
  });

  tabRegistro.addEventListener('click', () => {
    tabRegistro.classList.add('is-activa');
    tabRegistro.setAttribute('aria-selected', 'true');
    tabLogin.classList.remove('is-activa');
    tabLogin.setAttribute('aria-selected', 'false');
    formRegistro.hidden = false;
    formLogin.hidden = true;
    mostrarAlertaAuth(registroAlerta, '');
  });
}

function configurarFormulariosAuth() {
  const formLogin = $('#form-login');
  const formRegistro = $('#form-registro');
  const loginAlerta = $('#login-alerta');
  const registroAlerta = $('#registro-alerta');
  const btnSmartkeyLogin = $('#btn-smartkey-login');
  const btnSmartkeyRegistro = $('#btn-smartkey-registro');

  if (formLogin) {
    formLogin.addEventListener('submit', (e) => e.preventDefault());
  }
  if (formRegistro) {
    formRegistro.addEventListener('submit', (e) => e.preventDefault());
  }

  if (btnSmartkeyLogin) {
    btnSmartkeyLogin.addEventListener('click', async () => {
      mostrarAlertaAuth(loginAlerta, '');
      const textoEl = $('#btn-smartkey-login-texto');
      const textoOriginal = textoEl ? textoEl.textContent : '';
      btnSmartkeyLogin.disabled = true;
      if (textoEl) textoEl.textContent = 'Conectando con SmartKey...';

      try {
        await ServicioAuth.iniciarConSmartKey();
      } catch (err) {
        mostrarAlertaAuth(loginAlerta, err.message || 'Error al conectar con SmartKey.');
        btnSmartkeyLogin.disabled = false;
        if (textoEl) textoEl.textContent = textoOriginal;
      }
    });
  }

  if (btnSmartkeyRegistro) {
    btnSmartkeyRegistro.addEventListener('click', async () => {
      mostrarAlertaAuth(registroAlerta, '');
      const histTexto = ($('#registro-historia')?.value || '').trim();

      if (!histTexto) {
        mostrarAlertaAuth(registroAlerta, 'Debes pegar tu historia académica del SIA para verificar que perteneces a Ingeniería de Sistemas e Informática antes de registrarte.');
        $('#registro-historia')?.focus();
        return;
      }

      if (typeof leerHistoria !== 'function') {
        mostrarAlertaAuth(registroAlerta, 'No se encontró el módulo lector de historia académica.');
        return;
      }

      const historia = leerHistoria(histTexto);
      const tieneDatos = historia.materias.length > 0 || (historia.resumen && Object.keys(historia.resumen).length > 0);
      if (!tieneDatos) {
        mostrarAlertaAuth(registroAlerta, 'No se encontró información académica en el texto pegado. Abre Historia Académica en el SIA, presiona Ctrl + A, Ctrl + C y pega de nuevo.');
        return;
      }

      // El registro es solo para Sistemas: todo lo que figure como Fundamentación, Disciplinar o Trabajo de grado
      // tiene que estar en la malla de Sistemas, y las cifras del resumen tienen que cuadrar.
      const veredicto = validarHistoriaSistemas(historia, await cargarCatalogo());
      if (!veredicto.ok) {
        mostrarAlertaAuth(registroAlerta, `Acceso denegado: no pudimos verificar que tu historia académica sea de Ingeniería de Sistemas e Informática (plan 3534). ${veredicto.motivos.slice(0, 3).join(' ')}`);
        return;
      }

      if (!$('#registro-acepta')?.checked) {
        mostrarAlertaAuth(registroAlerta, 'Para registrarte debes autorizar el tratamiento de tus datos personales marcando la casilla. Puedes leer antes la Política de tratamiento de datos.');
        $('#registro-acepta')?.focus();
        return;
      }

      // Guardar temporalmente la historia validada para asociarla al usuario al retornar de Google
      try {
        localStorage.setItem('sistemasunal.registro_pendiente', JSON.stringify({
          historiaTexto: histTexto,
          nombre: historia.nombre || '',
          aceptaPolitica: true,
          timestamp: Date.now()
        }));
      } catch (_) {}

      const textoEl = $('#btn-smartkey-registro-texto');
      btnSmartkeyRegistro.disabled = true;
      if (textoEl) textoEl.textContent = 'Conectando con SmartKey...';

      try {
        await ServicioAuth.iniciarConSmartKey();
      } catch (err) {
        mostrarAlertaAuth(registroAlerta, err.message || 'Error al conectar con SmartKey.');
        btnSmartkeyRegistro.disabled = false;
        if (textoEl) textoEl.textContent = 'Verificar programa y Registrarme con SmartKey';
      }
    });
  }

  const btnCerrar = $('#btn-cerrar-sesion');
  if (btnCerrar) {
    btnCerrar.addEventListener('click', async () => {
      await ServicioAuth.cerrarSesion();
      guardado.borrar();
      aplicarSinSesion();
    });
  }
}

/* ---------- Autorización de tratamiento de datos (Ley 1581 de 2012) ---------- */

const TEXTO_AUTORIZACION = 'Autorizo de manera previa, expresa e informada al responsable del portal (Santiago Escobar Arias, representación estudiantil de Ingeniería de Sistemas e Informática, UNAL Sede Medellín) para recolectar, almacenar, usar y transmitir mis datos personales (correo institucional, nombre, historia académica pegada desde el SIA, ritmo de créditos y logros) con las finalidades descritas en la Política de Tratamiento de Datos, entre ellas verificar mi programa, calcular mi avance y logros y generar estadísticas agregadas. Entiendo que mis datos serán almacenados en servidores de proveedores ubicados en el exterior, que no serán vendidos ni cedidos, que la entrega de mi historia académica es voluntaria y que puedo conocerlos, actualizarlos, rectificarlos, suprimirlos o revocar esta autorización en cualquier momento escribiendo a saescobara@unal.edu.co.';

// Muestra la autorización y espera la respuesta (true = acepta). No se puede cerrar sin responder.
function pedirAutorizacion() {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dialogo-juego dialogo-datos';
    d.setAttribute('aria-labelledby', 'dialogo-datos-titulo');
    d.innerHTML = `
      <p class="dialogo-datos__etiqueta">~/privacidad $ cat autorizacion.txt</p>
      <h3 class="dialogo-datos__titulo" id="dialogo-datos-titulo">Autorización de tratamiento de datos personales</h3>
      <ul class="dialogo-datos__resumen">
        <li>Guardamos tu <b>correo, nombre, historia académica y logros</b> para calcular tu avance.</li>
        <li><b>No</b> los vendemos ni los cedemos. Otros estudiantes no ven tus notas.</li>
        <li>Se almacenan en servidores en el <b>exterior</b> (Supabase, Vercel).</li>
        <li>Puedes consultarlos, corregirlos o pedir que los borremos cuando quieras.</li>
      </ul>
      <div class="dialogo-datos__texto" tabindex="0" role="region" aria-label="Texto de la autorización">${esc(TEXTO_AUTORIZACION)}</div>
      <p class="dialogo-datos__enlace"><a href="politica-datos.html" target="_blank" rel="noopener">Leer la política completa</a></p>
      <label class="campo__acepto" for="dialogo-datos-acepto">
        <input type="checkbox" id="dialogo-datos-acepto">
        <span>He leído y <b>autorizo</b> el tratamiento de mis datos personales en los términos indicados.</span>
      </label>
      <div class="dialogo-juego__acciones">
        <button type="button" class="btn-juego btn-juego--principal" id="dialogo-datos-si" disabled>Autorizo y continuar</button>
        <button type="button" class="btn-juego" id="dialogo-datos-no">No autorizo (cerrar sesión)</button>
      </div>`;
    document.body.appendChild(d);
    const cerrar = (respuesta) => { d.close(); d.remove(); resolve(respuesta); };
    const chk = d.querySelector('#dialogo-datos-acepto');
    const si = d.querySelector('#dialogo-datos-si');
    chk.addEventListener('change', () => { si.disabled = !chk.checked; });
    si.addEventListener('click', () => { if (chk.checked) cerrar(true); });
    d.querySelector('#dialogo-datos-no').addEventListener('click', () => cerrar(false));
    d.addEventListener('cancel', (e) => e.preventDefault());
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  });
}

let autorizacionEnCurso = null;

// Entra a Mi avance solo si la persona ya autorizó la versión vigente de la política
// (aceptoPolitica === false: es su primera vez o aún no la había aceptado).
function entrarConAutorizacion(usuario) {
  if (usuario.aceptoPolitica !== false) { aplicarSesion(usuario); return Promise.resolve(); }
  if (autorizacionEnCurso) return autorizacionEnCurso;
  autorizacionEnCurso = (async () => {
    const acepto = await pedirAutorizacion();
    if (acepto) {
      await ServicioAuth.registrarAutorizacion(usuario.id);
      usuario.aceptoPolitica = true;
      aplicarSesion(usuario);
      return;
    }
    await ServicioAuth.cerrarSesion();
    guardado.borrar();
    aplicarSinSesion();
    mostrarAlertaAuth($('#login-alerta'), 'Para usar Mi avance necesitamos tu autorización para tratar tus datos. Si cambias de opinión, vuelve a iniciar sesión y acéptala.');
  })().finally(() => { autorizacionEnCurso = null; });
  return autorizacionEnCurso;
}

async function inicializarAutenticacion() {
  configurarTabsAuth();
  configurarFormulariosAuth();

  const estadoDbTexto = $('#estado-db-texto');
  if (estadoDbTexto) {
    const conectado = typeof estaSupabaseConfigurado === 'function' && estaSupabaseConfigurado();
    if (conectado) {
      estadoDbTexto.innerHTML = '<strong>Base de datos:</strong> Supabase conectado exitosamente.';
    } else {
      estadoDbTexto.innerHTML = '<strong>Modo de prueba local:</strong> Para conectar tu base de datos en la nube de Supabase, configura tu archivo <code>.env</code> y ejecuta <code>npm run build</code>.';
    }
  }

  // Limpiar parámetros OAuth de la URL sin recargar
  if (window.location.hash.includes('access_token=') || window.location.search.includes('code=')) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  const sesion = await ServicioAuth.obtenerSesion().finally(() => { $('#avance-esqueleto').hidden = true; });
  if (sesion && sesion.usuario) {
    await entrarConAutorizacion(sesion.usuario);
  } else {
    aplicarSinSesion();
    if (sesion && sesion.error) {
      if (sesion.noRegistrado) {
        const tabRegistro = $('#tab-registro');
        if (tabRegistro) tabRegistro.click();
        const registroAlerta = $('#registro-alerta');
        mostrarAlertaAuth(registroAlerta, sesion.error);
      } else {
        const loginAlerta = $('#login-alerta');
        mostrarAlertaAuth(loginAlerta, sesion.error);
      }
    }
  }

  // Escuchar cambios de sesión OAuth en tiempo real
  if (typeof clienteSupabase !== 'undefined' && clienteSupabase?.auth?.onAuthStateChange) {
    clienteSupabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const sesionActual = await ServicioAuth.obtenerSesion();
        if (sesionActual?.usuario) {
          await entrarConAutorizacion(sesionActual.usuario);
        }
      } else if (event === 'SIGNED_OUT') {
        aplicarSinSesion();
      }
    });
  }
}

async function iniciar() {
  try {
    const d = await cargarDatos('logros');
    estado.logros = d.logros || [];
  } catch {
    estado.logros = [];
  }

  // La malla se necesita para verificar cualquier historia; el aliado, para el enlace de WhatsApp del código
  estado.catalogo = await cargarCatalogo();
  cargarDatos('convenios/indice').then((i) => { estado.aliado = i.destacado || null; }).catch(() => {});

  await inicializarAutenticacion();

  $('#btn-guardar')?.addEventListener('click', () => {
    const texto = $('#historia-texto').value.trim();
    if (!texto) { mostrarError('Pega primero tu historia académica.'); return; }
    if (procesar(texto, false)) {
      // El código se pide cuando la historia ya quedó guardada, porque el servidor la verifica de nuevo
      estado.promo = null;
      persistir().then(() => cargarPromocion());
      $('#avance-juego').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  $('#btn-borrar')?.addEventListener('click', () => {
    guardado.borrar();
    if (typeof ServicioAuth !== 'undefined' && ServicioAuth.actualizarHistoria) {
      ServicioAuth.actualizarHistoria('', null);
    }
    estado.texto = ''; estado.nombre = ''; estado.ritmo = null; estado.historia = null; estado.verificacion = null; estado.promo = null;
    $('#historia-texto').value = '';
    const juego = $('#avance-juego');
    if (juego) {
      juego.hidden = true;
      juego.innerHTML = '';
      delete juego.dataset.visto;
    }
    const btnBorrar = $('#btn-borrar');
    if (btnBorrar) btnBorrar.hidden = true;
    const entrada = $('#entrada');
    if (entrada) entrada.open = true;
  });
}

// Un enlace a avance.html#logros (o el botón atrás) cambia de pestaña sin recargar
window.addEventListener('hashchange', () => {
  const juego = $('#avance-juego');
  const id = decodeURIComponent(location.hash.slice(1));
  if (juego && juego.dataset.visto && estado.historia && (PESTANAS.some((t) => t.id === id) || PESTANA_DE_HASH[id])) activarPestana(juego, id);
});

// El indicador de la pestaña activa se reajusta si cambia el ancho de la ventana
window.addEventListener('resize', () => {
  const juego = $('#avance-juego');
  if (juego && juego.dataset.visto && estado.historia) activarPestana(juego, estado.pestana, false);
}, { passive: true });

iniciar();
