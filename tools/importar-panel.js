#!/usr/bin/env node
/* Pasa a los archivos de public/data lo que se había publicado desde el panel de administración
   (tabla «contenido» de Supabase), para que desde ahora Keystatic sea la única fuente.
   Uso: SUPABASE_URL=… SUPABASE_ANON_KEY=… node tools/importar-panel.js   (lee la tabla con la clave pública) */
const fs = require('fs');
const path = require('path');

const DATA = path.resolve(__dirname, '..', 'public', 'data');
const leer = (r) => JSON.parse(fs.readFileSync(path.join(DATA, r + '.json'), 'utf8'));
const escribir = (r, d) => fs.writeFileSync(path.join(DATA, r + '.json'), JSON.stringify(d, null, 2) + '\n');

(async () => {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = process.env;
  if (!url || !key) throw new Error('Faltan SUPABASE_URL y SUPABASE_ANON_KEY');
  const r = await fetch(`${url}/rest/v1/contenido?select=ruta,seccion,datos`, { headers: { apikey: key } });
  if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
  const filas = await r.json();
  console.log(`Filas publicadas desde el panel: ${filas.length}`);
  const de = (ruta, seccion) => filas.find((f) => f.ruta === ruta && f.seccion === seccion)?.datos;

  // Malla: primero materias agregadas/eliminadas, luego prerrequisitos y grupos de WhatsApp
  const crudo = leer('malla/asignaturas');
  let asig = Array.isArray(crudo) ? crudo : crudo.asignaturas;
  const mat = de('malla/asignaturas', 'materias') || { agregadas: [], eliminadas: [] };
  const quitadas = new Set((mat.eliminadas || []).map((e) => e.codigo));
  asig = asig.filter((a) => !quitadas.has(a.codigo))
    .concat((mat.agregadas || []).filter((n) => !asig.some((a) => a.codigo === n.codigo)));
  const pre = de('malla/asignaturas', 'prerrequisitos') || {};
  const wpp = de('malla/asignaturas', 'whatsapp') || {};
  for (const a of asig) {
    if (a.codigo in pre) a.prerrequisitos = pre[a.codigo];
    if (a.codigo in wpp) { if (wpp[a.codigo]) a.whatsapp = wpp[a.codigo]; else delete a.whatsapp; }
    a.prerrequisitos = (a.prerrequisitos || []).filter((p) => !quitadas.has(p));
  }
  escribir('malla/asignaturas', Array.isArray(crudo) ? asig : { ...crudo, asignaturas: asig });

  // Plan por semestres: sin las eliminadas y con las obligatorias nuevas en su semestre
  const plan = leer('malla/plan');
  for (const s of plan) {
    for (const i of s.items.filter((x) => x.tipo === 'asignatura' && quitadas.has(x.codigo))) {
      s.creditos -= mat.eliminadas.find((e) => e.codigo === i.codigo)?.creditos || 0;
    }
    s.items = s.items.filter((x) => !(x.tipo === 'asignatura' && quitadas.has(x.codigo)));
  }
  for (const n of mat.agregadas || []) {
    const s = n.obligatoria && plan.find((x) => x.semestre === n.semestre);
    if (s && !s.items.some((x) => x.codigo === n.codigo)) { s.items.push({ tipo: 'asignatura', codigo: n.codigo }); s.creditos += n.creditos; }
  }
  escribir('malla/plan', plan);

  // Calendario académico
  const cal = de('info', 'calendario');
  if (cal) {
    const info = leer('info');
    info.guias.find((g) => g.id === 'calendario-academico').calendario = cal;
    escribir('info', info);
  }

  // Convenios editados completos
  for (const f of filas.filter((x) => /^convenios\/[a-z0-9-]+$/.test(x.ruta) && x.seccion === 'documento')) {
    escribir(f.ruta, f.datos);
  }
  console.log('Importado:', filas.map((f) => `${f.ruta}#${f.seccion}`).join(', ') || 'nada');
})().catch((e) => { console.error(e.message); process.exit(1); });
