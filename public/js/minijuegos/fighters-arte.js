/* =============================================================
   SYSTEM FIGHTERS · arte de los peleadores
   Personajes propios en pixel art de juego de peleas: cada peleador tiene un esqueleto (pelvis, pecho,
   cabeza, manos y pies) y sus extremidades se calculan con cinemática inversa. Las partes se rellenan
   píxel a píxel con 4 tonos de luz (luz desde arriba y adelante), se les pone contorno y los
   detalles (ojos, logos, ladrillos…) se pintan encima. Las poses se mezclan cuadro a cuadro, así que
   los golpes y las patadas se mueven con suavidad.
   Todo se dibuja mirando a la derecha y se refleja si el peleador mira a la izquierda.
   ============================================================= */

const T = 140;                // lado del lienzo de cada peleador (píxeles de arte)
const OX = 70, OY = 132;      // dónde quedan los pies dentro de ese lienzo
const lienzo = document.createElement('canvas');
lienzo.width = T; lienzo.height = T;
const lctx = lienzo.getContext('2d');
const imagen = lctx.createImageData(T, T);
const grupo = new Int16Array(T * T);
const mat = new Uint8Array(T * T);
const tono = new Uint8Array(T * T);
const borde = new Uint8Array(T * T);
const directo = new Uint32Array(T * T);   // colores pintados encima (detalles); 0 = sin detalle

/* ---------- Colores: 4 tonos por material (luz cálida, sombra fría) y contorno ---------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  if (!s) return [l * 255, l * 255, l * 255].map(Math.round);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}
function tonos(hex) {
  const [h, s, l] = rgbHsl(hexRgb(hex));
  const hacia = (obj, k) => h + ((((obj - h) % 360) + 540) % 360 - 180) * k;   // gira el tono hacia obj
  return [
    hslRgb(hacia(55, 0.12), s + 0.04, l + 0.15),          // luz
    hexRgb(hex),                                          // base
    hslRgb(hacia(250, 0.1), s * 0.95, l - 0.13),          // sombra
    hslRgb(hacia(255, 0.16), s * 0.9, l - 0.24),          // sombra profunda
    hslRgb(hacia(255, 0.2), s * 0.75, Math.max(0.05, l - 0.38)), // contorno
  ];
}
const empaca = ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r;
const cacheTonos = new Map();
function paleta(c) {
  const clave = JSON.stringify(c);
  if (!cacheTonos.has(clave)) {
    const orden = ['piel', 'pelo', 'top', 'top2', 'pan', 'zap', 'guante', 'acc', 'extra'];
    cacheTonos.set(clave, orden.map((k) => tonos(c[k] || '#888888').map(empaca)));
  }
  return cacheTonos.get(clave);
}
const M = { piel: 0, pelo: 1, top: 2, top2: 3, pan: 4, zap: 5, guante: 6, acc: 7, extra: 8 };

/* ---------- Construcción de cada peleador ---------- */
const CUERPOS = {
  bit:      { alto: 1,    ancho: 1,    brazo: ['top', 'top', 'guante'] },
  root:     { alto: 1,    ancho: 0.96, brazo: ['top', 'top', 'guante'] },
  glitch:   { alto: 1,    ancho: 0.9,  brazo: ['piel', 'piel', 'guante'] },
  firewall: { alto: 1.03, ancho: 1.24, brazo: ['top2', 'guante', 'guante'] },
  cache:    { alto: 0.96, ancho: 0.84, brazo: ['top', 'top', 'guante'] },
  kernel:   { alto: 1.08, ancho: 1.06, brazo: ['top', 'top', 'guante'] },
};
export const COLORES = {
  bit:      { piel: '#e8b48a', pelo: '#5a3420', top: '#2f7de1', top2: '#1d4f9c', pan: '#3b5b8c', zap: '#eef3fa', guante: '#f2f2ee', acc: '#ffd23f', extra: '#262b36', ojo: '#14203a', proy: '#8fd2ff' },
  root:     { piel: '#a8693e', pelo: '#111111', top: '#1e6a3c', top2: '#123f24', pan: '#23272f', zap: '#2b303a', guante: '#171a20', acc: '#39ff88', extra: '#39ff88', ojo: '#39ff88', proy: '#39ff88' },
  glitch:   { piel: '#d0313d', pelo: '#1a1416', top: '#9e1f2b', top2: '#1a1416', pan: '#231a1d', zap: '#1a1416', guante: '#2a1f22', acc: '#ffe066', extra: '#ffe066', ojo: '#ffe066', proy: '#ff5c7a' },
  firewall: { piel: '#d39a6a', pelo: '#2b2b2b', top: '#d4602a', top2: '#5b2a17', pan: '#4e2a17', zap: '#2b2e35', guante: '#6b7484', acc: '#ffb000', extra: '#8a93a3', ojo: '#ffb000', proy: '#ff8a1c' },
  cache:    { piel: '#f2c9a5', pelo: '#e040fb', top: '#7b3fe4', top2: '#2b2140', pan: '#2e2444', zap: '#d63ae8', guante: '#2b2140', acc: '#5ef0ff', extra: '#ffffff', ojo: '#2b2140', proy: '#e040fb' },
  kernel:   { piel: '#7f8fb5', pelo: '#1b1030', top: '#3d2170', top2: '#241248', pan: '#241248', zap: '#180c33', guante: '#e0b52c', acc: '#ffd23f', extra: '#5ef0ff', ojo: '#5ef0ff', proy: '#5ef0ff' },
};

