/* =============================================================
   SYSTEM FIGHTERS · arte de los peleadores (pixel art de bloques)
   Personajes propios con tema tecnológico, en estilo pixel art "chibi": cabeza grande y cuadrada,
   cuerpo corto, píxeles grandes, colores planos con una luz y una sombra, y contorno oscuro grueso.

   Cada peleador se arma en una cuadrícula de 48 × 48 píxeles de arte: tiene un esqueleto (pelvis, cuello,
   manos y pies) y sus partes se pintan con bloques y trazos cuadrados, sin curvas. Las poses se mezclan
   cuadro a cuadro y el resultado se amplía con píxeles grandes (ESCALA), así se conserva la animación.
   Todo se dibuja mirando a la derecha y se refleja si el peleador mira a la izquierda.
   ============================================================= */

const T = 48;                // lado de la cuadrícula de cada peleador
const OX = 24, OY = 46;      // dónde quedan los pies dentro de la cuadrícula
export const ESCALA = 2;     // píxeles del mundo (320 × 240) por píxel de arte
const lienzo = document.createElement('canvas');
lienzo.width = T; lienzo.height = T;
const lctx = lienzo.getContext('2d');
const imagen = lctx.createImageData(T, T);
const grupo = new Int16Array(T * T);
const mat = new Uint8Array(T * T);
const directo = new Uint32Array(T * T);   // detalles pintados encima (ojos, visores…); 0 = ninguno
const CONTORNO = [28, 20, 26];

/* ---------- Colores: luz, base, sombra y contorno por material ---------- */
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
  const hacia = (obj, k) => h + ((((obj - h) % 360) + 540) % 360 - 180) * k;
  return [
    hslRgb(hacia(55, 0.1), s + 0.03, l + 0.12),        // luz
    hexRgb(hex),                                        // base
    hslRgb(hacia(250, 0.12), s * 0.95, l - 0.14),       // sombra
    hslRgb(hacia(250, 0.15), s * 0.8, Math.max(0.08, l - 0.32)),   // línea interior
  ];
}
const empaca = ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r;
const cacheTonos = new Map();
const ORDEN = ['piel', 'pelo', 'top', 'top2', 'pan', 'zap', 'guante', 'acc', 'extra', 'brillo', 'arma'];
const M = Object.fromEntries(ORDEN.map((k, i) => [k, i]));
function paleta(c) {
  const clave = JSON.stringify(c);
  if (!cacheTonos.has(clave)) cacheTonos.set(clave, ORDEN.map((k) => tonos(c[k] || '#888888').map(empaca)));
  return cacheTonos.get(clave);
}

/* ---------- Personajes ----------
   torso: ancho del cuerpo · piernas: largo de las piernas · brazo: material del brazo y de la mano
   estilo: arma y forma de pelear · tunica: falda hasta el piso · encorvado: el duende va agachado */
