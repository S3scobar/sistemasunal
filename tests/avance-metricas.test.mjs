/* Pruebas de las métricas de Mi avance (public/js/avance-metricas.js).
   Se corren con «npm test» (node --test, sin dependencias). */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { historiaTexto, CORREO } from './fixtures/historia-sia.mjs';

const require = createRequire(import.meta.url);
const LECTOR = require('../public/js/avance-lector.js');
const M = require('../public/js/avance-metricas.js');

const malla = (n) => JSON.parse(readFileSync(new URL(`../public/data/malla/${n}.json`, import.meta.url), 'utf8'));
const historia = LECTOR.leerHistoria(historiaTexto());
const avance = LECTOR.calcularAvance(historia);

const materia = (o) => ({ nombre: 'X', codigo: '1', creditos: 3, tipologia: 'LIBRE ELECCIÓN', periodo: { anio: 2024, num: 1 }, modalidad: 'Ordinaria', nota: 4, estado: 'APROBADA', ...o });

describe('historia de ejemplo (lector + verificación)', () => {
  test('se lee completa y pasa la verificación de Sistemas', () => {
    const catalogo = LECTOR.construirCatalogo(malla('asignaturas'), malla('componentes'), malla('verificacion'));
    const v = LECTOR.validarHistoriaSistemas(historia, catalogo, { correo: CORREO });
    assert.deepEqual(v.motivos, []);
    assert.equal(historia.materias.length, historia.filasDetectadas);
  });
});

describe('semestres', () => {
  const s = M.semestres(historia);
  test('agrupa por periodo en orden cronológico', () => {
    assert.deepEqual(s.map((x) => x.etiqueta), ['2023-1S', '2023-2S', '2024-1S', '2024-2S', '2025-1S', '2025-2S', '2026-1S']);
  });
  test('cuenta aprobados, reprobados, cancelados y en curso', () => {
    const s4 = s.find((x) => x.etiqueta === '2024-2S');
    assert.equal(s4.reprobados, 3);
    assert.equal(s.find((x) => x.etiqueta === '2024-1S').cancelados, 3);
    const actual = s.at(-1);
    assert.equal(actual.estado, 'curso');
    assert.equal(actual.enCurso, 6);
  });
  test('promedio ponderado por créditos solo con notas cerradas', () => {
    const r = M.semestres({ materias: [materia({ creditos: 4, nota: 5 }), materia({ creditos: 2, nota: 2, estado: 'REPROBADA' }), materia({ creditos: 3, nota: null, estado: 'CANCELADA' })] });
    assert.equal(r[0].promedio, 4);
  });
  test('un semestre sin notas tiene promedio null', () => {
    assert.equal(s.at(-1).promedio, null);
  });
  test('no cuenta nivelación en los créditos', () => {
    const r = M.semestres({ materias: [materia({ tipologia: 'NIVELACIÓN', creditos: 4 }), materia({ creditos: 3 })] });
    assert.equal(r[0].aprobados, 3);
    assert.equal(r[0].materias.length, 2);
  });
  test('historia vacía da lista vacía', () => {
    assert.deepEqual(M.semestres({ materias: [] }), []);
  });
});

describe('curva de crecimiento', () => {
  const c = M.curva(M.semestres(historia), avance);
  test('empieza en el inicio y termina en la meta', () => {
    assert.equal(c.puntos[0].tipo, 'inicio');
    assert.equal(c.puntos.at(-1).acumulado, avance.exigidos);
  });
  test('el último semestre cerrado coincide con los créditos aprobados', () => {
    const hechos = c.puntos.filter((p) => p.tipo === 'hecho');
    assert.equal(hechos.length, 6);
    assert.equal(hechos.at(-1).acumulado, avance.aprobados);
  });
  test('nunca baja', () => {
    c.puntos.slice(1).forEach((p, i) => assert.ok(p.acumulado >= c.puntos[i].acumulado));
  });
  test('una materia aprobada dos veces suma una sola vez', () => {
    const sem = M.semestres({ materias: [materia({ codigo: 'A' }), materia({ codigo: 'A', periodo: { anio: 2024, num: 2 } })] });
    const r = M.curva(sem, { aprobados: 3, exigidos: 160, proyeccion: [] });
    assert.deepEqual(r.puntos.map((p) => p.acumulado), [0, 3, 3]);
  });
  test('créditos sin periodo (homologados) quedan en el inicio', () => {
    const sem = M.semestres({ materias: [materia({ creditos: 3 })] });
    const r = M.curva(sem, { aprobados: 10, exigidos: 160, proyeccion: [] });
    assert.equal(r.puntos[0].acumulado, 7);
    assert.equal(r.base, 7);
  });
  test('si las filas suman más que el SIA, la curva no pasa del dato oficial', () => {
    const sem = M.semestres({ materias: [materia({ creditos: 6 })] });
    const r = M.curva(sem, { aprobados: 4, exigidos: 160, proyeccion: [] });
    assert.equal(r.puntos.at(-1).acumulado, 4);
  });
  test('la proyección no pasa de los créditos exigidos', () => {
    const r = M.curva([], { aprobados: 150, exigidos: 160, proyeccion: [{ periodo: { anio: 2026, num: 2 }, creditos: 24, tipo: 'proyectado' }] });
    assert.equal(r.puntos.at(-1).acumulado, 160);
  });
});