/* ---------- Poses (mirando a la derecha; y negativa = arriba) ----------
   pel: pelvis · pec: base del cuello · cab: centro de la cabeza · mF/mB: manos de adelante/atrás · pF/pB: tobillos */
const GUARDIA = (t) => {
  const r = Math.sin(t * 0.08);
  return { pel: [0, -42 + r * 0.5], pec: [3, -70 + r], cab: [5, -84 + r], mF: [18, -75 + r], mB: [11, -71 + r], pF: [12, -3], pB: [-11, -3] };
};
const AGACHADO = { pel: [0, -25], pec: [6, -49], cab: [9, -62], mF: [21, -53], mB: [14, -49], pF: [13, -3], pB: [-11, -3] };
function pose(nombre, t) {
  switch (nombre) {
    case 'camina': {
      const s = Math.sin(t * 0.2), c = Math.cos(t * 0.2);
      return { ...GUARDIA(t), pel: [s, -42 - Math.abs(c)], pF: [12 + s * 6, -3 - Math.max(0, c) * 4], pB: [-11 - s * 6, -3 - Math.max(0, -c) * 4] };
    }
    case 'agachado': return AGACHADO;
    case 'salto': return { pel: [0, -46], pec: [2, -72], cab: [4, -86], mF: [15, -78], mB: [6, -74], pF: [12, -28], pB: [-7, -22] };
    case 'golpe-carga': return { ...GUARDIA(0), pec: [1, -70], mF: [3, -73] };
    case 'golpe': return { pel: [3, -42], pec: [9, -71], cab: [12, -84], mF: [42, -72], mB: [9, -66], pF: [14, -3], pB: [-13, -3] };
    case 'patada-carga': return { pel: [-1, -43], pec: [-3, -71], cab: [-2, -85], mF: [10, -76], mB: [2, -71], pF: [12, -30], pB: [-8, -3] };
    case 'patada': return { pel: [-3, -43], pec: [-9, -69], cab: [-9, -83], mF: [6, -75], mB: [-5, -69], pF: [40, -52], pB: [-6, -3] };
    case 'golpeB-carga': return { ...AGACHADO, mF: [8, -50] };
    case 'golpeB': return { ...AGACHADO, pec: [10, -47], cab: [13, -60], mF: [38, -45], mB: [14, -44] };
    case 'barrida-carga': return { ...AGACHADO, pel: [0, -22], pF: [18, -3] };
    case 'barrida': return { pel: [-3, -20], pec: [-9, -42], cab: [-11, -55], mF: [-17, -7], mB: [-7, -38], pF: [45, -4], pB: [-13, -3] };
    case 'aerea-carga': return { pel: [0, -45], pec: [0, -72], cab: [2, -86], mF: [12, -78], mB: [3, -73], pF: [10, -30], pB: [-6, -24] };
    case 'aerea': return { pel: [-2, -45], pec: [-7, -71], cab: [-7, -85], mF: [8, -77], mB: [-3, -72], pF: [34, -28], pB: [-7, -24] };
    case 'bloqueo': return { pel: [-1, -42], pec: [0, -70], cab: [1, -84], mF: [12, -86], mB: [9, -80], pF: [11, -3], pB: [-12, -3] };
    case 'bloqueoB': return { ...AGACHADO, pec: [4, -49], mF: [15, -64], mB: [12, -58] };
    case 'golpeado': return { pel: [-3, -42], pec: [-9, -68], cab: [-12, -81], mF: [0, -61], mB: [-15, -63], pF: [11, -3], pB: [-12, -3] };
    case 'caida': return { pel: [-3, -40], pec: [-16, -62], cab: [-22, -73], mF: [-4, -54], mB: [-24, -58], pF: [16, -14], pB: [6, -6] };
    case 'tirado': return { pel: [-6, -7], pec: [-33, -9], cab: [-47, -11], mF: [-26, -3], mB: [-40, -17], pF: [19, -3], pB: [14, -7] };
    case 'gana': return { pel: [0, -43], pec: [2, -72], cab: [3, -86], mF: [13, -109], mB: [-7, -62], pF: [10, -3], pB: [-10, -3] };
    case 'especial-carga': return { ...GUARDIA(0), pec: [-2, -70], cab: [-1, -84], mF: [-3, -69], mB: [-7, -65] };
    case 'especial': return { pel: [3, -41], pec: [9, -70], cab: [11, -83], mF: [38, -70], mB: [35, -64], pF: [17, -3], pB: [-14, -3] };
    case 'embestida': return { pel: [4, -40], pec: [14, -64], cab: [18, -75], mF: [28, -62], mB: [20, -57], pF: [18, -3], pB: [-14, -6] };
    case 'muro': return { pel: [2, -44], pec: [5, -74], cab: [7, -88], mF: [24, -100], mB: [14, -90], pF: [14, -3], pB: [-10, -3] };
    default: return GUARDIA(t);
  }
}