const CUERPOS = {
  aegis:  { torso: 10, piernas: 9,  brazo: ['top', 'guante'], estilo: 'puno' },
  lumen:  { torso: 8,  piernas: 9,  brazo: ['top', 'piel'], estilo: 'antorcha' },
  arco:   { torso: 8,  piernas: 9,  brazo: ['top2', 'guante'], estilo: 'arco' },
  volt:   { torso: 8,  piernas: 9,  brazo: ['piel', 'guante'], estilo: 'espada' },
  hexa:   { torso: 8,  piernas: 9,  brazo: ['top', 'piel'], estilo: 'magia', tunica: true },
  forja:  { torso: 11, piernas: 7,  brazo: ['piel', 'guante'], estilo: 'hacha' },
  glitch: { torso: 8,  piernas: 8,  brazo: ['piel', 'guante'], estilo: 'puno', encorvado: true },
  kernel: { torso: 10, piernas: 11, brazo: ['top', 'guante'], estilo: 'baston', tunica: true },
};
export const COLORES = {
  aegis:  { piel: '#e0ac69', pelo: '#2b2b2b', top: '#a3adbd', top2: '#5b6577', pan: '#6d7789', zap: '#454b58', guante: '#8792a5', acc: '#5ef0ff', extra: '#e5484d', brillo: '#5ef0ff', arma: '#8792a5', ojo: '#5ef0ff', proy: '#5ef0ff' },
  lumen:  { piel: '#f2c9a5', pelo: '#f2c94c', top: '#5f9a46', top2: '#3d6b2c', pan: '#7a5230', zap: '#5a3b22', guante: '#7a5230', acc: '#d4a72c', extra: '#4a4f5c', brillo: '#ff8a1c', arma: '#4a4f5c', ojo: '#1c1418', proy: '#ff8a1c' },
  arco:   { piel: '#e3ad84', pelo: '#5a3420', top: '#62793a', top2: '#7a5230', pan: '#5a4630', zap: '#3f2e1c', guante: '#4a3420', acc: '#39ff88', extra: '#7a5230', brillo: '#39ff88', arma: '#33402e', ojo: '#1c1418', proy: '#39ff88' },
  volt:   { piel: '#ebb990', pelo: '#86542a', top: '#9a6a3e', top2: '#6b4626', pan: '#5a3a22', zap: '#3a2618', guante: '#3a2618', acc: '#d4a72c', extra: '#4a4f5c', brillo: '#ffe866', arma: '#4a4f5c', ojo: '#1c1418', proy: '#ffe866' },
  hexa:   { piel: '#f2c9a5', pelo: '#d9532b', top: '#7a3a7a', top2: '#55265a', pan: '#55265a', zap: '#2b1530', guante: '#f2c9a5', acc: '#c63c2c', extra: '#d4a72c', brillo: '#c86bff', arma: '#4a4f5c', ojo: '#1c1418', proy: '#c86bff' },
  forja:  { piel: '#e8ab82', pelo: '#d04a2a', top: '#7b8494', top2: '#5a3a22', pan: '#6b4626', zap: '#3a3e48', guante: '#97a0b0', acc: '#e0a020', extra: '#7b8494', brillo: '#ff8a1c', arma: '#6b4a30', ojo: '#1c1418', proy: '#ff8a1c' },
  glitch: { piel: '#86a83c', pelo: '#556b22', top: '#6b4626', top2: '#4a2e18', pan: '#6b4626', zap: '#4a2e18', guante: '#5f7a2a', acc: '#ff3b3b', extra: '#97a0b0', brillo: '#ff3b3b', arma: '#4a4f5c', ojo: '#ffe066', proy: '#ff3b3b' },
  kernel: { piel: '#3a3f4a', pelo: '#111111', top: '#352838', top2: '#7a1828', pan: '#221a22', zap: '#161016', guante: '#7a1828', acc: '#ff3b30', extra: '#7b7f8a', brillo: '#ff3b30', arma: '#4a4f5c', ojo: '#ff3b30', proy: '#ff3b30' },
};

/* ---------- Poses en píxeles de arte (mirando a la derecha; y negativa = arriba) ----------
   pel: pelvis · pec: base del cuello · mF/mB: manos de adelante y de atrás · pF/pB: pies · arma: ángulo */
