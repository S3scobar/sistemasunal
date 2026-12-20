/* =============================================
   MI AVANCE · SEMESTRE EN CURSO
   Materias que la persona dice estar cursando (elegidas de la malla o «LE» con créditos) y su nota
   definitiva. Solo existen mientras el SIA reporta créditos inscritos; cuando la historia se actualiza
   y ese periodo ya no está en curso, se borran. Sus notas mueven el PAPA, el promedio, el semestre y
   la curva, pero NUNCA los logros: esos se evalúan siempre con la historia del SIA.
   Funciones puras, probadas en tests/avance-curso.test.mjs.
   ============================================= */
const CURSO = (() => {
  'use strict';

  const MAX_MATERIAS = 15;
  const CODIGO = /^(LE|\d{6,7}(-[A-Z])?)$/;
  const delPlan = (m) => m.tipologia !== 'NIVELACIÓN';
  const conNota = (m) => (m.estado === 'APROBADA' || m.estado === 'REPROBADA') && typeof m.nota === 'number';
  const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
  const redondear = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

  /** Nota válida (0 a 5, un decimal) o null si está vacía o no sirve. */
  function leerNota(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === '') return null;
    const n = Number(String(valor).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 && n <= 5 ? Math.round(n * 10) / 10 : null;
  }

  /** Lo guardado, solo si es del periodo que el SIA tiene en curso y está bien formado. */
  function limpiar(guardado, periodoEnCurso) {
    if (!guardado || periodoEnCurso === null || Number(guardado.periodo) !== periodoEnCurso || !Array.isArray(guardado.materias)) return [];
    return guardado.materias.slice(0, MAX_MATERIAS).filter((m) => m && CODIGO.test(m.codigo) && Number.isInteger(m.creditos) && m.creditos >= 1 && m.creditos <= 10)
      .map((m) => ({ codigo: m.codigo, creditos: m.creditos, nota: leerNota(m.nota), ...(m.codigo === 'LE' && m.nombre ? { nombre: String(m.nombre).slice(0, 60) } : {}) }));
  }

  /** Tipología del SIA para una asignatura de la malla (catálogo de avance-lector.js). */
  function tipologia(info) {
    if (!info) return 'LIBRE ELECCIÓN';
    if (info.agrupacion === 'trabajo-grado') return 'TRABAJO DE GRADO';
    return `${info.grupo === 'fundamentacion' ? 'FUND.' : 'DISCIPLINAR'} ${info.obligatoria ? 'OBLIGATORIA' : 'OPTATIVA'}`;
  }

  /** Asignaturas de la malla que se pueden agregar: ni aprobadas en el SIA ni ya elegidas. */
  function opciones(catalogo, historia, elegidas) {
    if (!catalogo || !catalogo.asignaturas) return [];
    const fuera = new Set([
      ...(historia.materias || []).filter((m) => m.estado === 'APROBADA').map((m) => m.codigo),
      ...elegidas.map((m) => m.codigo),
    ]);
    return [...catalogo.asignaturas.entries()]
      .filter(([codigo, a]) => !fuera.has(codigo) && Number.isInteger(a.creditos) && a.creditos > 0)
      .map(([codigo, a]) => ({ codigo, nombre: a.nombre, creditos: a.creditos, grupo: a.grupo }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  const totalCreditos = (elegidas) => suma(elegidas, (m) => m.creditos);

  /** Cada elección convertida en una materia como las que lee el SIA (marcada «manual»). */
  function comoMaterias(elegidas, catalogo, periodo) {
    return elegidas.map((e) => {
      const info = e.codigo === 'LE' ? null : catalogo && catalogo.asignaturas && catalogo.asignaturas.get(e.codigo);
      return {
        nombre: info ? info.nombre : (e.nombre || 'Libre elección'),
        codigo: e.codigo,
        creditos: e.creditos,
        tipologia: tipologia(info),
        periodo,
        modalidad: 'Ordinaria',
        nota: e.nota,
        estado: e.nota === null ? 'INSCRITA' : (e.nota >= 3 ? 'APROBADA' : 'REPROBADA'),
        manual: true,
      };
    });
  }

  /** Promedio que sale de sumar las notas nuevas al promedio oficial, ponderando por créditos. */
  function promedioCon(oficial, creditosOficiales, nuevas) {
    const cr = suma(nuevas, (m) => m.creditos);
    if (!cr) return oficial;
    const puntos = suma(nuevas, (m) => m.nota * m.creditos);
    if (typeof oficial !== 'number' || !creditosOficiales) return redondear(puntos / cr);
    return redondear((oficial * creditosOficiales + puntos) / (creditosOficiales + cr));
  }

  /**
   * Historia «vista»: la del SIA más lo elegido. Para pintar el tablero, nunca para los logros.
   * shortcut: PAPA y promedio se estiman con los créditos con nota que trae la historia; el SIA puede
   * ponderar distinto (repeticiones, nivelación). Se cambiaría si el SIA publicara su fórmula exacta.
   */
  function aplicar(historia, elegidas, catalogo, periodo) {
    if (!elegidas.length || !periodo) return historia;
    const nuevas = comoMaterias(elegidas, catalogo, periodo);
    const calificadas = nuevas.filter((m) => delPlan(m) && conNota(m));
    const creditosConNota = suma((historia.materias || []).filter((m) => delPlan(m) && conNota(m)), (m) => m.creditos);
    const yaAprobadas = new Set((historia.materias || []).filter((m) => m.estado === 'APROBADA').map((m) => m.codigo));
    const aprobadasNuevas = suma(nuevas.filter((m) => m.estado === 'APROBADA' && (m.codigo === 'LE' || !yaAprobadas.has(m.codigo))), (m) => m.creditos);
    const reprobadas = suma(nuevas.filter((m) => m.estado === 'REPROBADA'), (m) => m.creditos);

    const resumen = { ...historia.resumen };
    if (resumen.TOTAL) {
      const t = resumen.TOTAL;
      // Lo aprobado pasa de inscrito a aprobado; lo reprobado deja de estar inscrito y vuelve a quedar pendiente.
      // El semestre sigue en la curva aunque llegue a 0 inscritos: calcularAvance mira las materias «manual».
      const salen = Math.min(aprobadasNuevas + reprobadas, t.inscritos);
      const aprobados = Math.min(t.exigidos, t.aprobados + aprobadasNuevas);
      resumen.TOTAL = { ...t, aprobados, inscritos: t.inscritos - salen, pendientes: Math.max(0, t.exigidos - aprobados) };
    }
    return {
      ...historia,
      materias: [...(historia.materias || []), ...nuevas],
      resumen,
      papa: promedioCon(historia.papa, creditosConNota, calificadas),
      promedio: promedioCon(historia.promedio, creditosConNota, calificadas),
    };
  }

  return { MAX_MATERIAS, leerNota, limpiar, tipologia, opciones, totalCreditos, comoMaterias, promedioCon, aplicar };
})();

if (typeof module !== 'undefined') module.exports = CURSO;