/* Qué pose toca según el estado del peleador en el juego */
function elegirPose(f) {
  const a = f.ataque;
  const enAire = f.y < 0;
  if (f.estado === 'ko') return enAire ? 'caida' : 'tirado';
  if (f.gano) return 'gana';
  if (f.estado === 'golpeado') return 'golpeado';
  if (a) {
    const fase = a.t < a.ini ? 'carga' : a.t < a.ini + a.act ? 'golpe' : 'vuelta';
    let n = a.nombre;
    if (n === 'especial') n = f.def.esp === 'embestida' || f.def.esp === 'rafaga' ? 'embestida' : f.def.esp === 'muro' ? 'muro' : 'especial';
    if (fase === 'carga') return ['embestida', 'muro'].includes(n) ? 'especial-carga' : `${n}-carga`;
    if (fase === 'golpe') return n;
    return enAire ? 'salto' : f.agachado ? 'agachado' : 'guardia';
  }
  if (f.estado === 'bloqueo' || f.bloqueando) return f.agachado ? 'bloqueoB' : 'bloqueo';
  if (enAire) return 'salto';
  if (f.agachado) return 'agachado';
  if (f.estado === 'camina') return 'camina';
  return 'guardia';
}

/* ---------- Geometría ---------- */
const sumar = (a, b) => [a[0] + b[0], a[1] + b[1]];
const restar = (a, b) => [a[0] - b[0], a[1] - b[1]];
const largo = (v) => Math.hypot(v[0], v[1]);
// Dos huesos (brazo o pierna): dónde queda el codo o la rodilla. pref: hacia dónde se dobla.
function ik(raiz, meta, l1, l2, pref) {
  let d = restar(meta, raiz);
  let dist = largo(d);
  const max = l1 + l2 - 0.01;
  if (dist > max) { d = [d[0] * max / dist, d[1] * max / dist]; dist = max; meta = sumar(raiz, d); }
  dist = Math.max(dist, Math.abs(l1 - l2) + 0.01);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const u = [d[0] / dist, d[1] / dist];
  const base = sumar(raiz, [u[0] * a, u[1] * a]);
  const n = [-u[1], u[0]];
  const s = n[0] * pref[0] + n[1] * pref[1] >= 0 ? 1 : -1;
  return [sumar(base, [n[0] * h * s, n[1] * h * s]), meta];
}

