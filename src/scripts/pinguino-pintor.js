/* =============================================================
   Escena en pixel art: el pingüino de Unir PDF, con boina, pintando en un caballete
   a partir de una foto de referencia. Mismo lienzo de 40 × 22 píxeles que pinguino-dev.js.
   La referencia muestra el formato de origen y el cuadro se va llenando con el de destino:
     · 'a-pdf': copia la foto dentro de una hoja de PDF.
     · 'a-img': copia la hoja de PDF como una foto.
   Lo pintado sigue el avance real (avance(pct)); cada «tic» (150 ms) mueve el pincel.
   ============================================================= */
import { COLOR as BASE, PINGUINO, OJOS_CERRADOS } from './pinguino-dev.js';

const COLOR = {
  ...BASE,
  R: '#e63946', r: '#a4161a',                               // boina, chinche y franja del PDF
  H: '#c9a26b',                                             // mango del pincel
  p: '#e9d3a8',                                             // paleta
  c: '#e7edf4', x: '#cdd8e4',                               // lienzo en blanco (con trama de boceto)
  B: '#4fa6f0', b: '#8fd2ff', Y: '#ffd23f',                 // cielo y sol
  n: '#3d6b8c', w: '#f4f8ff', G: '#22a35f', g: '#3ee089',   // montaña, nieve y pasto
  L: '#9fb3c8',                                             // renglones de texto
};
const PX = 24, PY = 4;                                      // pingüino a la derecha, mirando al caballete
const LIENZO = { x: 13, y: 3, an: 11, al: 9 };              // área pintable del caballete
const FOTO = { x: 2, y: 7, an: 7, al: 5 };                  // área de la referencia

// Dibujos en coordenadas 0..1: devuelven la letra del color de cada píxel
function foto(u, v) {
  const sol = (u - 0.76) ** 2 + ((v - 0.24) * 0.9) ** 2 < 0.018;
  const cima = 0.32 + Math.abs(u - 0.38) * 1.1;             // montaña con pico en u = 0.38
  if (v > 0.8) return (Math.round(u * 10) + Math.round(v * 10)) % 3 ? 'G' : 'g';
  if (v > cima) return v < cima + 0.1 ? 'w' : 'n';
  if (sol) return 'Y';
  return v < 0.4 ? 'B' : 'b';
}
function hoja(u, v) {
  if (u < 0.08 || u > 0.92 || v < 0.06 || v > 0.94) return 'W';
  if (v < 0.2) return u < 0.38 ? 'R' : 'W';                 // etiqueta roja «PDF»
  if (v < 0.62) return u > 0.14 && u < 0.86 ? foto((u - 0.14) / 0.72, (v - 0.2) / 0.42) : 'W';
  const renglon = Math.floor((v - 0.62) * 18);
  if (renglon % 2) return 'W';
  return u < (renglon === 4 ? 0.6 : 0.86) ? 'L' : 'W';
}
const DIBUJOS = { 'a-pdf': { origen: foto, destino: hoja }, 'a-img': { origen: hoja, destino: foto } };

