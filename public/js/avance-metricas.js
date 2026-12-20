/* =============================================
   MI AVANCE · MÉTRICAS
   Cifras que salen de la historia académica leída (avance-lector.js): semestres, curva de
   crecimiento, notas, aprobación, composición por tipología y datos para la vitrina de logros.
   Funciones puras (no tocan la página ni guardan nada), probadas en tests/avance-metricas.test.mjs.
   ============================================= */
const METRICAS = (() => {
  'use strict';

  const CERRADOS = ['APROBADA', 'REPROBADA', 'CANCELADA'];
  const RAREZAS = ['mitico', 'platino', 'oro', 'plata', 'bronce'];
  const ORDEN_RAREZA = { mitico: 5, platino: 4, oro: 3, plata: 2, bronce: 1 };
  const clave = (p) => p.anio * 10 + p.num;
  const etiqueta = (p) => `${p.anio}-${p.num}S`;
  const delPlan = (m) => m.tipologia !== 'NIVELACIÓN';
  const conNota = (m) => (m.estado === 'APROBADA' || m.estado === 'REPROBADA') && typeof m.nota === 'number';
  const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);

  function promedioPonderado(materias) {
    const notas = materias.filter((m) => delPlan(m) && conNota(m));
    const creditos = suma(notas, (m) => m.creditos);
    return creditos ? Math.round((suma(notas, (m) => m.nota * m.creditos) / creditos) * 100) / 100 : null;
  }

  /** Un registro por periodo, del más antiguo al más reciente. */
  function semestres(historia) {
    const grupos = new Map();
    (historia.materias || []).forEach((m) => {
      if (!m.periodo) return;
      const k = clave(m.periodo);
      if (!grupos.has(k)) grupos.set(k, { periodo: m.periodo, materias: [] });
      grupos.get(k).materias.push(m);
    });
    return [...grupos.entries()].sort((a, b) => a[0] - b[0]).map(([k, g]) => {
      const plan = g.materias.filter(delPlan);
      const creditos = (estado) => suma(plan.filter((m) => m.estado === estado), (m) => m.creditos);
      const enCurso = suma(plan.filter((m) => !CERRADOS.includes(m.estado)), (m) => m.creditos);
      return {
        clave: k,
        periodo: g.periodo,
        etiqueta: etiqueta(g.periodo),
        materias: [...g.materias].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        aprobados: creditos('APROBADA'),
        reprobados: creditos('REPROBADA'),
        cancelados: creditos('CANCELADA'),
        enCurso,
        promedio: promedioPonderado(g.materias),
        // Lo elegido a mano (avance-curso.js) sigue en curso aunque ya tenga nota: el semestre lo cierra el SIA
        estado: enCurso > 0 || g.materias.some((m) => m.manual) ? 'curso' : 'cerrado',
      };
    });
  }

  /** Créditos aprobados acumulados: inicio, un punto por semestre cerrado y la proyección hasta la meta. */
  function curva(lista, avance) {
    const cerrados = lista.filter((s) => s.estado === 'cerrado');
    const contados = new Set();
    const nuevos = cerrados.map((s) => suma(s.materias.filter((m) => delPlan(m) && m.estado === 'APROBADA' && !contados.has(m.codigo) && contados.add(m.codigo)), (m) => m.creditos));
    // Lo que se aprobó a mano en el semestre en curso (avance-curso.js) ya viene dentro de avance.aprobados,
    // pero pertenece al punto «en curso»: no puede inflar el inicio ni los semestres cerrados.
    const manual = suma(lista.filter((s) => s.estado === 'curso').flatMap((s) => s.materias)
      .filter((m) => m.manual && delPlan(m) && m.estado === 'APROBADA' && (m.codigo === 'LE' || !contados.has(m.codigo))), (m) => m.creditos);
    const aprobadosSia = Math.max(0, avance.aprobados - manual);
    const base = Math.max(0, aprobadosSia - suma(nuevos, (n) => n));
    const puntos = [{ clave: null, etiqueta: 'Inicio', tipo: 'inicio', creditos: base, acumulado: base }];
    let acumulado = base;
    cerrados.forEach((s, i) => {
      acumulado = Math.min(aprobadosSia, acumulado + nuevos[i]);
      puntos.push({ clave: s.clave, etiqueta: s.etiqueta, tipo: 'hecho', creditos: nuevos[i], acumulado });
    });
    acumulado = Math.max(acumulado, aprobadosSia);
    (avance.proyeccion || []).forEach((p) => {
      const creditos = p.creditos + (p.tipo === 'curso' ? manual : 0);
      acumulado = Math.min(avance.exigidos, acumulado + creditos);
      puntos.push({ clave: clave(p.periodo), etiqueta: etiqueta(p.periodo), tipo: p.tipo, creditos, acumulado });
    });
    return { puntos, base, exigidos: avance.exigidos };
  }

  const RANGOS = [
    { id: 'reprobada', etiqueta: 'Menos de 3.0', desde: 0, hasta: 3 },
    { id: 'r30', etiqueta: '3.0 a 3.4', desde: 3, hasta: 3.5 },
    { id: 'r35', etiqueta: '3.5 a 3.9', desde: 3.5, hasta: 4 },
    { id: 'r40', etiqueta: '4.0 a 4.4', desde: 4, hasta: 4.5 },
    { id: 'r45', etiqueta: '4.5 a 5.0', desde: 4.5, hasta: 5.01 },
  ];
  function distribucionNotas(historia) {
    const notas = (historia.materias || []).filter((m) => delPlan(m) && conNota(m)).map((m) => m.nota);
    return RANGOS.map((r) => ({ id: r.id, etiqueta: r.etiqueta, cuenta: notas.filter((n) => n >= r.desde && n < r.hasta).length }));
  }

  function tasaAprobacion(historia) {
    const cerradas = (historia.materias || []).filter((m) => delPlan(m) && (m.estado === 'APROBADA' || m.estado === 'REPROBADA'));
    const aprobados = suma(cerradas.filter((m) => m.estado === 'APROBADA'), (m) => m.creditos);
    const cursados = suma(cerradas, (m) => m.creditos);
    return { aprobados, cursados, pct: cursados ? Math.round((aprobados / cursados) * 1000) / 10 : null };
  }

  function destacados(lista, historia) {
    const conPromedio = lista.filter((s) => s.estado === 'cerrado' && s.promedio !== null);
    const mejor = conPromedio.reduce((a, s) => (!a || s.promedio > a.promedio ? s : a), null);
    const notas = (historia.materias || []).filter((m) => m.estado === 'APROBADA' && typeof m.nota === 'number');
    const top = notas.reduce((a, m) => (!a || m.nota > a.nota ? m : a), null);
    return {
      mejorSemestre: mejor ? { etiqueta: mejor.etiqueta, promedio: mejor.promedio } : null,
      mejorNota: top ? { nombre: top.nombre, nota: top.nota } : null,
      cincos: notas.filter((m) => m.nota >= 5).length,
      canceladas: (historia.materias || []).filter((m) => m.estado === 'CANCELADA').length,
    };
  }

  function composicion(resumen, tipologias) {
    return tipologias.filter((t) => resumen && resumen[t.clave] && resumen[t.clave].exigidos > 0).map((t) => {
      const d = resumen[t.clave];
      const pctAprobado = Math.min(100, (d.aprobados / d.exigidos) * 100);
      return {
        clave: t.clave, nombre: t.nombre, grupo: t.grupo,
        exigidos: d.exigidos, aprobados: d.aprobados, inscritos: d.inscritos, pendientes: d.pendientes,
        pctAprobado, pctInscrito: Math.min(100 - pctAprobado, (d.inscritos / d.exigidos) * 100),
      };
    });
  }

  /* ---------- Logros por semestre ---------- */
  /** La historia tal como estaba al cerrar un periodo: sin el resumen ni el PAPA oficiales (son de hoy). */
  function historiaHasta(historia, hasta) {
    return { ...historia, materias: historia.materias.filter((m) => m.periodo && clave(m.periodo) <= hasta), resumen: {}, papa: null, promedio: null };
  }
  /** id del logro → etiqueta del primer semestre cerrado en que ya se cumplía. evaluar(historia) devuelve un Set de ids. */
  function fecharLogros(lista, historia, evaluar) {
    const fechas = new Map();
    lista.filter((s) => s.estado === 'cerrado').forEach((s) => {
      evaluar(historiaHasta(historia, s.clave)).forEach((id) => { if (!fechas.has(id)) fechas.set(id, s.etiqueta); });
    });
    return fechas;
  }

  /* ---------- Vitrina, colección y próximos ---------- */
  const masRaro = (a, b) => ((a.pct !== null && b.pct !== null && a.pct !== b.pct)
    ? a.pct - b.pct
    : (ORDEN_RAREZA[b.categoria] - ORDEN_RAREZA[a.categoria]) || (b.puntos - a.puntos));

  function vitrina(vistas, fijados, max = 3) {
    const ok = vistas.filter((v) => v.ok);
    const elegidos = fijados.map((id) => ok.find((v) => v.id === id)).filter(Boolean);
    const resto = ok.filter((v) => !elegidos.includes(v)).sort(masRaro);
    return [...elegidos, ...resto].slice(0, max);
  }
  function alternarFijado(fijados, id, max = 3) {
    if (fijados.includes(id)) return fijados.filter((x) => x !== id);
    return fijados.length < max ? [...fijados, id] : [...fijados];
  }
  function coleccion(vistas) {
    return RAREZAS.map((categoria) => {
      const propias = vistas.filter((v) => v.categoria === categoria);
      return { categoria, total: propias.length, listos: propias.filter((v) => v.ok).length };
    }).filter((c) => c.total > 0);
  }
  function proximos(vistas, n = 3) {
    return vistas.filter((v) => !v.ok && v.progreso && v.progreso.pct < 100).sort((a, b) => b.progreso.pct - a.progreso.pct).slice(0, n);
  }

  return { semestres, curva, distribucionNotas, tasaAprobacion, destacados, composicion, historiaHasta, fecharLogros, vitrina, alternarFijado, coleccion, proximos, masRaro, RAREZAS };
})();

if (typeof module !== 'undefined') module.exports = METRICAS;