/* ---------- Relleno de formas, píxel a píxel ---------- */
let grupoActual = 0, extraTono = 0;
const LX = 0.5, LY = -0.86;   // de dónde viene la luz (arriba y adelante)
function sombrear(nx, ny) {
  const d = nx * LX + ny * LY;
  return Math.min(3, (d > 0.5 ? 0 : d > -0.1 ? 1 : d > -0.55 ? 2 : 3) + extraTono);
}
function marcar(px, py, m, nx, ny, esBorde) {
  if (px < 0 || py < 0 || px >= T || py >= T) return;
  const i = py * T + px;
  grupo[i] = grupoActual; mat[i] = m; tono[i] = sombrear(nx, ny); borde[i] = esBorde ? 1 : 0; directo[i] = 0;
}
function capsula(m, a, b, ra, rb = ra) {
  const ax = a[0] + OX, ay = a[1] + OY, bx = b[0] + OX, by = b[1] + OY;
  const r = Math.max(ra, rb);
  const x0 = Math.floor(Math.min(ax, bx) - r - 1), x1 = Math.ceil(Math.max(ax, bx) + r + 1);
  const y0 = Math.floor(Math.min(ay, by) - r - 1), y1 = Math.ceil(Math.max(ay, by) + r + 1);
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
      const cx = ax + dx * t, cy = ay + dy * t;
      const rr = ra + (rb - ra) * t;
      const ex = px - cx, ey = py - cy, d = Math.hypot(ex, ey);
      if (d <= rr) marcar(x, y, m, ex / rr, ey / rr, d > rr - 1.15);
    }
  }
}
function elipse(m, c, rx, ry) {
  const cx = c[0] + OX, cy = c[1] + OY;
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const qx = (x + 0.5 - cx) / rx, qy = (y + 0.5 - cy) / ry, q = Math.hypot(qx, qy);
      if (q <= 1) marcar(x, y, m, qx, qy, q > 1 - 1.15 / Math.min(rx, ry));
    }
  }
}
function poligono(m, pts) {
  const P = pts.map(([x, y]) => [x + OX, y + OY]);
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs)), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 || 1, hy = (y1 - y0) / 2 || 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let dentro = false, dmin = 99;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) dentro = !dentro;
        const ex = xj - xi, ey = yj - yi, l = ex * ex + ey * ey || 1;
        const t = Math.max(0, Math.min(1, ((px - xi) * ex + (py - yi) * ey) / l));
        dmin = Math.min(dmin, Math.hypot(px - (xi + ex * t), py - (yi + ey * t)));
      }
      if (dentro) marcar(x, y, m, (px - cx) / hx * 0.8, (py - cy) / hy * 0.8, dmin < 1.15);
    }
  }
}
// Detalle pintado encima, sin sombreado (ojos, logos, líneas)
function pixel(x, y, color) {
  const px = Math.round(x + OX), py = Math.round(y + OY);
  if (px < 0 || py < 0 || px >= T || py >= T || grupo[py * T + px] < 0) return;
  directo[py * T + px] = color;
}
function linea(a, b, color) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  for (let i = 0; i <= n; i++) pixel(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, color);
}

/* ---------- El peleador completo ---------- */
const L = { brazo: 15, ante: 14, muslo: 20, pierna: 21 };
const ESCALAR = (p, k) => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, [v[0] * k, v[1] * k]]));

