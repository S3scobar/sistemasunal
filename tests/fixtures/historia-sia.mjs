/* Historia académica de EJEMPLO para las pruebas (datos inventados, no son de ningún estudiante).
   Usa asignaturas reales de la malla (data/malla) para que pase la misma verificación que una historia del SIA:
   mismos códigos, nombres y créditos, y un «Resumen de créditos» que cuadra con las filas. */
import { readFileSync } from 'node:fs';

const raiz = new URL('../../public/data/malla/', import.meta.url);
const asignaturas = JSON.parse(readFileSync(new URL('asignaturas.json', raiz), 'utf8'));

export const USUARIO_SIA = 'estudianteprueba';
export const CORREO = `${USUARIO_SIA}@unal.edu.co`;

const porCodigo = new Map(asignaturas.map((a) => [a.codigo, a]));
const tipologiaDe = (a) => (a.agrupacion === 'ciencias-basicas' ? 'FUND. OBLIGATORIA' : a.agrupacion === 'trabajo-grado' ? 'TRABAJO DE GRADO' : 'DISCIPLINAR OBLIGATORIA');
const NOTAS = [4.2, 3.8, 4.6, 3.5, 5.0, 4.0, 3.2, 4.4, 4.8, 3.9];

/* Cada semestre: [periodo, [[código, nota | null, estado]]]. Libre elección se escribe con su propio nombre. */
const LIBRE = (codigo, nombre, creditos) => ({ codigo, nombre, creditos, tipologia: 'LIBRE ELECCIÓN' });
const PLAN = [
  ['2023-1S', [['1000008-M'], ['3006906'], ['3010438'], [LIBRE('1000044-M', 'Inglés I', 3)]]],
  ['2023-2S', [['1000004-M'], ['1000003-M'], ['3010435'], [LIBRE('1000045-M', 'Inglés II', 3)]]],
  ['2024-1S', [['1000005-M'], ['1000019-M'], ['3007744'], ['3010426'], ['3010651', null, 'CANCELADA']]],
  ['2024-2S', [['3007741'], ['3007867', 2.4, 'REPROBADA'], ['3007853'], ['3007324'], [LIBRE('1000046-M', 'Inglés III', 3)]]],
  ['2025-1S', [['3007867', 4.1], ['3010651', 4.5], ['3007847'], ['3007865'], ['3007852']]],
  ['2025-2S', [['3007331'], ['3010476'], ['3011020'], ['3010440'], [LIBRE('1000047-M', 'Inglés IV', 3)]]],
  ['2026-1S', [['3010415', null, 'INSCRITA'], ['3010408', null, 'INSCRITA']]],
];

function filas() {
  let i = 0;
  const lista = [];
  for (const [periodo, materias] of PLAN) {
    for (const [ref, notaFija, estadoFijo] of materias) {
      const a = typeof ref === 'string' ? { ...porCodigo.get(ref), tipologia: tipologiaDe(porCodigo.get(ref)) } : ref;
      const estado = estadoFijo || 'APROBADA';
      const nota = estado === 'APROBADA' || estado === 'REPROBADA' ? (notaFija ?? NOTAS[i++ % NOTAS.length]) : null;
      lista.push({ ...a, periodo, estado, nota });
    }
  }
  return lista;
}

const EXIGIDOS = { 'FUND. OBLIGATORIA': 27, 'FUND. OPTATIVA': 16, 'DISCIPLINAR OBLIGATORIA': 57, 'DISCIPLINAR OPTATIVA': 22, 'TRABAJO DE GRADO': 6, 'LIBRE ELECCIÓN': 32 };

function resumen(lista) {
  const fila = (tipologia, exigidos) => {
    const propias = lista.filter((m) => !tipologia || m.tipologia === tipologia);
    const aprobadas = new Map();
    propias.filter((m) => m.estado === 'APROBADA').forEach((m) => aprobadas.set(m.codigo, m.creditos));
    const aprobados = [...aprobadas.values()].reduce((s, c) => s + c, 0);
    const inscritos = propias.filter((m) => m.estado === 'INSCRITA').reduce((s, m) => s + m.creditos, 0);
    const cursados = propias.filter((m) => m.estado === 'APROBADA' || m.estado === 'REPROBADA').reduce((s, m) => s + m.creditos, 0);
    return `${exigidos} ${aprobados} ${Math.max(0, exigidos - aprobados)} ${inscritos} ${cursados}`;
  };
  return [
    ...Object.entries(EXIGIDOS).map(([t, e]) => `${t} ${fila(t, e)}`),
    `TOTAL ${fila(null, 160)}`,
  ].join('\n');
}

/** Texto como el que se copia del SIA con Ctrl + A. */
export function historiaTexto() {
  const lista = filas();
  const cuerpo = lista.map((m) => `${m.nombre}\n(${m.codigo}) ${m.creditos} ${m.tipologia} ${m.periodo} Ordinaria${m.nota !== null ? ` ${m.nota.toFixed(1)}` : ''} ${m.estado}`).join('\n');
  return [
    'Portal de Servicios Académicos',
    USUARIO_SIA,
    'Historia Académica',
    '3534 INGENIERÍA DE SISTEMAS E INFORMÁTICA',
    'Facultad: FACULTAD DE MINAS',
    'Nombre: ESTUDIANTE DE PRUEBA',
    '4.15 (Acumulado) Pregrado - P.A.P.A',
    '4.15 (Acumulado) Pregrado - Promedio',
    'Asignatura\tCréditos\tTipo\tPeriodo\tModalidad\tCALIFICACIÓN',
    cuerpo,
    'Resumen de créditos',
    resumen(lista),
  ].join('\n');
}
