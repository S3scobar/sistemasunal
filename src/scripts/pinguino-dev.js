/* =============================================================
   Escena en pixel art: el pingüino de ¿Coroné? programando en su computador y tomando café.
   Lienzo de 40 × 22 píxeles dibujado como rectángulos SVG. Cada «tic» (250 ms) cambia de cuadro:
   teclea 1,5 s (parpadea y el código sube en la pantalla) y luego toma un sorbo de café.
   ============================================================= */
export const COLOR = {
  K: '#0b1f3f', k: '#16305c', W: '#f4f8ff', E: '#061328', e: '#ffffff', A: '#ff8a3d', S: '#2fa8ff', s: '#8fd2ff',
  M: '#22344f', m: '#31496b', P: '#04101f',                 // monitor y pantalla
  D: '#6b4a2f', d: '#4a321f', t: '#8a6440',                 // escritorio
  G: '#9fb3c8', g: '#d8e4f0',                               // teclado
  T: '#f7b61a', U: '#c98a00', C: '#5a3620', V: '#d8e4f0',   // taza amarilla, café, vapor
};

// Pingüino (16 de ancho), mirando a la pantalla: pupilas a la izquierda
export const PINGUINO = [
  '......KKKK......',
  '....KKKKKKKK....',
  '...KKKKKKKKKK...',
  '...KKWWKKWWKK...',
  '..KKEeWKKEeWKK..',
  '..KKWWWAAWWWKK..',
  '..KKKWWAAWWKKK..',
  '..SSSSSSSSSSSS..',
  '.KKSsWWWWWWWWKK.',
  '.KKKSWWWWWWWWKK.',
  '..KKWWWWWWWWKK..',
  '..KKWWWWWWWWKK..',
  '..KKWWWWWWWWKK..',
  '..KKkWWWWWWkKK..',
];
export const OJOS_CERRADOS = '..KKKKKKKKKKKK..';
const PX = 21, PY = 3;              // dónde va el pingüino en la escena

// Escritorio, monitor y teclado (fijos)
function fondo(px) {
  for (let x = 0; x < 40; x++) { px(x, 17, x % 7 === 3 ? 't' : 'D'); px(x, 18, 'd'); }
  for (let y = 19; y < 22; y++) { px(2, y, 'd'); px(3, y, 'd'); px(36, y, 'd'); px(37, y, 'd'); }
  for (let x = 1; x <= 17; x++) for (let y = 2; y <= 12; y++) px(x, y, x === 1 || x === 17 || y === 2 || y === 12 ? 'M' : 'P');
  px(9, 12, 'm');                    // luz de encendido
  for (let y = 13; y <= 15; y++) { px(8, y, 'M'); px(9, y, 'm'); px(10, y, 'M'); }
  for (let x = 6; x <= 12; x++) px(x, 16, 'M');
}
function teclado(px) {
  for (let x = 22; x <= 34; x++) { px(x, 16, 'G'); if (x % 2 === 0) px(x, 15, 'g'); }
}
function pinguino(px, ojosCerrados) {
  PINGUINO.forEach((fila, y) => {
    const f = y === 4 && ojosCerrados ? OJOS_CERRADOS : fila;
    [...f].forEach((c, x) => { if (c !== '.') px(PX + x, PY + y, c); });
  });
}
// Aletas sobre el teclado: alternan arriba / abajo para «teclear»
function aletas(px, cuadro) {
  const izq = cuadro ? [[22, 12], [22, 13], [23, 14]] : [[22, 12], [22, 13], [22, 14], [23, 15]];
  const der = cuadro ? [[34, 12], [34, 13], [34, 14], [33, 15]] : [[34, 12], [34, 13], [33, 14]];
  [...izq, ...der].forEach(([x, y]) => px(x, y, 'K'));
}
function taza(px, x, y) {
  for (let i = 0; i < 3; i++) { px(x + i, y, i === 1 ? 'C' : 'T'); px(x + i, y + 1, 'T'); px(x + i, y + 2, 'U'); }
  px(x + 3, y + 1, 'U');
}
function vapor(px, x, y, fase) {
  const ondas = [[0, 0], [1, -1], [0, -2], [1, -3]];
  ondas.forEach(([dx, dy], i) => { if ((i + fase) % 4 !== 3) px(x + ((dx + fase) % 2), y + dy, 'V'); });
}
// Código en la pantalla: líneas de colores que suben
const COLORES_CODIGO = ['#2fa8ff', '#3ee089', '#ffd479', '#8fd2ff', '#ff8fa3'];
function pantalla(rects, lineas) {
  lineas.forEach((l, i) => {
    let x = 3 + l.sangria;
    l.trozos.forEach(([largo, color]) => {
      rects.push(`<rect x="${x}" y="${3.6 + i * 1.6}" width="${largo}" height=".9" fill="${color}"/>`);
      x += largo + 1;
    });
  });
}
function lineaNueva() {
  const trozos = [];
  let libre = 12 - (Math.random() < 0.4 ? 2 : 0);
  const sangria = 12 - libre;
  while (libre > 2 && trozos.length < 3) {
    const largo = 1 + Math.floor(Math.random() * Math.min(5, libre - 1));
    trozos.push([largo, COLORES_CODIGO[Math.floor(Math.random() * COLORES_CODIGO.length)]]);
    libre -= largo + 1;
  }
  return { sangria, trozos };
}

export function crearEscena(svg) {
  svg.setAttribute('viewBox', '0 0 40 22');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lineas = Array.from({ length: 5 }, lineaNueva);
  let tic = 0;
  let reloj = null;

  function dibujar() {
    const rects = [];
    const px = (x, y, c) => rects.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COLOR[c]}"/>`);
    const ciclo = tic % 11;                     // 6 tics tecleando (1,5 s) + 5 tomando café
    const sorbo = ciclo >= 6;
    fondo(px);
    pantalla(rects, lineas);
    pinguino(px, sorbo || ciclo === 3);         // ojos cerrados al tomar café y al parpadear
    teclado(px);
    if (sorbo) {
      // La aleta derecha lleva la taza al pico
      taza(px, 30, 9);
      [[34, 10], [34, 11], [33, 12], [34, 12]].forEach(([x, y]) => px(x, y, 'K'));
      [[22, 12], [22, 13], [23, 14]].forEach(([x, y]) => px(x, y, 'K'));
      vapor(px, 31, 7, tic % 4);
    } else {
      taza(px, 36, 14);
      vapor(px, 37, 12, tic % 4);
      aletas(px, tic % 2);
    }
    svg.innerHTML = rects.join('');
  }

  function paso() {
    tic++;
    if (tic % 11 < 6 && tic % 2 === 0) lineas = [...lineas.slice(1), lineaNueva()];
    dibujar();
  }

  return {
    iniciar() {
      tic = 0;
      dibujar();
      if (!reducir && !reloj) reloj = setInterval(paso, 250);
    },
    detener() { clearInterval(reloj); reloj = null; },
  };
}