export function dibujarPeleador(g, f, x, y, mira, opciones = {}) {
  const id = f.def.id;
  const cuerpo = CUERPOS[id];
  const c = opciones.colores || f.c;
  const pal = paleta(c);
  const t = f.t || 0;
  // Pose objetivo y mezcla con la anterior para que el movimiento sea suave
  const nombre = opciones.pose || elegirPose(f);
  const meta = ESCALAR(pose(nombre, t), cuerpo.alto);
  const rapida = /^(golpe|patada|golpeB|barrida|aerea|especial|embestida|muro)$/.test(nombre);
  const k = opciones.sinMezcla ? 1 : rapida ? 0.7 : nombre === 'tirado' ? 0.25 : 0.38;
  if (!f._pz || opciones.sinMezcla) f._pz = meta;
  else for (const n in meta) f._pz[n] = [f._pz[n][0] + (meta[n][0] - f._pz[n][0]) * k, f._pz[n][1] + (meta[n][1] - f._pz[n][1]) * k];
  const p = f._pz;
  const ancho = cuerpo.ancho;
  const lb = L.brazo * cuerpo.alto, la = L.ante * cuerpo.alto, lm = L.muslo * cuerpo.alto, lp = L.pierna * cuerpo.alto;

  grupo.fill(-1);
  directo.fill(0);
  const hombroF = sumar(p.pec, [8.5 * ancho, 3]), hombroB = sumar(p.pec, [-7.5 * ancho, 3]);
  const caderaF = sumar(p.pel, [4, 1]), caderaB = sumar(p.pel, [-4, 1]);
  const [codoF, manoF] = ik(hombroF, p.mF, lb, la, [-0.3, 1]);
  const [codoB, manoB] = ik(hombroB, p.mB, lb, la, [-0.3, 1]);
  const [rodF, tobF] = ik(caderaF, p.pF, lm, lp, [1, -0.1]);
  const [rodB, tobB] = ik(caderaB, p.pB, lm, lp, [1, -0.1]);
  const punta = (tob, rod) => {
    if (tob[1] > -10) return sumar(tob, [7, 1]);
    const d = restar(tob, rod), l = largo(d) || 1;
    return sumar(tob, [d[0] / l * 7, d[1] / l * 7]);
  };
  const [mSup, mAnte, mPuno] = cuerpo.brazo.map((n) => M[n]);
  const brazo = (hombro, codo, mano, atras) => {
    extraTono = atras ? 1 : 0;
    capsula(mSup, hombro, codo, 5.7 * ancho, 4.6 * ancho);
    capsula(mAnte, codo, mano, 4.9 * ancho, 4 * ancho);
    elipse(mPuno, mano, 5.3 * ancho, 4.9 * ancho);
    extraTono = 0;
  };
  const pierna = (cadera, rodilla, tobillo, atras) => {
    extraTono = atras ? 1 : 0;
    capsula(M.pan, cadera, rodilla, 7.8 * ancho, 6 * ancho);
    capsula(M.pan, rodilla, tobillo, 5.8 * ancho, 4.2 * ancho);
    capsula(M.zap, tobillo, punta(tobillo, rodilla), 3.6 * ancho, 2.9 * ancho);
    extraTono = 0;
  };

  // Orden: de atrás hacia adelante (cada grupo nuevo tapa a los anteriores y se le marca contorno)
  grupoActual = 0; extrasAtras(id, c, p, t);
  grupoActual = 1; brazo(hombroB, codoB, manoB, true);
  grupoActual = 2; pierna(caderaB, rodB, tobB, true);
  grupoActual = 3;
  capsula(M.pan, caderaB, caderaF, 7.6 * ancho);
  capsula(id === 'glitch' ? M.piel : M.top, p.pel, p.pec, 10 * ancho, 14.5 * ancho);
  elipse(id === 'glitch' ? M.piel : M.top, sumar(p.pec, [1, 8]), 14 * ancho, 9);   // pecho ancho
  extraTono = 1;
  capsula(id === 'kernel' ? M.top : M.piel, sumar(p.pec, [0, 2]), sumar(p.pec, [1, -6]), 3.4 * ancho);
  extraTono = 0;
  grupoActual = 4; pierna(caderaF, rodF, tobF, false);
  grupoActual = 5; extrasCuerpo(id, c, p, t, ancho);
  grupoActual = 6; cabeza(id, c, p, t, nombre);
  grupoActual = 7; brazo(hombroF, codoF, manoF, false);
  grupoActual = 8; extrasDelante(id, c, p, hombroF, ancho);
  detalles(id, c, p, nombre, ancho, codoF, manoF);

  // Color final de cada píxel, contorno de afuera y líneas entre partes
  const d = imagen.data;
  const u32 = new Uint32Array(d.buffer);
  for (let i = 0; i < T * T; i++) {
    const gi = grupo[i];
    if (gi < 0) {
      // Contorno exterior: el color más oscuro de la parte vecina
      const x = i % T;
      const v = (x > 0 && grupo[i - 1] >= 0 && i - 1) || (x < T - 1 && grupo[i + 1] >= 0 && i + 1) || (i >= T && grupo[i - T] >= 0 && i - T) || (i < T * T - T && grupo[i + T] >= 0 && i + T);
      u32[i] = v ? pal[mat[v]][4] : 0;
      continue;
    }
    if (directo[i]) { u32[i] = directo[i]; continue; }
    let tn = tono[i];
    if (borde[i]) {
      const x = i % T;
      const vecinos = [x > 0 ? i - 1 : -1, x < T - 1 ? i + 1 : -1, i - T, i + T];
      for (const j of vecinos) {
        if (j >= 0 && j < T * T && grupo[j] >= 0 && grupo[j] < gi) { tn = 4; break; }
      }
    }
    u32[i] = pal[mat[i]][tn];
  }
  lctx.putImageData(imagen, 0, 0);
  const esc = opciones.escala || 1;
  g.save();
  g.imageSmoothingEnabled = false;
  if (opciones.brillo) g.filter = opciones.brillo;
  if (mira === -1) { g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(lienzo, -OX * esc, Math.round(y) - OY * esc, T * esc, T * esc); }
  else g.drawImage(lienzo, Math.round(x) - OX * esc, Math.round(y) - OY * esc, T * esc, T * esc);
  g.restore();
}

