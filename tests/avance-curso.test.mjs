/* Pruebas del semestre en curso (public/js/avance-curso.js). Se corren con «npm test». */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const LECTOR = require('../public/js/avance-lector.js');
const C = require('../public/js/avance-curso.js');
const M = require('../public/js/avance-metricas.js');

const malla = (n) => JSON.parse(readFileSync(new URL(`../public/data/malla/${n}.json`, import.meta.url), 'utf8'));
const catalogo = LECTOR.construirCatalogo(malla('asignaturas'), malla('componentes'), malla('verificacion'));
const periodo = { anio: 2026, num: 2 };
const historia = {
  materias: [{ nombre: 'Cálculo', codigo: '1000004-M', creditos: 4, tipologia: 'FUND. OBLIGATORIA', periodo: { anio: 2026, num: 1 }, modalidad: 'Ordinaria', nota: 4, estado: 'APROBADA' }],
  resumen: { TOTAL: { exigidos: 160, aprobados: 4, inscritos: 10, pendientes: 156 } },
  papa: 4, promedio: 4,
};

describe('semestre en curso', () => {
  test('lo guardado de otro periodo se descarta', () => {
    const g = { periodo: 20262, materias: [{ codigo: 'LE', creditos: 3, nota: null }] };
    assert.equal(C.limpiar(g, 20262).length, 1);
    assert.deepEqual(C.limpiar(g, 20271), []);
    assert.deepEqual(C.limpiar({ periodo: 20262, materias: [{ codigo: '<x>', creditos: 3 }] }, 20262), []);
  });

  test('notas: 0 a 5 con coma o punto', () => {
    assert.equal(C.leerNota('3,46'), 3.5);
    assert.equal(C.leerNota('5.1'), null);
    assert.equal(C.leerNota(''), null);
  });

  test('las opciones excluyen aprobadas y ya elegidas', () => {
    const op = C.opciones(catalogo, historia, [{ codigo: '1000008-M' }]);
    assert.ok(!op.some((o) => o.codigo === '1000004-M' || o.codigo === '1000008-M'));
    assert.ok(op.length > 20);
  });

  test('notas mueven PAPA, créditos y proyección sin tocar la historia original', () => {
    const elegidas = [{ codigo: '1000008-M', creditos: 4, nota: 5 }, { codigo: 'LE', creditos: 3, nota: 2 }, { codigo: 'LE', creditos: 3, nota: null }];
    const v = C.aplicar(historia, elegidas, catalogo, periodo);
    assert.equal(historia.materias.length, 1);
    assert.equal(v.papa, Math.round(((4 * 4 + 5 * 4 + 2 * 3) / 11) * 100) / 100);
    assert.equal(v.resumen.TOTAL.aprobados, 8);
    assert.equal(v.resumen.TOTAL.inscritos, 3);
    assert.equal(v.materias.find((m) => m.codigo === '1000008-M').tipologia, 'FUND. OBLIGATORIA');
    const s = M.semestres(v).at(-1);
    assert.equal(s.estado, 'curso');
    assert.equal(s.aprobados, 4);
    assert.equal(s.reprobados, 3);
    const avance = LECTOR.calcularAvance(v);
    assert.equal(avance.proyeccion[0].tipo, 'curso');
  });

  test('si todo tiene nota, el semestre sigue en la curva para poder editarlo', () => {
    const v = C.aplicar(historia, [{ codigo: 'LE', creditos: 10, nota: 4 }], catalogo, periodo);
    assert.equal(v.resumen.TOTAL.inscritos, 0);
    const avance = LECTOR.calcularAvance(v);
    assert.equal(avance.proyeccion[0].tipo, 'curso');
    assert.equal(avance.semestresCursados, 1);
  });

  test('la curva no sube los semestres cerrados con lo aprobado a mano: eso va en el punto «en curso»', () => {
    const v = C.aplicar(historia, [{ codigo: 'LE', creditos: 10, nota: 4 }], catalogo, periodo);
    const curva = M.curva(M.semestres(v), LECTOR.calcularAvance(v));
    const por = (e) => curva.puntos.find((p) => p.etiqueta === e);
    assert.equal(por('2026-1S').acumulado, 4);
    assert.equal(por('2026-2S').tipo, 'curso');
    assert.equal(por('2026-2S').acumulado, 14);
  });
});
