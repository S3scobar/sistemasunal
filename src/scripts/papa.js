/* =============================================================
   CALCULADORA DE PAPA · se mueve desde Información (misma fórmula).
     PAPA nuevo = (PAPA actual × créditos acumulados + Σ crédito × nota) ÷ (créditos acumulados + créditos del semestre)
     PAPPI del periodo = Σ crédito × nota ÷ créditos del semestre
   Todo ocurre en el navegador; no se guarda nada. Los valores iniciales son un ejemplo.
   ============================================================= */
const EJEMPLO = () => ({
  papaActual: 3.85,
  creditosAcumulados: 40,
  materias: [
    { nombre: 'Programación Orientada a Objetos', creditos: 4, nota: 4.2 },
    { nombre: 'Estructuras de Datos', creditos: 3, nota: 4.0 },
    { nombre: 'Cálculo Integral', creditos: 4, nota: 3.5 },
    { nombre: 'Física de Oscilaciones y Ondas', creditos: 4, nota: 3.8 },
  ],
});
const MAX_MATERIAS = 20;

const $ = (s) => document.querySelector(s);
const inPapa = $('#papa-actual');
const inCreditos = $('#papa-creditos');
const lista = $('#papa-lista');
const btnAgregar = $('#papa-agregar');
const btnReset = $('#papa-reset');
const el = {
  papa: $('#papa-res'), diff: $('#papa-diff'), pappi: $('#papa-pappi'), cSem: $('#papa-csem'),
  cTot: $('#papa-ctot'), cupo: $('#papa-cupo'), diag: $('#papa-diag'),
};

let estado = EJEMPLO();

const acotar = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));

export function calcular(e) {
  const papaPrevio = acotar(e.papaActual, 0, 5);
  const credsPrevios = acotar(e.creditosAcumulados, 0, Infinity);
  let puntos = 0, credsSem = 0;
  for (const m of e.materias) {
    const c = acotar(m.creditos, 0, Infinity);
    puntos += c * acotar(m.nota, 0, 5);
    credsSem += c;
  }
  const credsTot = credsPrevios + credsSem;
  const nuevo = credsTot > 0 ? (papaPrevio * credsPrevios + puntos) / credsTot : 0;
  return {
    nuevo: Number(nuevo.toFixed(2)),
    pappi: Number((credsSem > 0 ? puntos / credsSem : 0).toFixed(2)),
    credsSem, credsTot,
    diff: Number((nuevo - papaPrevio).toFixed(2)),
  };
}

function diagnostico(p) {
  if (p >= 4.2) return 'Excelente rendimiento. Un promedio alto te acerca al estímulo por mejores promedios (depende del ranking de tu programa, no de un PAPA fijo).';
  if (p >= 3.8) return 'Muy buen promedio. Mantienes una trayectoria académica sólida y competitiva.';
  if (p >= 3.2) return 'Zona segura de permanencia. Mantén el ritmo en las materias clave.';
  if (p >= 3.0) return 'Alerta académica: te encuentras cerca del límite de 3.00. Prioriza tus materias con mayor número de créditos.';
  return 'Riesgo de pérdida de cupo: el P.A.P.A. proyectado está por debajo del mínimo de 3.00.';
}

function pintarResultado() {
  const r = calcular(estado);
  el.papa.textContent = r.nuevo.toFixed(2);
  el.diff.textContent = r.diff > 0 ? `+${r.diff.toFixed(2)} ▲` : r.diff < 0 ? `${r.diff.toFixed(2)} ▼` : '0.00 =';
  el.diff.dataset.tono = r.diff > 0 ? 'sube' : r.diff < 0 ? 'baja' : 'igual';
  el.pappi.textContent = r.pappi.toFixed(2);
  el.cSem.textContent = String(r.credsSem);
  el.cTot.textContent = String(r.credsTot);
  const activo = r.nuevo >= 3.0;
  el.cupo.textContent = activo ? 'Activo' : 'Riesgo';
  el.cupo.dataset.tono = activo ? 'ok' : 'mal';
  el.diag.textContent = diagnostico(r.nuevo);
}

function campo(clase, etiqueta, atributos, valor) {
  const l = document.createElement('label');
  l.className = `papa__celda papa__celda--${clase}`;
  const t = document.createElement('span'); t.textContent = etiqueta;
  const i = document.createElement('input');
  Object.entries(atributos).forEach(([k, v]) => i.setAttribute(k, v));
  i.className = `papa__${clase}`;
  i.value = valor;              // .value, nunca innerHTML: el nombre lo escribe el usuario
  l.append(t, i);
  return l;
}

function pintarLista() {
  lista.replaceChildren(...estado.materias.map((m, idx) => {
    const fila = document.createElement('li');
    fila.className = 'papa__fila';
    fila.dataset.i = idx;
    const borrar = document.createElement('button');
    borrar.type = 'button'; borrar.className = 'papa__quitar'; borrar.textContent = '×';
    borrar.setAttribute('aria-label', `Quitar ${m.nombre || 'asignatura'}`);
    fila.append(
      campo('nombre', 'Asignatura', { type: 'text', maxlength: 60, placeholder: 'Nombre de la asignatura', autocomplete: 'off' }, m.nombre),
      campo('creditos', 'Créditos', { type: 'number', inputmode: 'numeric', min: 1, max: 8, step: 1 }, m.creditos),
      campo('nota', 'Nota', { type: 'number', inputmode: 'decimal', min: 0, max: 5, step: 0.1 }, m.nota),
      borrar,
    );
    return fila;
  }));
  btnAgregar.disabled = estado.materias.length >= MAX_MATERIAS;
}

lista.addEventListener('input', (e) => {
  const fila = e.target.closest('.papa__fila');
  if (!fila) return;
  const m = estado.materias[Number(fila.dataset.i)];
  if (!m) return;
  m.nombre = fila.querySelector('.papa__nombre').value;
  m.creditos = parseFloat(fila.querySelector('.papa__creditos').value) || 0;
  m.nota = parseFloat(fila.querySelector('.papa__nota').value) || 0;
  pintarResultado();           // sin repintar la lista: el cursor no se pierde
});
lista.addEventListener('click', (e) => {
  const b = e.target.closest('.papa__quitar');
  if (!b) return;
  const i = Number(b.closest('.papa__fila').dataset.i);
  estado.materias.splice(i, 1);
  pintarLista(); pintarResultado();
  (lista.children[Math.min(i, lista.children.length - 1)]?.querySelector('input') || btnAgregar).focus();
});
btnAgregar.addEventListener('click', () => {
  if (estado.materias.length >= MAX_MATERIAS) return;
  estado.materias.push({ nombre: `Nueva asignatura ${estado.materias.length + 1}`, creditos: 3, nota: 3.5 });
  pintarLista(); pintarResultado();
  const nueva = lista.lastElementChild.querySelector('.papa__nombre');
  nueva.focus(); nueva.select();
});
btnReset.addEventListener('click', () => {
  estado = EJEMPLO();
  inPapa.value = estado.papaActual; inCreditos.value = estado.creditosAcumulados;
  pintarLista(); pintarResultado();
});
inPapa.addEventListener('input', () => { estado.papaActual = parseFloat(inPapa.value) || 0; pintarResultado(); });
inCreditos.addEventListener('input', () => { estado.creditosAcumulados = parseInt(inCreditos.value, 10) || 0; pintarResultado(); });

inPapa.value = estado.papaActual;
inCreditos.value = estado.creditosAcumulados;
pintarLista();
pintarResultado();