/* ---------- Lo propio de cada personaje ---------- */
function extrasAtras(id, c, p, t) {
  if (id === 'cache') {
    // Cola de caballo que se mece
    let prev = sumar(p.cab, [-6, -4]);
    for (let i = 0; i < 5; i++) {
      const sig = sumar(prev, [-2.2 - i * 0.2 + Math.sin(t * 0.14 + i * 0.9) * 1.2, 4.4]);
      capsula(M.pelo, prev, sig, 3.6 - i * 0.45, 3.2 - i * 0.45);
      prev = sig;
    }
  }
  if (id === 'glitch') {
    // Caparazón en la espalda, como un escarabajo
    elipse(M.top, sumar(p.pec, [-10, 12]), 7, 14);
  }
  if (id === 'bit') elipse(M.top, sumar(p.pec, [-6, 1]), 7, 5);   // capucha recogida
  if (id === 'kernel') {
    // Capa larga que ondea detrás
    const o = Math.sin(t * 0.09) * 2;
    poligono(M.top2, [sumar(p.pec, [-10, -2]), sumar(p.pec, [6, -2]), [-6 + o, -2], [-26 + o, -2]]);
  }
}
function extrasCuerpo(id, c, p, t, ancho) {
  if (id === 'kernel') {
    // Túnica: falda ancha hasta el piso que tapa las piernas
    const o = Math.sin(t * 0.09) * 1.5;
    poligono(M.top, [sumar(p.pel, [-11, -4]), sumar(p.pel, [12, -4]), [p.pel[0] + 20 + o, -2], [p.pel[0] - 19 + o, -2]]);
  }
  if (id === 'firewall') {
    capsula(M.extra, sumar(p.pel, [-9, -3]), sumar(p.pel, [9, -3]), 2.6);   // cinturón metálico
  } else if (id !== 'kernel') {
    capsula(id === 'bit' ? M.extra : id === 'glitch' ? M.top2 : M.acc, sumar(p.pel, [-8 * ancho, -3]), sumar(p.pel, [8 * ancho, -3]), 2.2);
  }
  if (id === 'glitch') {
    // Patitas extra de insecto a la altura de la cintura
    const base = sumar(p.pel, [5, -12]);
    capsula(M.pan, base, sumar(base, [8, 4 + Math.sin(t * 0.3) * 1.5]), 1.8, 1.4);
    capsula(M.pan, sumar(base, [8, 4]), sumar(base, [13, 1]), 1.4, 1);
  }
}
function cabeza(id, c, p, t, nombre) {
  const h = p.cab;
  if (id === 'firewall') {
    elipse(M.extra, h, 8.6, 9);                                   // casco
    poligono(M.top, [sumar(h, [-7, -8]), sumar(h, [3, -12]), sumar(h, [6, -9]), sumar(h, [-6, -5])]);  // cresta
    return;
  }
  if (id === 'root') {
    elipse(M.top, sumar(h, [-1, -1]), 10, 10.5);                   // capucha
    elipse(M.piel, sumar(h, [3.5, 2]), 5, 6);                     // cara dentro de la capucha
    return;
  }
  if (id === 'kernel') {
    elipse(M.top, sumar(h, [-1, -1]), 10, 11);                     // capucha
    elipse(M.top2, sumar(h, [3, 1]), 5.5, 7);                       // rostro en sombra
    poligono(M.guante, [sumar(h, [-8, -9]), sumar(h, [-6, -16]), sumar(h, [-3, -10]), sumar(h, [0, -18]), sumar(h, [3, -10]), sumar(h, [6, -15]), sumar(h, [7, -8])]);  // corona
    return;
  }
  if (id === 'glitch') {
    elipse(M.piel, sumar(h, [1, 0]), 8.5, 7.5);
    // Antenas
    capsula(M.pan, sumar(h, [0, -6]), sumar(h, [-4, -14]), 1.3, 1);
    capsula(M.pan, sumar(h, [-4, -14]), sumar(h, [-9, -17 + Math.sin(t * 0.2)]), 1, 0.9);
    capsula(M.pan, sumar(h, [3, -6]), sumar(h, [3, -15]), 1.3, 1);
    capsula(M.pan, sumar(h, [3, -15]), sumar(h, [0, -19 + Math.sin(t * 0.2 + 1)]), 1, 0.9);
    elipse(M.acc, sumar(h, [-9, -17 + Math.sin(t * 0.2)]), 1.6, 1.6);
    elipse(M.acc, sumar(h, [0, -19 + Math.sin(t * 0.2 + 1)]), 1.6, 1.6);
    elipse(M.acc, sumar(h, [4.5, -1]), 3.6, 4.6);                 // ojo compuesto
    // Mandíbulas
    capsula(M.pan, sumar(h, [6, 4]), sumar(h, [10, 6]), 1.3, 0.9);
    capsula(M.pan, sumar(h, [5, 6]), sumar(h, [8, 9]), 1.3, 0.9);
    return;
  }
  // Bit y Cache: cabeza con pelo
  elipse(M.piel, h, 8, 9);
  elipse(M.piel, sumar(h, [3, 5]), 4.6, 3.6);   // mandíbula
  if (id === 'bit') {
    elipse(M.pelo, sumar(h, [-1, -4]), 7.6, 5.2);
    poligono(M.pelo, [sumar(h, [-8, -3]), sumar(h, [-12, -6]), sumar(h, [-7, -8]), sumar(h, [-9, -12]), sumar(h, [-3, -10]), sumar(h, [-2, -14]), sumar(h, [2, -10]), sumar(h, [6, -11]), sumar(h, [6, -6])]);
    capsula(M.extra, sumar(h, [-6, -9]), sumar(h, [4, -10]), 1.4);   // diadema de los audífonos
    elipse(M.acc, sumar(h, [-2, 1]), 3, 4);                           // audífono
  }
  if (id === 'cache') {
    elipse(M.pelo, sumar(h, [-1, -4]), 8, 5.6);
    poligono(M.pelo, [sumar(h, [0, -8]), sumar(h, [8, -6]), sumar(h, [7, -1]), sumar(h, [3, -4])]);   // flequillo
    capsula(M.top2, sumar(h, [-7, -5]), sumar(h, [6, -7]), 1.6);      // banda de las gafas
    elipse(M.acc, sumar(h, [3, -7]), 3, 2.2);                          // gafas en la frente
  }
}
function extrasDelante(id, c, p, hombroF, ancho) {
  if (id === 'firewall') elipse(M.top, sumar(hombroF, [0, -1]), 7.5, 5.4);   // hombrera
  if (id === 'kernel') elipse(M.guante, sumar(hombroF, [0, -1]), 5.4, 3.6);  // hombrera dorada
}