const GUARDIA = (t) => {
  const r = (t >> 4) % 2;   // respira: sube y baja un píxel
  return { pel: [0, -9], pec: [1, -18 + r], mF: [7, -17 + r], mB: [4, -15 + r], pF: [4, -1], pB: [-4, -1], arma: [-1.2, 0] };
};
const AGACHADO = { pel: [0, -6], pec: [2, -14], mF: [7, -12], mB: [4, -11], pF: [5, -1], pB: [-4, -1], arma: [-0.9, 0] };
function poseBase(nombre, t) {
  switch (nombre) {
    case 'camina': {
      const s = [0, 2, 0, -2][(t >> 3) % 4];
      return { ...GUARDIA(t), pel: [0, -9 - (s ? 0 : 1)], pF: [4 + s, -1], pB: [-4 - s, -1] };
    }
    case 'agachado': return AGACHADO;
    case 'salto': return { pel: [0, -10], pec: [1, -19], mF: [6, -19], mB: [2, -18], pF: [3, -5], pB: [-2, -4], arma: [-1.2, 0] };
    case 'golpe-carga': return { ...GUARDIA(0), mF: [1, -17] };
    case 'golpe': return { pel: [1, -9], pec: [3, -18], mF: [13, -17], mB: [3, -15], pF: [5, -1], pB: [-5, -1], arma: [-0.3, 0] };
    case 'patada-carga': return { pel: [0, -9], pec: [-1, -18], mF: [5, -18], mB: [1, -16], pF: [4, -6], pB: [-3, -1], arma: [-1.4, 0] };
    case 'patada': return { pel: [-1, -9], pec: [-2, -18], mF: [3, -19], mB: [-2, -17], pF: [12, -12], pB: [-2, -1], arma: [-1.7, 0] };
    case 'golpeB-carga': return { ...AGACHADO, mF: [3, -12] };
    case 'golpeB': return { ...AGACHADO, pec: [3, -14], mF: [12, -10], mB: [4, -10], arma: [0, 0] };
    case 'barrida-carga': return { ...AGACHADO, pF: [7, -1] };
    case 'barrida': return { pel: [-1, -5], pec: [-2, -12], mF: [-5, -2], mB: [-1, -10], pF: [13, -1], pB: [-4, -1], arma: [-2.6, 0] };
    case 'aerea-carga': return { pel: [0, -10], pec: [1, -19], mF: [5, -19], mB: [1, -18], pF: [3, -6], pB: [-2, -4], arma: [-1.4, 0] };
    case 'aerea': return { pel: [-1, -10], pec: [-1, -19], mF: [3, -20], mB: [-2, -18], pF: [10, -6], pB: [-2, -4], arma: [-1.6, 0] };
    case 'bloqueo': return { pel: [0, -9], pec: [0, -18], mF: [5, -22], mB: [4, -20], pF: [4, -1], pB: [-5, -1], arma: [-1.75, 0] };
    case 'bloqueoB': return { ...AGACHADO, mF: [5, -17], mB: [4, -15], arma: [-1.75, 0] };
    case 'golpeado': return { pel: [-1, -9], pec: [-3, -17], mF: [-1, -14], mB: [-6, -15], pF: [4, -1], pB: [-5, -1], arma: [-2.2, 0] };
    case 'caida': return { pel: [-1, -10], pec: [-6, -15], mF: [-3, -13], mB: [-9, -14], pF: [5, -6], pB: [2, -3], arma: [-2.6, 0] };
    case 'tirado': return { pel: [0, -3], pec: [-9, -3], mF: [-6, -1], mB: [-11, -5], pF: [7, -1], pB: [6, -2], arma: [0.1, 0] };
    case 'gana': return { pel: [0, -9], pec: [1, -18], mF: [5, -28], mB: [-3, -14], pF: [4, -1], pB: [-4, -1], arma: [-1.57, 0] };
    case 'especial-carga': return { ...GUARDIA(0), pec: [0, -18], mF: [-1, -17], mB: [-3, -16], arma: [-2, 0] };
    case 'especial': return { pel: [1, -9], pec: [3, -18], mF: [12, -18], mB: [11, -16], pF: [5, -1], pB: [-5, -1], arma: [0, 0] };
    case 'embestida': return { pel: [1, -9], pec: [5, -16], mF: [11, -15], mB: [8, -14], pF: [5, -1], pB: [-5, -2], arma: [0, 0] };
    case 'teleport': return { pel: [1, -9], pec: [4, -16], mF: [13, -14], mB: [8, -17], pF: [5, -1], pB: [-5, -1], arma: [0, 0] };
    default: return GUARDIA(t);
  }
}
// Cada arma cambia la guardia, los golpes y el especial
const ESTILOS = {
  puno: {},
  magia: {
    'especial-carga': { mF: [2, -24], mB: [-1, -22] },
    especial: { mF: [12, -18], mB: [10, -16] },
  },
  espada: {
    guardia: { mF: [6, -15], arma: [-1.15, 0] }, camina: { mF: [6, -15], arma: [-1.15, 0] },
    'golpe-carga': { mF: [0, -24], arma: [-2.4, 0] }, golpe: { mF: [10, -14], arma: [0.3, 0] },
    'golpeB-carga': { mF: [2, -14], arma: [-2, 0] }, golpeB: { mF: [10, -8], arma: [0.35, 0] },
    embestida: { mF: [10, -14], arma: [0, 0] },
  },
  hacha: {
    guardia: { mF: [5, -14], mB: [3, -14], arma: [-1.35, 0] }, camina: { mF: [5, -14], mB: [3, -14], arma: [-1.35, 0] },
    'golpe-carga': { mF: [-1, -25], mB: [-2, -24], arma: [-2.6, 0] }, golpe: { mF: [9, -11], mB: [7, -12], arma: [0.9, 0] },
    golpeB: { mF: [9, -6], mB: [7, -7], arma: [0.8, 0] },
    'especial-carga': { mF: [-1, -25], mB: [-2, -24], arma: [-2.4, 0] },
    especial: { pec: [3, -15], mF: [9, -5], mB: [7, -6], arma: [1.3, 0] },
  },
  baston: {
    guardia: { mF: [6, -14], arma: [-1.57, 0] }, camina: { mF: [6, -14], arma: [-1.57, 0] },
    'golpe-carga': { mF: [2, -16], arma: [0, 0] }, golpe: { mF: [11, -17], mB: [5, -16], arma: [0, 0] },
    golpeB: { mF: [10, -9], arma: [0.2, 0] },
    'especial-carga': { mF: [4, -26], arma: [-1.57, 0] }, especial: { mF: [10, -22], arma: [-0.6, 0] },
  },
  arco: {
    guardia: { mF: [7, -17], arma: [-1.57, 0] }, camina: { mF: [7, -17], arma: [-1.57, 0] },
    golpe: { mF: [11, -17], arma: [-1.57, 0] },
    'especial-carga': { mF: [10, -18], mB: [2, -18], arma: [-1.57, 0] }, especial: { mF: [11, -18], mB: [5, -18], arma: [-1.57, 0] },
  },
  antorcha: {
    guardia: { mF: [6, -18], arma: [-1.25, 0] }, camina: { mF: [6, -18], arma: [-1.25, 0] },
    'golpe-carga': { mF: [1, -23], arma: [-2.2, 0] }, golpe: { mF: [11, -17], arma: [-0.2, 0] },
    golpeB: { mF: [10, -9], arma: [0, 0] }, especial: { mF: [11, -14], arma: [0.05, 0] },
  },
};
function pose(nombre, t, cuerpo) {
  const p = { ...poseBase(nombre, t), ...(ESTILOS[cuerpo.estilo]?.[nombre] || {}) };
  // Piernas cortas (enano) o largas (jefe): la parte de arriba sube o baja con la pelvis
  const dy = nombre === 'tirado' ? 0 : 9 - cuerpo.piernas;
  for (const k of ['pel', 'pec', 'mF', 'mB']) p[k] = [p[k][0], p[k][1] + dy];
  if (cuerpo.encorvado && nombre !== 'tirado') p.pec = [p.pec[0] + 1, p.pec[1] + 1];
  return p;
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
    if (n === 'especial') n = { embestida: 'embestida', rafaga: 'embestida', teleport: 'teleport' }[f.def.esp] || 'especial';
    if (fase === 'carga') return ['embestida', 'teleport'].includes(n) ? 'especial-carga' : `${n}-carga`;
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
const por = (v, k) => [v[0] * k, v[1] * k];
const largo = (v) => Math.hypot(v[0], v[1]);
const dirDe = (a) => [Math.cos(a), Math.sin(a)];
// Codo o rodilla entre dos huesos. pref: hacia dónde se dobla.
function ik(raiz, meta, l1, l2, pref) {
  let d = restar(meta, raiz);
  let dist = largo(d);
  const max = l1 + l2 - 0.01;
  if (dist > max) { d = por(d, max / dist); dist = max; meta = sumar(raiz, d); }
  dist = Math.max(dist, 0.01);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const u = [d[0] / dist, d[1] / dist], n = [-u[1], u[0]];
  const s = n[0] * pref[0] + n[1] * pref[1] >= 0 ? 1 : -1;
  return [sumar(sumar(raiz, por(u, a)), por(n, h * s)), meta];
}

/* ---------- Pintar con bloques (sin curvas) ---------- */
let grupoActual = 0;
function marcar(x, y, m) {
  x = Math.round(x + OX); y = Math.round(y + OY);
  if (x < 0 || y < 0 || x >= T || y >= T) return;
  const i = y * T + x;
  grupo[i] = grupoActual; mat[i] = m; directo[i] = 0;
}
// Rectángulo (x, y = esquina de arriba a la izquierda)
function caja(m, x, y, w, h) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) marcar(x + i, y + j, m); }
// Trazo grueso con pincel cuadrado entre dos puntos
function trazo(m, a, b, g) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  const o = Math.floor(g / 2);
  for (let k = 0; k <= n; k++) {
    const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n);
    caja(m, x - o, y - o, g, g);
  }
}
function forma(m, pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      let dentro = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro) marcar(x, y, m);
    }
  }
}
function pixel(x, y, color) {
  x = Math.round(x + OX); y = Math.round(y + OY);
  if (x < 0 || y < 0 || x >= T || y >= T || grupo[y * T + x] < 0) return;
  directo[y * T + x] = color;
}
function linea(a, b, color) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  for (let k = 0; k <= n; k++) pixel(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, color);
}