function fondo(px) {
  for (let x = 0; x < 40; x++) { px(x, 17, x % 7 === 3 ? 't' : 'D'); px(x, 18, 'd'); }
  // Atril pequeño con la referencia
  for (let y = 13; y <= 16; y++) { px(3, y, 'd'); px(7, y, 'd'); }
  for (let x = 1; x <= 9; x++) px(x, 13, 'D');
  for (let x = 1; x <= 9; x++) for (let y = 6; y <= 12; y++) if (x === 1 || x === 9 || y === 6 || y === 12) px(x, y, 't');
  px(5, 6, 'R');                                            // chinche
  // Caballete: mástil, patas y repisa
  px(18, 1, 'd');
  for (let y = 13; y <= 16; y++) px(18, y, 'd');
  [[15, 14], [14, 15], [13, 16], [21, 14], [22, 15], [23, 16]].forEach(([x, y]) => px(x, y, 'd'));
  for (let x = 12; x <= 24; x++) { px(x, 2, 't'); px(x, 12, 't'); px(x, 13, 'D'); }
  for (let y = 3; y <= 11; y++) { px(12, y, 't'); px(24, y, 't'); }
}
function pinguino(px, ojosCerrados) {
  PINGUINO.forEach((fila, y) => {
    const f = y === 4 && ojosCerrados ? OJOS_CERRADOS : fila;
    [...f].forEach((c, x) => { if (c !== '.') px(PX + x, PY + y, c); });
  });
  // Boina con su pitón
  for (let x = 29; x <= 35; x++) px(x, 3, x === 35 ? 'r' : 'R');
  for (let x = 30; x <= 34; x++) px(x, 2, 'R');
  px(32, 1, 'r');
}
// Paleta en la aleta derecha, con gotas de pintura
function paleta(px) {
  [[37, 12], [38, 12], [37, 13]].forEach(([x, y]) => px(x, y, 'K'));
  for (let x = 37; x <= 39; x++) for (let y = 14; y <= 15; y++) px(x, y, 'p');
  px(37, 14, 'R'); px(39, 14, 'B'); px(38, 15, 'Y'); px(39, 15, 'G');
}
// Aleta izquierda con el pincel: sube y baja siguiendo la fila que se está pintando
function pincel(px, fila, tic, color) {
  const y = Math.min(13, Math.max(7, fila + 2));
  const vaiven = tic % 2;
  px(26, y + 1, 'K'); px(25, y, 'K'); px(25, y + 1, 'K');
  px(24, y - 1, 'H'); px(23 - vaiven, y - 2, color);
}

export function crearEscenaPintor(svg) {
  svg.setAttribute('viewBox', '0 0 40 22');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const total = LIENZO.an * LIENZO.al;
  let dibujo = DIBUJOS['a-pdf'];
  let meta = 0;        // celdas que deberían estar pintadas según el avance real
  let pintadas = 0;    // celdas pintadas en pantalla (alcanza a la meta poco a poco)
  let tic = 0;
  let reloj = null;

  function dibujar() {
    const rects = [];
    const px = (x, y, c) => rects.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COLOR[c]}"/>`);
    fondo(px);
    for (let j = 0; j < FOTO.al; j++) for (let i = 0; i < FOTO.an; i++) {
      px(FOTO.x + i, FOTO.y + j, dibujo.origen((i + 0.5) / FOTO.an, (j + 0.5) / FOTO.al));
    }
    // El lienzo se pinta en filas de arriba abajo, como pinceladas
    for (let k = 0; k < total; k++) {
      const i = k % LIENZO.an, j = Math.floor(k / LIENZO.an);
      const c = k < pintadas ? dibujo.destino((i + 0.5) / LIENZO.an, (j + 0.5) / LIENZO.al) : ((i + j) % 4 ? 'c' : 'x');
      px(LIENZO.x + i, LIENZO.y + j, c);
    }
    const actual = Math.min(total - 1, pintadas);
    const fila = Math.floor(actual / LIENZO.an);
    const color = dibujo.destino(((actual % LIENZO.an) + 0.5) / LIENZO.an, (fila + 0.5) / LIENZO.al);
    // Mira la referencia cada tanto: parpadea como si comparara
    pinguino(px, tic % 14 === 6);
    paleta(px);
    pincel(px, LIENZO.y + fila, reducir ? 0 : tic, color);
    svg.innerHTML = rects.join('');
  }

  function paso() {
    tic++;
    if (pintadas < meta) pintadas = Math.min(meta, pintadas + Math.max(1, Math.ceil((meta - pintadas) * 0.25)));
    dibujar();
  }

  return {
    /** @param {'a-pdf'|'a-img'} modo */
    iniciar(modo) {
      dibujo = DIBUJOS[modo] || DIBUJOS['a-pdf'];
      tic = 0; meta = 0; pintadas = 0;
      dibujar();
      if (!reducir && !reloj) reloj = setInterval(paso, 150);
    },
    /** @param {number} pct de 0 a 100 */
    avance(pct) {
      meta = Math.round((Math.min(100, Math.max(0, pct)) / 100) * total);
      if (reducir) { pintadas = meta; dibujar(); }
    },
    detener() { clearInterval(reloj); reloj = null; },
  };
}