/* Detalles finos (sin sombreado): caras, logos, ladrillos, circuitos */
function detalles(id, c, p, nombre, ancho, codoF, manoF) {
  const pal = paleta(c);
  const h = p.cab;
  const ojo = empaca(hexRgb(c.ojo));
  const blanco = empaca([255, 255, 255]);
  const golpeado = nombre === 'golpeado' || nombre === 'caida';
  if (id === 'bit' || id === 'cache') {
    const piel = pal[M.piel];
    if (golpeado) { pixel(h[0] + 3, h[1] - 1, ojo); pixel(h[0] + 4, h[1], ojo); pixel(h[0] + 5, h[1] - 1, ojo); }
    else { pixel(h[0] + 3, h[1] - 1, ojo); pixel(h[0] + 4, h[1] - 1, ojo); pixel(h[0] + 3, h[1], ojo); pixel(h[0] + 4, h[1], blanco); }
    linea(sumar(h, [2, -3]), sumar(h, [5, -3]), pal[M.pelo][3]);         // ceja
    pixel(h[0] + 7, h[1] + 1, piel[2]);                                   // nariz
    linea(sumar(h, [3, 4]), sumar(h, [5, 4]), golpeado ? pal[M.piel][4] : piel[3]);  // boca
    if (id === 'cache') { pixel(h[0] + 2, h[1] - 7, blanco); pixel(h[0] + 4, h[1] - 7, blanco); }
  }
  if (id === 'root') {
    linea(sumar(h, [1, 0]), sumar(h, [8, 0]), ojo); linea(sumar(h, [1, 1]), sumar(h, [8, 1]), ojo);   // visor
    linea(sumar(h, [3, 5]), sumar(h, [5, 5]), pal[M.piel][3]);
    linea(sumar(p.pec, [1, 4]), sumar(p.pel, [3, -4]), pal[M.top][3]);   // cremallera
  }
  if (id === 'kernel') {
    pixel(h[0] + 3, h[1], ojo); pixel(h[0] + 4, h[1], ojo); pixel(h[0] + 6, h[1], ojo); pixel(h[0] + 7, h[1], ojo);
    // Circuitos brillantes en la túnica
    const cian = empaca(hexRgb(c.extra));
    linea(sumar(p.pec, [-2, 6]), sumar(p.pec, [-2, 16]), cian); linea(sumar(p.pec, [-2, 16]), sumar(p.pec, [4, 20]), cian);
    linea(sumar(p.pel, [2, -2]), [p.pel[0] + 2, -12], cian); linea([p.pel[0] + 2, -12], [p.pel[0] + 9, -6], cian);
    pixel(p.pec[0] - 2, p.pec[1] + 6, blanco); pixel(p.pel[0] + 9, -6, blanco);
  }
  if (id === 'glitch') {
    const neg = pal[M.pan][3];
    for (const [dx, dy] of [[3, -2], [5, -3], [6, 0], [4, 1], [5, 3]]) pixel(h[0] + dx, h[1] + dy, neg);   // facetas del ojo
    for (let i = 1; i <= 3; i++) linea(sumar(p.pel, [-8, -6 * i - 2]), sumar(p.pel, [9, -6 * i - 4]), pal[M.top2][1]);   // segmentos
  }
  if (id === 'firewall') {
    const amb = empaca(hexRgb(c.acc));
    linea(sumar(h, [0, 0]), sumar(h, [8, 0]), amb); linea(sumar(h, [1, 1]), sumar(h, [8, 1]), amb);   // visera
    // Ladrillos en la armadura del pecho
    const junta = pal[M.top][3];
    for (let fila = 0; fila < 5; fila++) {
      const yy = p.pec[1] + 5 + fila * 5;
      linea([p.pel[0] - 11, yy], [p.pel[0] + 13, yy], junta);
      for (let x = -10 + (fila % 2) * 4; x < 13; x += 8) linea([p.pec[0] + x, yy - 4], [p.pec[0] + x, yy], junta);
    }
  }
  if (id === 'bit') {
    // Logo </> en el buzo y cordones de la capucha
    const bl = blanco;
    const o = sumar(p.pec, [-1, 9]);
    pixel(o[0], o[1] + 1, bl); pixel(o[0] + 1, o[1], bl); pixel(o[0] + 1, o[1] + 2, bl);
    pixel(o[0] + 4, o[1] + 2, bl); pixel(o[0] + 5, o[1] + 1, bl); pixel(o[0] + 6, o[1], bl);
    pixel(o[0] + 8, o[1], bl); pixel(o[0] + 9, o[1] + 1, bl); pixel(o[0] + 8, o[1] + 2, bl);
    linea(sumar(p.pec, [3, 2]), sumar(p.pec, [3, 7]), bl); linea(sumar(p.pec, [6, 2]), sumar(p.pec, [6, 6]), bl);
  }
  if (id === 'cache') {
    const bl = empaca(hexRgb(c.extra));
    linea(sumar(p.pec, [-3, 4]), sumar(p.pel, [-1, -6]), bl);   // franja de la chaqueta
  }
}