/* ---------- El peleador completo ---------- */
export function dibujarPeleador(g, f, x, y, mira, opciones = {}) {
  const id = f.def.id;
  const cuerpo = CUERPOS[id];
  const c = opciones.colores || f.c;
  const pal = paleta(c);
  const t = f.t || 0;
  const nombre = opciones.pose || elegirPose(f);
  const meta = pose(nombre, t, cuerpo);
  const rapida = /^(golpe|patada|golpeB|barrida|aerea|especial|embestida|teleport)$/.test(nombre);
  const k = opciones.sinMezcla ? 1 : rapida ? 0.75 : nombre === 'tirado' ? 0.3 : 0.45;
  if (!f._pb || opciones.sinMezcla) f._pb = JSON.parse(JSON.stringify(meta));
  else for (const n in meta) f._pb[n] = [f._pb[n][0] + (meta[n][0] - f._pb[n][0]) * k, f._pb[n][1] + (meta[n][1] - f._pb[n][1]) * k];
  const p = f._pb;
  const tirado = nombre === 'tirado';

  grupo.fill(-1);
  directo.fill(0);
  const ancho = cuerpo.torso;
  const hombroF = sumar(p.pec, [Math.floor(ancho / 2) - 1, 1]), hombroB = sumar(p.pec, [-Math.floor(ancho / 2) + 1, 1]);
  const caderaF = sumar(p.pel, [2, 0]), caderaB = sumar(p.pel, [-2, 0]);
  const lp = cuerpo.piernas / 2 + 0.6;
  const [codoF, manoF] = ik(hombroF, p.mF, 4.6, 4.6, [-0.3, 1]);
  const [codoB, manoB] = ik(hombroB, p.mB, 4.6, 4.6, [-0.3, 1]);
  const [rodF, pieF] = ik(caderaF, p.pF, lp, lp, [1, 0]);
  const [rodB, pieB] = ik(caderaB, p.pB, lp, lp, [1, 0]);
  // Cabeza: bloque grande sobre el cuello (de lado si está tirado)
  const golpeado = nombre === 'golpeado' || nombre === 'caida';
  const cab = tirado ? sumar(p.pec, [-7, -2]) : sumar(p.pec, [golpeado ? -1 : 1 + (cuerpo.encorvado ? 2 : 0), cuerpo.encorvado ? -4 : -6]);

  const [mBrazo, mMano] = cuerpo.brazo.map((n) => M[n]);
  const brazo = (hombro, codo, mano) => { trazo(mBrazo, hombro, codo, 3); trazo(mBrazo, codo, mano, 3); caja(mMano, mano[0] - 1, mano[1] - 1, 3, 3); };
  const pierna = (cadera, rodilla, pie) => {
    trazo(M.pan, cadera, rodilla, 4); trazo(M.pan, rodilla, pie, 3);
    if (pie[1] < -3) trazo(M.zap, pie, sumar(pie, [2, 0]), 3);
    else caja(M.zap, pie[0] - 1, pie[1] - 1, 5, 2);
  };

  // Orden de atrás hacia adelante; cada grupo nuevo tapa a los anteriores y lleva línea oscura
  grupoActual = 0; atras(id, p, cab, t);
  grupoActual = 1; brazo(hombroB, codoB, manoB);
  grupoActual = 2; pierna(caderaB, rodB, pieB);
  grupoActual = 3;
  const mTorso = id === 'forja' || id === 'glitch' ? M.piel : M.top;
  trazo(mTorso, sumar(p.pel, [0, -2]), sumar(p.pec, [0, 2]), ancho);
  trazo(M.pan, caderaB, caderaF, 4);
  grupoActual = 4; pierna(caderaF, rodF, pieF);
  grupoActual = 5; cuerpoExtra(id, p, cuerpo, t, manoB);
  grupoActual = 6; cabeza(id, cab);
  grupoActual = 7; brazo(hombroF, codoF, manoF);
  grupoActual = 8; delante(id, hombroF); arma(cuerpo.estilo, p, manoF, manoB, t, nombre);
  detalles(id, c, p, cab, nombre, manoF, manoB, t, cuerpo.estilo);

  // Color de cada píxel: luz arriba, sombra abajo y atrás, contorno afuera y entre partes
  const u32 = new Uint32Array(imagen.data.buffer);
  const lleno = (j) => j >= 0 && j < T * T && grupo[j] >= 0;
  const negro = empaca(CONTORNO);
  for (let i = 0; i < T * T; i++) {
    const gi = grupo[i];
    const x = i % T;
    const izq = x > 0 ? i - 1 : -1, der = x < T - 1 ? i + 1 : -1, arr = i - T, aba = i + T;
    if (gi < 0) {
      u32[i] = [izq, der, arr, aba].some(lleno) ? negro : 0;   // contorno exterior de 1 píxel
      continue;
    }
    if (directo[i]) { u32[i] = directo[i]; continue; }
    if ([izq, der, arr, aba].some((j) => lleno(j) && grupo[j] < gi && mat[j] !== mat[i])) { u32[i] = pal[mat[i]][3]; continue; }
    const mismo = (j) => lleno(j) && mat[j] === mat[i];
    let tn = 1;
    if (!mismo(aba) || !mismo(izq)) tn = 2;     // borde de abajo y de atrás: sombra
    else if (!mismo(arr)) tn = 0;               // borde de arriba: luz
    u32[i] = pal[mat[i]][tn];
  }
  lctx.putImageData(imagen, 0, 0);
  const esc = opciones.escala || ESCALA;
  g.save();
  g.imageSmoothingEnabled = false;
  if (mira === -1) { g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(lienzo, -OX * esc, Math.round(y) - OY * esc, T * esc, T * esc); }
  else g.drawImage(lienzo, Math.round(x) - OX * esc, Math.round(y) - OY * esc, T * esc, T * esc);
  g.restore();
}

