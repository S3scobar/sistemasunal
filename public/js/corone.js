/* =============================================================
   ¿CORONÉ? · ¿cuánto necesito en lo que falta para ganar la materia?
   necesitas = (nota mínima − 0.05 − Σ nota·peso) / peso restante
   La definitiva se aproxima a un decimal (2.95 → 3.0), por eso basta con llegar a la mínima menos 0.05.
   El resultado se redondea hacia arriba a un decimal para no quedarse corto.
   Las notas se guardan solo en este navegador (localStorage).
   ============================================================= */
(() => {
  const $ = (s) => document.querySelector(s);
  const CLAVE = 'sistemasunal.corone';
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const filas = $('#corone-filas');
  const salida = $('#corone-salida');

  /* ---------- Pingüino propio en pixel art (16 × 18). Cada letra es un color. ---------- */
  const COLORES = { K: '#0b1f3f', k: '#16305c', W: '#f4f8ff', E: '#061328', e: '#ffffff', A: '#ff8a3d', S: '#2fa8ff', s: '#8fd2ff', F: '#ff8a3d' };
  const BASE = [
    '......KKKK......',
    '....KKKKKKKK....',
    '...KKKKKKKKKK...',
    '...KKWWKKWWKK...',
    '..KKWEeKKEeWKK..',
    '..KKWWWAAWWWKK..',
    '..KKKWWAAWWKKK..',
    '..SSSSSSSSSSSS..',
    '.KKSsWWWWWWWWKK.',
    '.KKKSWWWWWWWWKK.',
    'KK.KWWWWWWWWK.KK',
    'K..KWWWWWWWWK..K',
    '...KWWWWWWWWK...',
    '...KkWWWWWWkK...',
    '....KKKKKKKK....',
    '...FFF....FFF...',
  ];
  // Accesorios según el resultado (se dibujan encima)
  const EXTRAS = {
    gafas: { color: { G: '#020812', g: '#8fd2ff' }, filas: { 4: '...GGgG.GGgG....', 3: '...GGGGGGGGGG...' } },
    banda: { color: { R: '#ff4d6d', r: '#ffb3c1' }, filas: { 1: '...RRRRRRRRRR...', 2: '..rRRRRRRRRRRr..' } },
    gorro: { color: { P: '#f7b61a', p: '#2fa8ff' }, filas: { '-2': '.......P........', '-1': '......pPp.......', 0: '.....PPpPP......' } },
    sudor: { color: { D: '#8fd2ff' }, filas: { 2: '.............D..', 3: '..............D.' } },
    lagrima: { color: { T: '#8fd2ff' }, filas: { 5: '....T...........', 6: '....T...........' } },
  };

  function dibujarPinguino(accesorio) {
    const svg = $('#corone-pinguino');
    const capas = [];
    const pintar = (fila, y, colores, clase = '') => [...fila].forEach((c, x) => {
      if (colores[c]) capas.push(`<rect class="${clase}" x="${x}" y="${y + 2}" width="1.02" height="1.02" fill="${colores[c]}"/>`);
    });
    BASE.forEach((f, y) => pintar(f, y, COLORES));
    const extra = EXTRAS[accesorio];
    if (extra) {
      capas.push(`<g class="corone__accesorio corone__accesorio--${accesorio}">`);
      Object.entries(extra.filas).forEach(([y, f]) => pintar(f, Number(y), extra.color));
      capas.push('</g>');
    }
    svg.setAttribute('viewBox', '0 0 16 20');
    svg.innerHTML = capas.join('');
  }

  /* ---------- Filas ---------- */
  const leerNumero = (v) => {
    const t = String(v ?? '').trim().replace(',', '.');
    return t === '' ? null : Number(t);
  };

  function fila(pct = '', nota = '') {
    const li = document.createElement('li');
    li.className = 'corone__fila';
    li.innerHTML = `
      <span class="corone__num" aria-hidden="true"></span>
      <label class="corone__campo corone__campo--pct"><span class="corone__visualmente-oculto">Porcentaje</span>
        <input type="text" inputmode="decimal" autocomplete="off" placeholder="20" data-pct value="${pct}"><b aria-hidden="true">%</b></label>
      <label class="corone__campo"><span class="corone__visualmente-oculto">Nota</span>
        <input type="text" inputmode="decimal" autocomplete="off" placeholder="4.0" data-nota value="${nota}"></label>
      <button class="corone__quitar" type="button" aria-label="Quitar esta nota">×</button>`;
    return li;
  }

  function numerar() {
    [...filas.children].forEach((li, i) => {
      li.querySelector('.corone__num').textContent = String(i + 1).padStart(2, '0');
      li.querySelectorAll('input').forEach((inp) => inp.setAttribute('aria-label', `${inp.dataset.pct !== undefined ? 'Porcentaje' : 'Nota'} de la evaluación ${i + 1}`));
    });
  }

  function datos() {
    return [...filas.children].map((li) => ({
      li, pct: leerNumero(li.querySelector('[data-pct]').value), nota: leerNumero(li.querySelector('[data-nota]').value),
    }));
  }

  /* ---------- Cálculo en vivo ---------- */
  function calcular() {
    const lista = datos();
    let peso = 0; let acumulado = 0; let error = '';
    lista.forEach(({ li, pct, nota }) => {
      const malPct = pct !== null && (!Number.isFinite(pct) || pct <= 0 || pct > 100);
      const malNota = nota !== null && (!Number.isFinite(nota) || nota < 0 || nota > 5);
      li.querySelector('[data-pct]').toggleAttribute('aria-invalid', malPct);
      li.querySelector('[data-nota]').toggleAttribute('aria-invalid', malNota);
      if (malPct) error ||= 'Cada porcentaje debe estar entre 1 y 100.';
      if (malNota) error ||= 'Las notas van de 0.0 a 5.0.';
      if (!malPct && !malNota && pct !== null && nota !== null) { peso += pct; acumulado += nota * pct / 100; }
    });
    if (peso > 100.0001) error ||= `Los porcentajes suman ${redondear(peso, 1)} %: no pueden pasar de 100 %.`;
    const minima = leerNumero($('#corone-minima').value);
    const malMinima = minima === null || !Number.isFinite(minima) || minima <= 0 || minima > 5;
    $('#corone-minima').toggleAttribute('aria-invalid', malMinima);
    if (malMinima) error ||= 'La nota para ganar debe estar entre 0.1 y 5.0.';

    $('#corone-evaluado').textContent = `${redondear(peso, 1)} %`;
    $('#corone-acumulado').textContent = acumulado.toFixed(2);
    $('#corone-falta').textContent = `${redondear(Math.max(0, 100 - peso), 1)} %`;
    $('#corone-medidor').style.transform = `scaleX(${Math.min(peso, 100) / 100})`;
    guardar();
    return { peso, acumulado, minima, error };
  }

  const redondear = (n, d) => Number(n.toFixed(d)).toLocaleString('es-CO', { maximumFractionDigits: d });
  const arriba = (n) => Math.ceil(n * 10 - 1e-9) / 10;   // 1.02 → 1.1 (nunca te deja corto)

  /* ---------- Resultado ---------- */
  // La definitiva se aproxima a un decimal: 2.95 cuenta como 3.0
  const aproximar = (n) => Math.round(n * 10 + 1e-9) / 10;
  const umbral = (minima) => minima - 0.05;

  function resultado({ peso, acumulado, minima }) {
    const falta = 100 - peso;
    if (falta < 0.0001) {
      const final = aproximar(acumulado);
      return final >= minima - 1e-9
        ? { estado: 'fiesta', accesorio: 'gorro', nota: `Final: ${final.toFixed(1)}`, texto: `¡Coronaste! Ya tienes el 100 % evaluado: ${acumulado.toFixed(2)} se aproxima a ${final.toFixed(1)}.` }
        : { estado: 'triste', accesorio: 'lagrima', nota: `Final: ${final.toFixed(1)}`, texto: `Con todo evaluado (${acumulado.toFixed(2)}) quedas por debajo de ${minima.toFixed(1)}. Habla con tu docente sobre tus opciones.` };
    }
    const exacta = (umbral(minima) - acumulado) / (falta / 100);
    const n = arriba(exacta);
    const enFalta = `en el ${redondear(falta, 1)} % que falta`;
  const queda = `Te queda el ${redondear(falta, 1)} %.`;
    if (n <= 0) return { estado: 'fiesta', accesorio: 'gorro', nota: '¡Ya coronaste!', texto: `Aunque saques 0.0 ${enFalta}, pasas. Igual preséntate: suma.` };
    if (n <= 2) return { estado: 'esfuerzo', accesorio: 'sudor', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Un último esfuerzo y coronas: no lo dejes ir.` };
    if (n < 4) return { estado: 'crack', accesorio: 'gafas', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Ese reto no es nada para ti.` };
    if (n <= 5) return { estado: 'leyenda', accesorio: 'banda', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Modo leyenda activado: toca darlo todo.` };
    return { estado: 'triste', accesorio: 'lagrima', nota: `Necesitarías ${n.toFixed(1)}`, texto: `Ni con 5.0 ${enFalta} alcanza. Habla con tu docente o revisa las fechas de cancelación.` };
  }

  // La consola «ejecuta» el cálculo antes de que hable el pingüino
  function lineasConsola(d, r) {
    const terminos = datos().filter((x) => x.pct && x.nota !== null).map((x) => `${x.nota.toFixed(1)}×${+(x.pct / 100).toFixed(3)}`);
    return [
      `<span class="corone__prompt">$</span> python3 corone.py`,
      `<span class="c-gris">#</span> acumulado = ${terminos.join(' + ') || '0'}`,
      `<span class="c-gris"># ${(d.minima - 0.05).toFixed(2)} ya se aproxima a ${d.minima.toFixed(1)}</span>`,
      `<span class="c-azul">acumulado</span> = <span class="c-num">${d.acumulado.toFixed(2)}</span>  <span class="c-gris"># ${redondear(d.peso, 1)} % evaluado</span>`,
      100 - d.peso > 0.0001
        ? `<span class="c-azul">necesitas</span> = (${(d.minima - 0.05).toFixed(2)} − ${d.acumulado.toFixed(2)}) / ${+((100 - d.peso) / 100).toFixed(3)}`
        : `<span class="c-azul">final</span> = round(<span class="c-num">${d.acumulado.toFixed(2)}</span>, 1)`,
      `<span class="c-ok">&gt;&gt;&gt; ${r.nota}</span>`,
    ];
  }

  let corriendo = 0;
  async function ejecutar(e) {
    e?.preventDefault();
    const d = calcular();
    const err = $('#corone-error');
    if (!d.error && d.peso === 0) d.error = 'Agrega al menos una nota con su porcentaje.';
    err.hidden = !d.error;
    err.textContent = d.error || '';
    if (d.error) { filas.querySelector('[aria-invalid]')?.focus(); return; }

    const r = resultado(d);
    const turno = ++corriendo;
    salida.dataset.estado = 'calculando';
    salida.dataset.ani = '';
    $('#corone-globo').classList.remove('is-visible');
    const consola = $('#corone-consola');
    const lineas = lineasConsola(d, r);
    consola.innerHTML = '';
    for (const l of lineas) {
      if (turno !== corriendo) return;
      consola.innerHTML += `${l}\n`;
      if (!reducir) await new Promise((ok) => setTimeout(ok, 160));
    }
    dibujarPinguino(r.accesorio);
    $('#corone-nota').textContent = r.nota;
    $('#corone-texto').textContent = r.texto;
    salida.dataset.estado = r.estado;
    void salida.offsetWidth;            // reinicia las animaciones CSS si se calcula dos veces seguidas
    salida.dataset.ani = 'on';
    $('#corone-globo').classList.add('is-visible');
    lluvia(r.estado);
    if (matchMedia('(max-width: 900px)').matches) salida.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'center' });
  }

  // Partículas: bits que caen (fiesta), chispas que suben (leyenda), ráfaga de carga (esfuerzo)
  function lluvia(estado) {
    const caja = $('#corone-chispas');
    caja.innerHTML = '';
    if (reducir || !['fiesta', 'leyenda', 'esfuerzo', 'crack'].includes(estado)) return;
    const simbolos = { fiesta: ['1', '0', '★', '{ }'], leyenda: ['▲', '◆', '⚡', '▲'], esfuerzo: ['+1', '↑', '+1', '>>'], crack: ['✓', '</>', '✓', ';'] }[estado];
    for (let i = 0; i < 18; i++) {
      const s = document.createElement('span');
      s.textContent = simbolos[i % simbolos.length];
      s.style.setProperty('--x', `${Math.random() * 100}%`);
      s.style.setProperty('--d', `${(Math.random() * 0.6).toFixed(2)}s`);
      s.style.setProperty('--r', `${Math.round(Math.random() * 60 - 30)}deg`);
      caja.append(s);
    }
  }

  /* ---------- Guardar en este navegador ---------- */
  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({
        minima: $('#corone-minima').value,
        filas: [...filas.children].map((li) => [li.querySelector('[data-pct]').value, li.querySelector('[data-nota]').value]),
      }));
    } catch { /* modo privado */ }
  }
  function cargar() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { /* nada */ }
    const lista = g?.filas?.length ? g.filas : [['', ''], ['', ''], ['', '']];
    lista.forEach(([p, n]) => filas.append(fila(p, n)));
    if (g?.minima) $('#corone-minima').value = g.minima;
    numerar();
    calcular();
  }

  /* ---------- Eventos ---------- */
  $('#corone-form').addEventListener('input', () => { calcular(); $('#corone-error').hidden = true; });
  $('#corone-form').addEventListener('submit', ejecutar);
  $('#corone-agregar').addEventListener('click', () => {
    const li = fila();
    filas.append(li);
    numerar();
    li.querySelector('[data-pct]').focus();
  });
  filas.addEventListener('click', (e) => {
    const b = e.target.closest('.corone__quitar');
    if (!b) return;
    const li = b.closest('li');
    if (filas.children.length === 1) { li.querySelectorAll('input').forEach((i) => { i.value = ''; }); }
    else { (li.nextElementSibling || li.previousElementSibling).querySelector('[data-pct]').focus(); li.remove(); }
    numerar();
    calcular();
  });
  // Enter en la nota de la última fila agrega otra (rápido con teclado)
  filas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-nota]') && e.target.closest('li') === filas.lastElementChild && e.target.value) {
      e.preventDefault();
      $('#corone-agregar').click();
    }
  });

  dibujarPinguino(null);
  cargar();
})();