describe('distribución de notas', () => {
  test('agrupa en rangos y separa las reprobadas', () => {
    const d = M.distribucionNotas({ materias: [materia({ nota: 2.9, estado: 'REPROBADA' }), materia({ nota: 3.0 }), materia({ nota: 3.49 }), materia({ nota: 3.5 }), materia({ nota: 4.4 }), materia({ nota: 4.5 }), materia({ nota: 5 }), materia({ nota: null, estado: 'CANCELADA' })] });
    assert.deepEqual(d.map((x) => x.cuenta), [1, 2, 1, 1, 2]);
    assert.equal(d[0].id, 'reprobada');
  });
});

describe('tasa de aprobación', () => {
  test('créditos aprobados sobre créditos cerrados', () => {
    const t = M.tasaAprobacion({ materias: [materia({ creditos: 3 }), materia({ creditos: 1, estado: 'REPROBADA', nota: 2 }), materia({ creditos: 4, estado: 'CANCELADA', nota: null })] });
    assert.deepEqual(t, { aprobados: 3, cursados: 4, pct: 75 });
  });
  test('sin materias cerradas no hay porcentaje', () => {
    assert.equal(M.tasaAprobacion({ materias: [] }).pct, null);
  });
});

describe('destacados', () => {
  test('mejor semestre, mejor nota, cincos y canceladas', () => {
    const h = { materias: [materia({ nombre: 'Algo', nota: 4.1 }), materia({ nombre: 'Top', nota: 5, periodo: { anio: 2024, num: 2 } }), materia({ estado: 'CANCELADA', nota: null })] };
    const d = M.destacados(M.semestres(h), h);
    assert.equal(d.mejorSemestre.etiqueta, '2024-2S');
    assert.deepEqual(d.mejorNota, { nombre: 'Top', nota: 5 });
    assert.equal(d.cincos, 1);
    assert.equal(d.canceladas, 1);
  });
  test('sin notas no hay destacados', () => {
    const d = M.destacados([], { materias: [] });
    assert.equal(d.mejorSemestre, null);
    assert.equal(d.mejorNota, null);
  });
});

describe('composición por tipología', () => {
  test('una fila por tipología con datos, con porcentajes', () => {
    const c = M.composicion(historia.resumen, LECTOR.TIPOLOGIAS);
    const fo = c.find((x) => x.clave === 'FUND. OBLIGATORIA');
    assert.equal(fo.exigidos, 27);
    assert.equal(Math.round(fo.pctAprobado), Math.round((fo.aprobados / 27) * 100));
    assert.ok(c.every((x) => x.pctAprobado + x.pctInscrito <= 100));
  });
  test('sin resumen, lista vacía', () => {
    assert.deepEqual(M.composicion({}, LECTOR.TIPOLOGIAS), []);
  });
});

describe('logros por semestre', () => {
  test('historiaHasta corta por periodo y quita los totales oficiales', () => {
    const h = M.historiaHasta(historia, 20241);
    assert.ok(h.materias.every((m) => m.periodo.anio * 10 + m.periodo.num <= 20241));
    assert.deepEqual(h.resumen, {});
    assert.equal(h.papa, null);
  });
  test('fecha cada logro en el primer semestre cerrado en que se cumple', () => {
    const evaluar = (h) => new Set(h.materias.some((m) => m.nota === 5) ? ['cinco'] : []);
    const fechas = M.fecharLogros(M.semestres(historia), historia, evaluar);
    assert.equal(fechas.get('cinco'), '2023-2S');
    assert.equal(fechas.has('otro'), false);
  });
});

describe('vitrina y colección', () => {
  const v = (id, o = {}) => ({ id, ok: true, categoria: 'bronce', puntos: 10, pct: null, progreso: null, ...o });
  const vistas = [v('a'), v('b', { categoria: 'oro' }), v('c', { categoria: 'mitico' }), v('d', { ok: false, progreso: { pct: 80 } }), v('e', { categoria: 'plata', puntos: 30 })];
  test('sin fijados muestra los 3 más raros', () => {
    assert.deepEqual(M.vitrina(vistas, []).map((x) => x.id), ['c', 'b', 'e']);
  });
  test('con datos de la comunidad gana el de menor porcentaje', () => {
    const r = M.vitrina([v('a', { pct: 50 }), v('b', { pct: 2 }), v('c', { pct: 20 })], []);
    assert.deepEqual(r.map((x) => x.id), ['b', 'c', 'a']);
  });
  test('los fijados van primero y solo si están desbloqueados', () => {
    assert.deepEqual(M.vitrina(vistas, ['a', 'd']).map((x) => x.id), ['a', 'c', 'b']);
  });
  test('alternarFijado agrega, quita y respeta el máximo sin mutar', () => {
    const base = ['a', 'b'];
    assert.deepEqual(M.alternarFijado(base, 'c'), ['a', 'b', 'c']);
    assert.deepEqual(M.alternarFijado(base, 'a'), ['b']);
    assert.deepEqual(M.alternarFijado(['a', 'b', 'c'], 'd'), ['a', 'b', 'c']);
    assert.deepEqual(base, ['a', 'b']);
  });
  test('colección por rareza, de la más alta a la más baja', () => {
    const c = M.coleccion(vistas);
    assert.deepEqual(c.map((x) => x.categoria), ['mitico', 'oro', 'plata', 'bronce']);
    assert.deepEqual(c.at(-1), { categoria: 'bronce', total: 2, listos: 1 });
  });
  test('próximos: bloqueados con progreso, el más cercano primero', () => {
    const p = M.proximos([v('x', { ok: false, progreso: { pct: 20 } }), v('y', { ok: false, progreso: { pct: 90 } }), v('z', { ok: false, progreso: { pct: 100 } }), v('w')]);
    assert.deepEqual(p.map((x) => x.id), ['y', 'x']);
  });
});