/* ---------- Lo propio de cada personaje ---------- */
function atras(id, p, cab, t) {
  const o = (t >> 4) % 2;
  if (id === 'aegis') forma(M.extra, [sumar(p.pec, [-4, 0]), sumar(p.pec, [1, 0]), sumar(p.pel, [-3 + o, 4]), sumar(p.pel, [-9 + o, 3])]);   // capa roja
  if (id === 'kernel') forma(M.top2, [sumar(p.pec, [-5, 0]), sumar(p.pec, [1, 0]), [p.pel[0] - 3 + o, 0], [p.pel[0] - 11 + o, 0]]);        // capa larga
  if (id === 'arco') caja(M.top2, p.pec[0] - 7, p.pec[1] - 1, 3, 10);                                                                       // carcaj
  if (id === 'volt') caja(M.pelo, cab[0] - 7, cab[1] - 2, 4, 12);                                                                            // melena
  if (id === 'hexa') caja(M.pelo, cab[0] - 7, cab[1] - 2, 5, 11);
}
function cuerpoExtra(id, p, cuerpo, t, manoB) {
  const o = (t >> 4) % 2;
  if (cuerpo.tunica) forma(M.top, [sumar(p.pel, [-5, -2]), sumar(p.pel, [5, -2]), [p.pel[0] + 8 + o, 0], [p.pel[0] - 8 + o, 0]]);
  if (id === 'kernel') caja(M.top2, p.pel[0], p.pel[1] - 1, 3, -p.pel[1] + 1);                                                               // franja carmesí
  if (id === 'lumen' || id === 'volt' || id === 'glitch') caja(id === 'volt' ? M.top2 : M.top, p.pel[0] - 4, p.pel[1] - 1, 9, 4);             // faldón / taparrabo
  const cinto = { aegis: M.top2, lumen: M.acc, arco: M.top2, volt: M.acc, hexa: M.acc, forja: M.acc, glitch: M.top2 }[id];
  if (cinto !== undefined) caja(cinto, p.pel[0] - Math.floor(cuerpo.torso / 2), p.pel[1] - 2, cuerpo.torso, 2);
  if (id === 'forja') trazo(M.top2, sumar(p.pec, [-4, 2]), sumar(p.pel, [4, -3]), 2);                                                       // correa cruzada
  if (id === 'aegis') { caja(M.top2, manoB[0] + 1, manoB[1] - 5, 4, 10); caja(M.brillo, manoB[0] + 2, manoB[1] - 4, 2, 8); }                // escudo de energía
}
function cabeza(id, h) {
  const x = Math.round(h[0]), y = Math.round(h[1]);
  // Bloque con las esquinas recortadas
  const bloque = (m, x0, y0, w, hh) => { caja(m, x0 + 1, y0, w - 2, hh); caja(m, x0, y0 + 1, w, hh - 2); };
  if (id === 'aegis') {
    bloque(M.guante, x - 6, y - 6, 12, 12);                                    // yelmo (otro tono que la armadura)
    caja(M.extra, x - 3, y - 9, 3, 3); caja(M.extra, x - 5, y - 8, 2, 2);      // penacho rojo
    return;
  }
  if (id === 'arco') {
    bloque(M.top, x - 7, y - 7, 14, 13);                                       // capucha
    caja(M.top, x - 9, y - 4, 3, 5);
    caja(M.piel, x - 1, y - 3, 6, 7);                                          // cara
    return;
  }
  if (id === 'kernel') {
    bloque(M.top, x - 6, y - 6, 12, 12);
    caja(M.top2, x, y - 3, 6, 6);                                              // máscara carmesí
    caja(M.extra, x - 4, y - 9, 2, 3); caja(M.extra, x - 5, y - 11, 2, 2);     // cuerno de atrás
    caja(M.extra, x + 2, y - 9, 2, 3); caja(M.extra, x + 3, y - 11, 2, 2); caja(M.extra, x + 4, y - 12, 1, 1);   // cuerno de adelante
    return;
  }
  if (id === 'glitch') {
    caja(M.piel, x - 11, y - 4, 5, 2); caja(M.piel, x - 9, y - 2, 3, 2);       // oreja larga hacia atrás
    bloque(M.piel, x - 6, y - 5, 12, 10);
    caja(M.piel, x + 5, y, 2, 2);                                              // nariz
    return;
  }
  bloque(M.piel, x - 6, y - 5, 12, 11);
  if (id === 'lumen') {
    caja(M.pelo, x - 6, y - 6, 12, 3); caja(M.pelo, x - 6, y - 4, 3, 8); caja(M.pelo, x + 2, y - 4, 4, 2);   // pelo rubio
    caja(M.piel, x - 9, y - 4, 3, 2); caja(M.piel, x - 8, y - 2, 2, 2);                                    // oreja de elfo
  }
  if (id === 'volt') { caja(M.pelo, x - 6, y - 6, 12, 3); caja(M.pelo, x - 6, y - 4, 3, 7); caja(M.pelo, x + 3, y - 4, 3, 2); }
  if (id === 'hexa') {
    caja(M.pelo, x - 6, y - 5, 4, 10); caja(M.pelo, x + 3, y - 4, 3, 3);
    // Sombrero de bruja: ala, banda y punta doblada hacia atrás
    caja(M.acc, x - 9, y - 7, 18, 2); caja(M.extra, x - 5, y - 9, 11, 2);
    caja(M.acc, x - 4, y - 12, 9, 3); caja(M.acc, x - 3, y - 15, 6, 3); caja(M.acc, x - 4, y - 17, 4, 2); caja(M.acc, x - 6, y - 18, 3, 2);
  }
  if (id === 'forja') {
    caja(M.extra, x - 6, y - 7, 12, 4);                                        // casco
    caja(M.pelo, x - 2, y, 8, 8); caja(M.pelo, x - 1, y + 8, 6, 2);            // barba roja
  }
}
function delante(id, hombroF) {
  if (['aegis', 'kernel', 'forja', 'volt'].includes(id)) {
    const m = id === 'kernel' ? M.extra : id === 'volt' ? M.top2 : M.top;
    caja(m, hombroF[0] - 2, hombroF[1] - 2, 5, 4);                             // hombrera
  }
}

/* Armas en la mano de adelante, orientadas según la pose */
function arma(estilo, p, manoF, manoB, t, nombre) {
  if (nombre === 'tirado' && !['puno', 'magia'].includes(estilo)) { trazo(M.arma, sumar(manoF, [1, 0]), sumar(manoF, [8, 0]), 1); return; }
  const d = dirDe(p.arma[0]);
  const n = [-d[1], d[0]];
  if (estilo === 'espada') {
    trazo(M.acc, sumar(manoF, sumar(por(d, 1), por(n, -2))), sumar(manoF, sumar(por(d, 1), por(n, 2))), 1);   // guarda
    trazo(M.brillo, sumar(manoF, por(d, 2)), sumar(manoF, por(d, 12)), 2);                                  // hoja de energía
  } else if (estilo === 'hacha') {
    trazo(M.arma, sumar(manoF, por(d, -3)), sumar(manoF, por(d, 9)), 1);
    const c = sumar(manoF, por(d, 8));
    forma(M.extra, [c, sumar(c, sumar(por(n, 5), por(d, -3))), sumar(c, sumar(por(n, 5), por(d, 3))), sumar(c, por(d, 2))]);
    trazo(M.brillo, sumar(c, sumar(por(n, 5), por(d, -2))), sumar(c, sumar(por(n, 5), por(d, 2))), 1);       // filo al rojo
  } else if (estilo === 'baston') {
    trazo(M.arma, sumar(manoF, por(d, -8)), sumar(manoF, por(d, 9)), 1);
    const punta = sumar(manoF, por(d, 10));
    caja(M.brillo, punta[0] - 1, punta[1] - 1, 3, 3);                                                      // núcleo
  } else if (estilo === 'arco') {
    trazo(M.brillo, sumar(manoF, [1, -1]), sumar(manoF, [3, -5]), 1); trazo(M.brillo, sumar(manoF, [3, -5]), sumar(manoF, [2, -8]), 1);
    trazo(M.brillo, sumar(manoF, [1, 1]), sumar(manoF, [3, 5]), 1); trazo(M.brillo, sumar(manoF, [3, 5]), sumar(manoF, [2, 8]), 1);
  } else if (estilo === 'antorcha') {
    trazo(M.arma, sumar(manoF, por(d, -2)), sumar(manoF, por(d, 4)), 2);
    const ll = sumar(manoF, por(d, 6));
    const fl = (t >> 2) % 2;
    caja(M.brillo, ll[0] - 1, ll[1] - 1, 3, 3);
    caja(M.acc, ll[0] - 1 + fl, ll[1] - 3, 2, 2);
  } else if (estilo === 'magia' && /especial/.test(nombre)) {
    caja(M.brillo, manoF[0] - 2, manoF[1] - 2, 4, 4); caja(M.brillo, manoB[0] - 1, manoB[1] - 1, 3, 3);
  }
}

/* Detalles sin sombreado: ojos de 1 × 2 píxeles, visores, runas */
function detalles(id, c, p, h, nombre, manoF, manoB, t, estilo) {
  const pal = paleta(c);
  const x = Math.round(h[0]), y = Math.round(h[1]);
  const ojo = empaca(hexRgb(c.ojo));
  const blanco = empaca([255, 255, 255]);
  const glow = empaca(hexRgb(c.brillo));
  const golpeado = ['golpeado', 'caida', 'tirado'].includes(nombre);
  const ojos = () => {
    for (const ex of [x + 1, x + 4]) {
      if (golpeado) { pixel(ex, y - 1, ojo); pixel(ex + 1, y, ojo); }
      else { pixel(ex, y - 1, ojo); pixel(ex, y, ojo); }
    }
  };
  if (['lumen', 'volt', 'hexa'].includes(id)) { ojos(); pixel(x + 3, y + 3, pal[M.piel][2]); pixel(x + 4, y + 3, pal[M.piel][2]); }
  if (id === 'volt') pixel(x - 4, y, glow);                                       // auricular
  if (id === 'hexa') { pixel(x, y - 8, glow); pixel(x + 2, y - 8, glow); }        // circuitos del sombrero
  if (id === 'arco') { ojos(); linea([x, y - 2], [x + 5, y - 2], glow); }         // visor de puntería
  if (id === 'forja') { pixel(x + 1, y - 2, ojo); pixel(x + 4, y - 2, ojo); linea([x - 1, y - 4], [x + 5, y - 4], glow); }   // gafas de soldar
  if (id === 'glitch') {
    pixel(x + 1, y - 2, ojo); pixel(x + 1, y - 1, ojo);
    pixel(x + 4, y - 2, glow); pixel(x + 5, y - 2, glow); pixel(x + 4, y - 1, glow); pixel(x + 5, y - 1, blanco);   // ojo cibernético
    linea([x + 1, y + 3], [x + 5, y + 3], pal[M.piel][3]); pixel(x + 2, y + 4, blanco); pixel(x + 4, y + 4, blanco); // colmillos
    linea([x - 5, y - 4], [x - 2, y - 1], empaca(hexRgb(c.extra)));               // implante
  }
  if (id === 'aegis') {
    linea([x - 1, y - 1], [x + 5, y - 1], glow); linea([x + 2, y - 1], [x + 2, y + 3], glow);   // visor en T
    linea([p.pec[0] - 3, p.pec[1] + 4], [p.pec[0] + 3, p.pec[1] + 4], glow);                    // franja de energía
  }
  if (id === 'kernel') {
    pixel(x + 1, y - 1, ojo); pixel(x + 2, y - 1, ojo); pixel(x + 4, y - 1, ojo); pixel(x + 5, y - 1, ojo);
    const runa = (t >> 3) % 2 ? glow : empaca([150, 30, 24]);
    linea([p.pec[0] - 1, p.pec[1] + 3], [p.pec[0] - 1, p.pec[1] + 7], runa); linea([p.pec[0] - 1, p.pec[1] + 7], [p.pec[0] + 2, p.pec[1] + 7], runa);
    linea([p.pel[0] + 1, -6], [p.pel[0] + 4, -3], runa);
  }
  if (id === 'lumen') linea([p.pec[0] - 1, p.pec[1] + 3], [p.pec[0] - 1, p.pec[1] + 7], empaca(hexRgb(c.acc)));   // ribete de circuito
  if (estilo === 'arco') {
    const tensa = /especial/.test(nombre);
    linea(sumar(manoF, [2, -8]), tensa ? manoB : sumar(manoF, [2, 0]), blanco);
    linea(tensa ? manoB : sumar(manoF, [2, 0]), sumar(manoF, [2, 8]), blanco);
    if (tensa) linea(manoB, sumar(manoF, [5, 0]), glow);
  }
  if (estilo === 'espada') linea(sumar(manoF, por(dirDe(p.arma[0]), 3)), sumar(manoF, por(dirDe(p.arma[0]), 11)), blanco);   // filo
}
