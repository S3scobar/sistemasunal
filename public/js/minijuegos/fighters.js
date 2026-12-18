/* =============================================================
   SYSTEM FIGHTERS · juego de peleas original de Sistemas UNAL
   Peleadores, golpes, escenario y sonidos propios, con el tema de la carrera.

   Dos modos, que se eligen en el menú dentro de la pantalla:
   - Competitivo: una escalera de 10 niveles. Cada nivel es un rival más difícil. Tu progreso queda
     guardado: si pierdes, vuelves a intentar el mismo nivel. El ranking muestra el nivel más alto superado.
   - Libre: eliges tu peleador, el rival y la dificultad. No cuenta para el ranking.

   Cada combate es al mejor de 3 rondas de 45 s. La lógica corre a 60 pasos por segundo fijos (no depende
   del computador). El mundo se dibuja en un lienzo de 160 × 120 píxeles que se escala a la pantalla;
   los textos se escriben encima a la resolución real para que se lean nítidos.
   ============================================================= */

const W = 160, H = 120, PISO = 106, PASO = 1000 / 60;
const RONDA_SEG = 45;
const NIVELES = 10;

/* ---------- Peleadores ----------
   vel: caminar (px/paso) · salto · fuerza: multiplica el daño · esp: su ataque especial */
const PELEADORES = [
  { id: 'bit', nombre: 'BIT', lema: 'Estudiante de sistemas', vel: 0.85, salto: 3.6, fuerza: 1, esp: 'proyectil',
    c: { piel: '#f1c27d', pelo: '#4a2c17', top: '#2f7de1', topD: '#1d5aa8', pan: '#3b4a6b', panD: '#2a3550', zap: '#f4f8ff', acc: '#ffd23f', ojo: '#0b1426', proy: '#8fd2ff' } },
  { id: 'root', nombre: 'ROOT', lema: 'Hacker de terminal', vel: 0.95, salto: 3.7, fuerza: 0.9, esp: 'proyectil',
    c: { piel: '#c68642', pelo: '#111', top: '#1f6b3a', topD: '#134526', pan: '#20242e', panD: '#15181f', zap: '#39ff88', acc: '#39ff88', ojo: '#39ff88', proy: '#39ff88' } },
  { id: 'glitch', nombre: 'GLITCH', lema: 'El bug que nadie arregla', vel: 1.05, salto: 3.9, fuerza: 0.95, esp: 'embestida',
    c: { piel: '#e5484d', pelo: '#1a1a1a', top: '#b3202e', topD: '#7d1420', pan: '#1a1a1a', panD: '#0e0e0e', zap: '#1a1a1a', acc: '#1a1a1a', ojo: '#ffe066', proy: '#ff5c7a' } },
  { id: 'firewall', nombre: 'FIREWALL', lema: 'Nada pasa sin permiso', vel: 0.65, salto: 3.2, fuerza: 1.25, esp: 'muro',
    c: { piel: '#e0ac69', pelo: '#2b2b2b', top: '#d9622b', topD: '#9c4119', pan: '#6b3a1e', panD: '#4a2712', zap: '#2b2b2b', acc: '#ffb000', ojo: '#ffb000', proy: '#ff8a1c' } },
  { id: 'cache', nombre: 'CACHE', lema: 'Rápida como la memoria', vel: 1.2, salto: 4, fuerza: 0.85, esp: 'rafaga',
    c: { piel: '#ffdbac', pelo: '#e040fb', top: '#7b3fe4', topD: '#552aa3', pan: '#2b2140', panD: '#1c152b', zap: '#e040fb', acc: '#e040fb', ojo: '#2b2140', proy: '#e040fb' } },
  { id: 'kernel', nombre: 'KERNEL', lema: 'El núcleo de todo', vel: 0.8, salto: 3.5, fuerza: 1.3, esp: 'nucleo', jefe: true,
    c: { piel: '#5a6b8c', pelo: '#1b1030', top: '#3a1f6b', topD: '#25134a', pan: '#25134a', panD: '#180c33', zap: '#180c33', acc: '#ffd23f', ojo: '#5ef0ff', proy: '#5ef0ff' } },
];
const POR_ID = Object.fromEntries(PELEADORES.map((p) => [p.id, p]));
// Escalera del modo competitivo: rival y dificultad (0 a 1) de cada nivel
const ESCALERA = [
  ['glitch', 0.12], ['cache', 0.22], ['root', 0.32], ['firewall', 0.42], ['bit', 0.52],
  ['glitch', 0.62], ['cache', 0.7], ['root', 0.78], ['firewall', 0.86], ['kernel', 0.95],
];
const DIFICULTADES = [['FACIL', 0.2], ['NORMAL', 0.45], ['DIFICIL', 0.7], ['EXPERTO', 0.95]];

/* ---------- Ataques (en pasos de 1/60 s) ---------- */
const ATAQUES = {
  golpe:  { ini: 4, act: 3, rec: 8,  dano: 5,  alcance: 15, altura: 'medio', aturde: 14, empuje: 2.2, sonido: 'golpe' },
  patada: { ini: 7, act: 4, rec: 14, dano: 9,  alcance: 19, altura: 'medio', aturde: 18, empuje: 3,   sonido: 'patada' },
  golpeB: { ini: 4, act: 3, rec: 9,  dano: 4,  alcance: 15, altura: 'bajo',  aturde: 13, empuje: 2,   sonido: 'golpe' },
  barrida:{ ini: 8, act: 4, rec: 16, dano: 8,  alcance: 20, altura: 'bajo',  aturde: 18, empuje: 3,   sonido: 'patada' },
  aerea:  { ini: 3, act: 9, rec: 4,  dano: 8,  alcance: 14, altura: 'alto',  aturde: 16, empuje: 2.5, sonido: 'patada' },
  especial: { ini: 10, act: 6, rec: 18, dano: 13, alcance: 18, altura: 'medio', aturde: 22, empuje: 4, sonido: 'especial' },
};
const COSTO_ESPECIAL = 50;

/* ---------- Teclado ---------- */
const TECLAS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'a', KeyZ: 'a', Space: 'a', Enter: 'a',
  KeyK: 'b', KeyX: 'b', Backspace: 'b',
  KeyL: 'esp', KeyC: 'esp',
};

const lerp = (a, b, t) => a + (b - a) * t;
const azar = Math.random;

function crearFighters(canvas, events = {}) {
  const ctx = canvas.getContext('2d');
  const buf = document.createElement('canvas');
  buf.width = W; buf.height = H;
  const b = buf.getContext('2d');
  const fondo = dibujarFondo();
  const vitrina = document.createElement('canvas');
  vitrina.width = 40; vitrina.height = 36;
  const vitrinaCtx = vitrina.getContext('2d');
  const emit = (n, ...a) => events[n]?.(...a);
  const sonar = (n) => emit('playSound', n);

  let escala = 1;
  let state = 'ready';
  let score = 0;
  let frame = 0, ultimo = 0, acumulado = 0, tic = 0;

  // Lo que se eligió en el menú (se recuerda entre partidas)
  const eleccion = { modo: 0, peleador: 0, rival: 2, dificultad: 1 };
  let fase = 'menu';           // menu | previa | intro | pelea | ko | finRonda | finCombate
  let pantallaMenu = 'modo';   // modo | peleador | rival | dificultad
  let faseT = 0;
  let combate = null;          // { modo, nivel, d, p1, p2, rondas:[a,b], ronda, tiempo, ganadorRonda }
  let proyectiles = [], chispas = [], textos = [];
  let pausaGolpe = 0, temblor = 0;
  const tecla = { left: false, right: false, up: false, down: false, a: false, b: false };
  let ultimaA = -99, ultimaB = -99;

  const progreso = () => Math.max(0, Math.min(NIVELES, Number(events.progreso?.()) || 0));
  const nivelActual = () => Math.min(progreso() + 1, NIVELES);
  const elegibles = () => PELEADORES.filter((p) => !p.jefe || progreso() >= NIVELES);

  /* ---------- Peleador en combate ---------- */
  function crearLuchador(def, x, mira, ia = null, alterno = false) {
    const c = alterno ? { ...def.c, top: def.c.topD, topD: '#222831', pan: '#444c5e' } : def.c;
    return {
      def, c, x, y: 0, vx: 0, vy: 0, mira, vida: 100, vidaVista: 100, energia: 0,
      estado: 'quieto', t: 0, ataque: null, golpeo: false, aturdido: 0, agachado: false, bloqueando: false,
      ia, iaT: 0, iaPlan: null, gano: false,
    };
  }

  function empezarCombate() {
    const modo = eleccion.modo === 0 ? 'competitivo' : 'libre';
    const jugador = elegibles()[Math.min(eleccion.peleador, elegibles().length - 1)];
    let rivalDef, d, nivel = 0;
    if (modo === 'competitivo') {
      nivel = nivelActual();
      const [id, dif] = ESCALERA[nivel - 1];
      rivalDef = POR_ID[id]; d = dif;
    } else {
      rivalDef = PELEADORES[eleccion.rival]; d = DIFICULTADES[eleccion.dificultad][1];
    }
    combate = {
      modo, nivel, d,
      p1: crearLuchador(jugador, 48, 1),
      p2: crearLuchador(rivalDef, 112, -1, { d }, rivalDef.id === jugador.id),
      rondas: [0, 0], ronda: 1, tiempo: RONDA_SEG * 60, ganadorRonda: null,
    };
    score = modo === 'competitivo' ? nivel - 1 : 0;
    emit('onScoreChange', modo === 'competitivo' ? nivel : 0);
    ponerFase('previa');
  }

  function reiniciarRonda() {
    const { p1, p2 } = combate;
    for (const [f, x, m] of [[p1, 48, 1], [p2, 112, -1]]) {
      Object.assign(f, { x, y: 0, vx: 0, vy: 0, mira: m, vida: 100, vidaVista: 100, estado: 'quieto', t: 0, ataque: null, aturdido: 0, agachado: false, bloqueando: false, gano: false });
    }
    combate.tiempo = RONDA_SEG * 60;
    combate.ganadorRonda = null;
    proyectiles = []; chispas = []; textos = [];
  }

  function ponerFase(f) { fase = f; faseT = 0; }

  /* ---------- Paso de la lógica ---------- */
  function paso() {
    tic++;
    faseT++;
    if (fase === 'menu') return;
    if (fase === 'previa') { if (faseT > 100) { reiniciarRonda(); ponerFase('intro'); sonar('ronda'); } return; }
    if (pausaGolpe > 0) { pausaGolpe--; return; }
    if (temblor > 0) temblor--;
    const { p1, p2 } = combate;

    if (fase === 'intro') {
      if (faseT > 80) ponerFase('pelea');
      animarQuietos();
      return;
    }
    if (fase === 'pelea') {
      controlJugador(p1, p2);
      controlIA(p2, p1);
      combate.tiempo--;
      if (combate.tiempo <= 0) terminarRonda(p1.vida === p2.vida ? null : p1.vida > p2.vida ? p1 : p2, 'TIEMPO');
    }
    if (fase === 'ko' || fase === 'finRonda') {
      // Cámara lenta tras el K.O.: solo se mueve un paso de cada tres
      if (fase === 'ko' && faseT % 3) return;
      if (fase === 'ko' && faseT > 100) ponerFase('finRonda');
      if (fase === 'finRonda' && faseT > 80) siguienteRonda();
    }
    for (const [f, o] of [[p1, p2], [p2, p1]]) fisica(f, o);
    separar(p1, p2);
    for (const [f, o] of [[p1, p2], [p2, p1]]) golpes(f, o);
    moverProyectiles();
    p1.vidaVista = Math.max(p1.vida, p1.vidaVista - 0.6);
    p2.vidaVista = Math.max(p2.vida, p2.vidaVista - 0.6);
    chispas = chispas.filter((c) => (c.v -= 1) > 0);
    textos = textos.filter((t) => (t.v -= 1) > 0);
  }

  function animarQuietos() { for (const f of [combate.p1, combate.p2]) f.t++; }

  /* ---------- Controles ---------- */
  function puedeActuar(f) { return !f.ataque && f.aturdido <= 0 && f.estado !== 'ko' && fase === 'pelea'; }

  function controlJugador(f, o) {
    f.mira = o.x >= f.x ? 1 : -1;
    if (!puedeActuar(f)) { f.bloqueando = false; return; }
    const atras = f.mira === 1 ? tecla.left : tecla.right;
    const adelante = f.mira === 1 ? tecla.right : tecla.left;
    mover(f, { atras, adelante, arriba: tecla.up, abajo: tecla.down });
  }

  function mover(f, { atras, adelante, arriba, abajo }) {
    const enSuelo = f.y >= 0;
    f.agachado = enSuelo && abajo;
    f.bloqueando = enSuelo && atras;
    if (!enSuelo) return;
    if (arriba) {
      f.vy = -f.def.salto;
      f.vx = adelante ? f.def.vel * 1.3 * f.mira : atras ? -f.def.vel * 1.3 * f.mira : 0;
      f.estado = 'salto';
      f.agachado = false; f.bloqueando = false;
      return;
    }
    if (f.agachado) { f.vx = 0; f.estado = 'agachado'; return; }
    f.vx = adelante ? f.def.vel * f.mira : atras ? -f.def.vel * 0.75 * f.mira : 0;
    f.estado = f.vx ? 'camina' : 'quieto';
  }

  function atacar(f, tipo) {
    if (!puedeActuar(f)) return false;
    if (tipo === 'especial') {
      if (f.energia < COSTO_ESPECIAL || f.y < 0) return false;
      f.energia -= COSTO_ESPECIAL;
    }
    let nombre = tipo;
    if (tipo === 'golpe' && f.agachado) nombre = 'golpeB';
    if (tipo === 'patada' && f.agachado) nombre = 'barrida';
    if ((tipo === 'golpe' || tipo === 'patada') && f.y < 0) nombre = 'aerea';
    f.ataque = { nombre, ...ATAQUES[nombre], t: 0, golpes: 0 };
    f.golpeo = false;
    f.bloqueando = false;
    if (f.y >= 0) f.vx = 0;
    if (nombre === 'especial') {
      sonar('carga');
      if (f.def.esp === 'rafaga') f.ataque.act = 16;
      if (f.def.esp === 'embestida') f.ataque.act = 14;
    }
    return true;
  }

  // Botones del jugador. A y B a la vez (o L) lanzan el especial.
  function botonJugador(boton) {
    if (fase === 'menu') { menuBoton(boton); return; }
    if (fase !== 'pelea') return;
    const f = combate.p1;
    if (boton === 'esp') { atacar(f, 'especial'); return; }
    if (boton === 'a') ultimaA = tic;
    if (boton === 'b') ultimaB = tic;
    if (Math.abs(ultimaA - ultimaB) <= 6 && f.energia >= COSTO_ESPECIAL) {
      // Si alcanzó a salir el golpe del primer botón, el especial lo reemplaza
      if (f.ataque && f.ataque.t < 4 && f.ataque.nombre !== 'especial') { f.ataque = null; }
      if (atacar(f, 'especial')) return;
    }
    atacar(f, boton === 'a' ? 'golpe' : 'patada');
  }

  /* ---------- Inteligencia del rival ---------- */
  function controlIA(f, o) {
    f.mira = o.x >= f.x ? 1 : -1;
    const d = f.ia.d;
    if (!puedeActuar(f)) { f.bloqueando = false; return; }
    const dist = Math.abs(o.x - f.x);
    const amenaza = (o.ataque && o.ataque.t < o.ataque.ini + o.ataque.act && dist < o.ataque.alcance + 10)
      || proyectiles.some((p) => p.duenio === o && Math.abs(p.x - f.x) < 30 && Math.sign(f.x - p.x) === Math.sign(p.vx));
    // Defensa: reacciona según la dificultad
    if (amenaza && f.y >= 0 && azar() < lerp(0.04, 0.5, d)) {
      const bajo = o.ataque?.altura === 'bajo';
      const alto = o.ataque?.altura === 'alto';
      if (!o.ataque && azar() < d * 0.5) { mover(f, { arriba: true, adelante: true }); return; }   // salta el proyectil
      mover(f, { atras: true, abajo: bajo && !alto });
      f.iaT = Math.round(lerp(14, 6, d));
      return;
    }
    if (f.iaT-- > 0 && f.iaPlan) { mover(f, f.iaPlan); return; }
    f.iaT = Math.round(lerp(26, 5, d) + azar() * lerp(14, 4, d));
    f.iaPlan = null;
    // Ataque si está en rango
    if (dist < 21 && azar() < lerp(0.35, 0.85, d)) {
      if (f.energia >= COSTO_ESPECIAL && azar() < d * 0.5) { atacar(f, 'especial'); return; }
      const r = azar();
      const tipo = dist < 15 ? (r < 0.5 ? 'golpe' : 'patada') : 'patada';
      if (o.bloqueando && !o.agachado && azar() < d) f.agachado = true;    // contra el bloqueo alto, ataque bajo
      atacar(f, tipo);
      return;
    }
    // Proyectil a distancia
    if (dist > 50 && f.energia >= COSTO_ESPECIAL && ['proyectil', 'nucleo'].includes(f.def.esp) && azar() < d * 0.6) { atacar(f, 'especial'); return; }
    // Acercarse, saltar encima o retroceder
    const r = azar();
    if (dist > 24) f.iaPlan = r < 0.12 * d && dist < 60 ? { arriba: true, adelante: true } : { adelante: true };
    else if (r < 0.25 * (1 - d)) f.iaPlan = {};                          // se queda quieto (error de principiante)
    else if (r < 0.45) f.iaPlan = { atras: true };
    else f.iaPlan = { adelante: true };
    mover(f, f.iaPlan);
  }

  /* ---------- Física, choques y golpes ---------- */
  function fisica(f, o) {
    f.t++;
    if (f.aturdido > 0) {
      f.aturdido--;
      if (f.aturdido === 0 && f.estado !== 'ko') f.estado = 'quieto';
    }
    if (f.ataque) {
      const a = f.ataque;
      a.t++;
      if (a.nombre === 'especial' && a.t === a.ini) iniciarEspecial(f);
      if (a.t >= a.ini + a.act + a.rec) { f.ataque = null; if (f.y >= 0) f.estado = f.agachado ? 'agachado' : 'quieto'; }
    }
    f.x += f.vx;
    if (f.y < 0 || f.vy < 0) {
      f.vy += 0.22;
      f.y += f.vy;
      if (f.y >= 0) { f.y = 0; f.vy = 0; f.vx = 0; if (f.estado !== 'ko') f.estado = 'quieto'; if (f.ataque?.nombre === 'aerea') f.ataque = null; }
    } else if (!f.ataque && f.aturdido <= 0 && f.estado !== 'ko' && fase !== 'pelea') {
      f.vx = 0;
    }
    if (f.estado === 'ko' && f.y >= 0) f.vx *= 0.85;
    if (f.aturdido > 0 && f.y >= 0) f.vx *= 0.8;
    f.x = Math.max(10, Math.min(W - 10, f.x));
    if (f.estado === 'ko' || f.gano) return;
    f.mira = o.x >= f.x ? 1 : -1;
  }

  function separar(a, c) {
    if (Math.abs(a.y - c.y) > 20) return;
    const dx = c.x - a.x;
    const min = 11;
    if (Math.abs(dx) < min) {
      const empuje = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x -= empuje; c.x += empuje;
      a.x = Math.max(10, Math.min(W - 10, a.x)); c.x = Math.max(10, Math.min(W - 10, c.x));
    }
  }

  function iniciarEspecial(f) {
    const tipo = f.def.esp;
    if (tipo === 'proyectil' || tipo === 'nucleo') {
      const grande = tipo === 'nucleo';
      proyectiles.push({ duenio: f, x: f.x + f.mira * 10, y: -18, vx: f.mira * (grande ? 1.5 : 2.1), dano: (grande ? 15 : 11) * f.def.fuerza, r: grande ? 5 : 3, color: f.c.proy, t: 0 });
      f.ataque.alcance = 0;            // el golpe lo da el proyectil
    } else if (tipo === 'embestida') {
      f.vx = f.mira * 3.4;
    } else if (tipo === 'rafaga') {
      f.vx = f.mira * 2.2;
    }
  }

  function bloquea(def, altura) {
    if (!def.bloqueando || def.aturdido > 0 || def.ataque || def.y < 0) return false;
    if (altura === 'bajo') return def.agachado;
    if (altura === 'alto') return !def.agachado;
    return true;
  }

  function golpes(f, o) {
    const a = f.ataque;
    if (!a || a.alcance <= 0 || o.estado === 'ko') return;
    const activo = a.t >= a.ini && a.t < a.ini + a.act;
    if (!activo) return;
    const multi = f.def.esp === 'rafaga' && a.nombre === 'especial';
    if (f.golpeo && !(multi && a.golpes < 3 && (a.t - a.ini) % 5 === 0)) return;
    const dx = (o.x - f.x) * f.mira;
    if (dx < -2 || dx > a.alcance) return;
    // Alturas: los bajos no alcanzan a alguien en el aire; los de pie alcanzan saltos bajos
    if (a.altura === 'bajo' && o.y < -4) return;
    if (a.altura !== 'alto' && o.y < -16) return;
    if (a.nombre === 'aerea' && f.y < -24) return;
    f.golpeo = true;
    a.golpes++;
    let dano = a.dano * f.def.fuerza * (multi ? 0.42 : 1);
    if (f.def.esp === 'muro' && a.nombre === 'especial') dano *= 1.1;
    impacto(o, f, dano, a, f.x + f.mira * Math.min(dx, a.alcance - 2), -18 + (a.altura === 'bajo' ? 12 : 0) + f.y);
  }

  function impacto(o, atacante, dano, a, cx, cy) {
    if (bloquea(o, a.altura)) {
      o.vida = Math.max(0, o.vida - (a.nombre === 'especial' || a.nombre === 'proyectil' ? 2 : 0));
      o.aturdido = Math.round(a.aturde * 0.6);
      o.estado = 'bloqueo';
      o.vx = atacante.mira * a.empuje * 0.8;
      o.energia = Math.min(100, o.energia + 3);
      chispa(cx, cy, '#8fd2ff', 4);
      sonar('bloqueo');
      pausaGolpe = 3;
    } else {
      o.vida = Math.max(0, o.vida - dano);
      o.aturdido = a.aturde;
      o.estado = 'golpeado';
      o.ataque = null;
      o.bloqueando = false;
      o.vx = atacante.mira * a.empuje;
      if (o.y < 0) { o.vy = -1.6; }
      atacante.energia = Math.min(100, atacante.energia + 9);
      o.energia = Math.min(100, o.energia + 5);
      chispa(cx, cy, '#ffd23f', a.nombre === 'especial' ? 10 : 6);
      textos.push({ txt: String(Math.round(dano)), x: cx, y: cy - 4, v: 40 });
      sonar(a.sonido || 'golpe');
      pausaGolpe = a.nombre === 'especial' ? 8 : 5;
      temblor = a.nombre === 'especial' ? 8 : 4;
    }
    if (o.vida <= 0 && fase === 'pelea') ko(o, atacante);
  }

  function chispa(x, y, color, n) {
    for (let i = 0; i < n; i++) chispas.push({ x, y, vx: (azar() - 0.5) * 3, vy: (azar() - 0.8) * 2.5, color, v: 12 + Math.floor(azar() * 8) });
  }

  function moverProyectiles() {
    const { p1, p2 } = combate;
    for (const p of proyectiles) {
      p.x += p.vx; p.t++;
      const o = p.duenio === p1 ? p2 : p1;
      if (o.estado !== 'ko' && Math.abs(o.x - p.x) < p.r + 4 && o.y > -14 - p.r) {
        impacto(o, p.duenio, p.dano, { nombre: 'proyectil', altura: 'medio', aturde: 20, empuje: 3.2, sonido: 'especial' }, p.x, p.y);
        p.fin = true;
      }
      // Dos proyectiles que chocan se anulan
      for (const q of proyectiles) if (q !== p && q.duenio !== p.duenio && Math.abs(q.x - p.x) < p.r + q.r) { p.fin = q.fin = true; chispa(p.x, p.y, '#fff', 6); }
    }
    proyectiles = proyectiles.filter((p) => !p.fin && p.x > -10 && p.x < W + 10);
  }

  /* ---------- Rondas ---------- */
  function ko(o, ganador) {
    o.estado = 'ko';
    o.vy = -2.2; o.y = Math.min(o.y, -0.1);
    o.vx = ganador.mira * 1.6;
    sonar('ko');
    terminarRonda(ganador, 'K.O.');
  }

  function terminarRonda(ganador, como) {
    const { p1, p2 } = combate;
    combate.ganadorRonda = ganador;
    combate.como = como;
    if (ganador) { combate.rondas[ganador === p1 ? 0 : 1]++; ganador.gano = true; ganador.ataque = null; ganador.estado = 'gana'; ganador.vx = 0; }
    for (const f of [p1, p2]) { f.bloqueando = false; f.ataque = f.estado === 'ko' ? null : f.ataque; }
    ponerFase(como === 'K.O.' ? 'ko' : 'finRonda');
  }

  function siguienteRonda() {
    const [a, c] = combate.rondas;
    if (a >= 2 || c >= 2 || combate.ronda >= 5) { finCombate(a > c); return; }
    combate.ronda++;
    reiniciarRonda();
    ponerFase('intro');
    sonar('ronda');
  }

  function finCombate(gano) {
    ponerFase('finCombate');
    state = 'over';
    emit('onStateChange');
    const { modo, nivel, p2 } = combate;
    if (modo === 'competitivo') {
      if (gano) {
        score = nivel;
        sonar('record');
        emit('onEnd', nivel, true, '', {
          titulo: nivel >= NIVELES ? '¡Campeón!' : `¡Nivel ${nivel} superado!`,
          mensaje: nivel >= NIVELES ? 'Venciste al Kernel. Ya puedes usarlo en modo libre.' : `Siguiente: nivel ${nivel + 1} contra ${POR_ID[ESCALERA[nivel][0]].nombre}`,
        });
      } else {
        score = 0;
        sonar('over');
        emit('onEnd', 0, false, '', { titulo: 'Perdiste', mensaje: `${p2.def.nombre} te ganó en el nivel ${nivel}. ¡Vuelve a intentarlo!` });
      }
    } else {
      score = 0;
      sonar(gano ? 'record' : 'over');
      emit('onEnd', 0, gano, '', { titulo: gano ? '¡Ganaste!' : 'Perdiste', mensaje: 'Modo libre: no cuenta para el ranking.' });
    }
  }

  /* ---------- Menú ---------- */
  function menuMover(dir) {
    const lista = elegibles();
    if (pantallaMenu === 'modo' && (dir === 'up' || dir === 'down')) { eleccion.modo = 1 - eleccion.modo; sonar('menu'); }
    if (pantallaMenu === 'peleador' && (dir === 'left' || dir === 'right')) { eleccion.peleador = (eleccion.peleador + (dir === 'right' ? 1 : -1) + lista.length) % lista.length; sonar('menu'); }
    if (pantallaMenu === 'rival' && (dir === 'left' || dir === 'right')) { eleccion.rival = (eleccion.rival + (dir === 'right' ? 1 : -1) + lista.length) % lista.length; sonar('menu'); }
    if (pantallaMenu === 'dificultad' && (dir === 'up' || dir === 'down')) { eleccion.dificultad = (eleccion.dificultad + (dir === 'down' ? 1 : -1) + 4) % 4; sonar('menu'); }
  }
  function menuBoton(boton) {
    const atras = { peleador: 'modo', rival: 'peleador', dificultad: 'rival' };
    if (boton === 'b') { if (atras[pantallaMenu]) { pantallaMenu = atras[pantallaMenu]; sonar('menu'); } return; }
    if (boton !== 'a') return;
    sonar('elegir');
    eleccion.peleador = Math.min(eleccion.peleador, elegibles().length - 1);
    eleccion.rival = Math.min(eleccion.rival, elegibles().length - 1);
    if (pantallaMenu === 'modo') pantallaMenu = 'peleador';
    else if (pantallaMenu === 'peleador') { if (eleccion.modo === 0) empezarCombate(); else pantallaMenu = 'rival'; }
    else if (pantallaMenu === 'rival') pantallaMenu = 'dificultad';
    else if (pantallaMenu === 'dificultad') empezarCombate();
  }

  /* ---------- Bucle ---------- */
  function bucle(ahora) {
    if (state !== 'playing') { frame = 0; dibujar(); return; }
    acumulado += Math.min(ahora - ultimo, 250);
    ultimo = ahora;
    while (acumulado >= PASO && state === 'playing') { acumulado -= PASO; paso(); }
    dibujar();
    frame = requestAnimationFrame(bucle);
  }
  function arrancar() { ultimo = performance.now(); acumulado = 0; if (!frame) frame = requestAnimationFrame(bucle); }

  /* ---------- Dibujo ---------- */
  function rect(x, y, w, h, color) { b.fillStyle = color; b.fillRect(Math.round(x), Math.round(y), w, h); }

  function dibujar() {
    b.clearRect(0, 0, W, H);
    b.drawImage(fondo, 0, 0);
    // Luces de los racks que parpadean
    for (let i = 0; i < 18; i++) {
      const on = ((tic >> 4) + i * 7) % 5 < 2;
      rect(14 + (i % 6) * 4 + (i > 11 ? 104 : i > 5 ? 52 : 0) - (i > 5 && i <= 11 ? 0 : 0), 42 + (i % 3) * 9, 1, 1, on ? (i % 4 ? '#39ff88' : '#ffb000') : '#1b2a44');
    }
    if (fase === 'menu') {
      // Antes de empezar solo se ve el escenario: el menú aparece al presionar A
      if (state === 'playing') { dibujarMenu(); return; }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
      return;
    }
    const { p1, p2 } = combate;
    for (const f of [p2, p1]) sombra(f);
    for (const f of [p2, p1]) dibujarLuchador(b, f, Math.round(f.x), PISO + Math.round(f.y), 1);
    for (const p of proyectiles) dibujarProyectil(p);
    for (const c of chispas) { c.x += c.vx; c.y += c.vy; c.vy += 0.15; rect(c.x, PISO + c.y, 1, 1, c.color); }
    hud();
    // Al lienzo real, escalado y con temblor
    const sx = temblor ? Math.round((azar() - 0.5) * 3 * escala) : 0;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(buf, sx, 0, canvas.width, canvas.height);
    textosHud();
  }

  function sombra(f) {
    const ancho = Math.max(6, 12 + f.y / 4);
    b.fillStyle = 'rgba(0,0,0,.35)';
    b.fillRect(Math.round(f.x - ancho / 2), PISO, Math.round(ancho), 2);
  }

  function dibujarProyectil(p) {
    const x = Math.round(p.x), y = PISO + Math.round(p.y);
    const pul = (p.t >> 2) % 2;
    b.fillStyle = p.color;
    if (p.r > 3) {
      // Núcleo: un rombo grande que late
      for (let i = -p.r; i <= p.r; i++) { const w = (p.r - Math.abs(i)) * 2 + 1 + pul; b.fillRect(x - Math.floor(w / 2), y + i, w, 1); }
      rect(x - 1, y - 1, 3, 3, '#ffffff');
    } else {
      // Llaves de código { } que avanzan
      const s = Math.sign(p.vx);
      rect(x - 3, y - 3, 1, 7, p.color); rect(x - 2, y - 3, 1, 1, p.color); rect(x - 2, y + 3, 1, 1, p.color); rect(x - 4, y, 1, 1, p.color);
      rect(x + 3, y - 3, 1, 7, p.color); rect(x + 2, y - 3, 1, 1, p.color); rect(x + 2, y + 3, 1, 1, p.color); rect(x + 4, y, 1, 1, p.color);
      rect(x - s * (6 + pul), y, 2, 1, p.color);
    }
  }

  function hud() {
    if (!combate) return;
    const { p1, p2 } = combate;
    barra(6, 4, p1, 1);
    barra(W - 6 - 60, 4, p2, -1);
    // Rondas ganadas
    for (let i = 0; i < 2; i++) {
      rect(6 + i * 5, 14, 3, 3, i < combate.rondas[0] ? '#ffd23f' : '#2a3a5c');
      rect(W - 9 - i * 5, 14, 3, 3, i < combate.rondas[1] ? '#ffd23f' : '#2a3a5c');
    }
    // Energía del especial
    energia(6, 112, p1);
    energia(W - 6 - 40, 112, p2);
  }
  function barra(x, y, f, lado) {
    rect(x - 1, y - 1, 62, 8, '#05070d');
    rect(x, y, 60, 6, '#3a0d16');
    const ancho = (v) => Math.round(60 * v / 100);
    const pinta = (w, color) => { if (lado === 1) rect(x + 60 - w, y, w, 6, color); else rect(x, y, w, 6, color); };
    pinta(ancho(f.vidaVista), '#ff5c5c');
    pinta(ancho(f.vida), f.vida > 30 ? '#ffd23f' : '#ff8a1c');
    rect(x, y, 60, 1, 'rgba(255,255,255,.25)');
  }
  function energia(x, y, f) {
    rect(x - 1, y - 1, 42, 5, '#05070d');
    rect(x, y, 40, 3, '#1b2a44');
    const w = Math.round(40 * f.energia / 100);
    const lleno = f.energia >= COSTO_ESPECIAL;
    rect(x, y, w, 3, lleno ? ((tic >> 3) % 2 ? '#5ef0ff' : '#2fa8ff') : '#2f6fb3');
    rect(x + 20, y, 1, 3, '#05070d');
  }

  /* Textos sobre el lienzo real (la fuente de píxeles se ve nítida a cualquier escala) */
  function texto(t, x, y, tam, color, alinear = 'center', sombraColor = '#05070d') {
    ctx.font = `${Math.max(6, Math.round(tam * escala))}px 'Press Start 2P', monospace`;
    ctx.textAlign = alinear;
    ctx.textBaseline = 'middle';
    if (sombraColor) { ctx.fillStyle = sombraColor; ctx.fillText(t, (x + 0.6) * escala, (y + 0.6) * escala); }
    ctx.fillStyle = color;
    ctx.fillText(t, x * escala, y * escala);
  }

  function textosHud() {
    const { p1, p2 } = combate;
    texto(p1.def.nombre, 6, 22, 4, '#ffffff', 'left');
    texto(p2.def.nombre, W - 6, 22, 4, '#ffffff', 'right');
    const seg = Math.ceil(combate.tiempo / 60);
    texto(String(seg).padStart(2, '0'), W / 2, 8, 7, seg <= 10 ? '#ff5c5c' : '#ffffff');
    texto(combate.modo === 'competitivo' ? `NIVEL ${combate.nivel}` : 'LIBRE', W / 2, 16, 3, '#7ee081');
    if (p1.energia >= COSTO_ESPECIAL && fase === 'pelea' && (tic >> 4) % 2) texto('A+B', 49, 113, 3, '#5ef0ff', 'left');
    for (const t of textos) texto(t.txt, t.x, PISO + t.y - (40 - t.v) / 4, 4, '#ffffff');
    if (fase === 'previa') {
      ctx.fillStyle = 'rgba(5,7,13,.6)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      texto(combate.modo === 'competitivo' ? `NIVEL ${combate.nivel}` : 'MODO LIBRE', W / 2, 44, 8, '#ffd23f');
      texto(`${p1.def.nombre}  VS  ${p2.def.nombre}`, W / 2, 62, 6, '#ffffff');
      texto(p2.def.lema.toUpperCase(), W / 2, 76, 3.5, '#8fd2ff');
    }
    if (fase === 'intro') {
      if (faseT < 50) texto(`RONDA ${combate.ronda}`, W / 2, 52, 9, '#ffd23f');
      else texto('¡EJECUTA!', W / 2, 52, 10, '#ff5c5c');
    }
    if (fase === 'ko' && faseT < 100) texto(combate.como, W / 2, 50, 14, '#ff5c5c');
    if (fase === 'finRonda' || fase === 'finCombate') {
      const g = combate.ganadorRonda;
      texto(g ? `${g.def.nombre} GANA` : 'EMPATE', W / 2, 50, 8, g === p1 ? '#7ee081' : g ? '#ff8a8a' : '#ffffff');
      if (combate.como === 'TIEMPO') texto('SE ACABO EL TIEMPO', W / 2, 64, 4, '#ffd23f');
    }
  }

  function dibujarMenu() {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(5,7,13,.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    texto('SYSTEM', W / 2, 13, 9, '#5ef0ff', 'center', '#1d5aa8');
    texto('FIGHTERS', W / 2, 25, 9, '#ffd23f', 'center', '#b5370f');
    const parpadeo = (tic >> 4) % 2;
    if (pantallaMenu === 'modo') {
      const nivel = progreso();
      const opciones = [
        ['COMPETITIVO', nivel >= NIVELES ? 'CAMPEON · REVANCHA' : `NIVEL ${nivelActual()} DE ${NIVELES}`],
        ['LIBRE', 'ELIGE RIVAL Y DIFICULTAD'],
      ];
      opciones.forEach(([t, sub], i) => {
        const y = 50 + i * 26;
        const sel = eleccion.modo === i;
        if (sel) { ctx.fillStyle = 'rgba(47,168,255,.18)'; ctx.fillRect(18 * escala, (y - 8) * escala, 124 * escala, 22 * escala); }
        texto(`${sel ? '▶ ' : '  '}${t}`, 24, y, 6, sel ? '#ffffff' : '#7d8bb0', 'left');
        texto(sub, 36, y + 9, 3.5, sel ? '#7ee081' : '#4f5b78', 'left');
      });
      texto(parpadeo ? 'A ELEGIR' : '', W / 2, 110, 4, '#7ee081');
      return;
    }
    if (pantallaMenu === 'dificultad') {
      texto('DIFICULTAD', W / 2, 42, 6, '#ffffff');
      DIFICULTADES.forEach(([t], i) => {
        const sel = eleccion.dificultad === i;
        texto(`${sel ? '▶ ' : ''}${t}`, W / 2, 58 + i * 11, 5, sel ? '#ffd23f' : '#7d8bb0');
      });
      texto('A JUGAR · B ATRAS', W / 2, 110, 3.5, '#7ee081');
      return;
    }
    // Elegir peleador o rival: el peleador grande al centro y flechas a los lados
    const lista = elegibles();
    const i = pantallaMenu === 'peleador' ? eleccion.peleador : eleccion.rival;
    const def = lista[Math.min(i, lista.length - 1)];
    texto(pantallaMenu === 'peleador' ? 'TU PELEADOR' : 'TU RIVAL', W / 2, 37, 5, '#ffffff');
    // El peleador se dibuja en un lienzo pequeño y se amplía al centro
    const muestra = { def, c: def.c, x: 0, y: 0, mira: pantallaMenu === 'peleador' ? 1 : -1, estado: 'quieto', t: tic, vida: 100 };
    vitrinaCtx.clearRect(0, 0, 40, 36);
    dibujarLuchador(vitrinaCtx, muestra, 20, 35, 1);
    const zoom = 1.5;
    ctx.drawImage(vitrina, (W / 2 - 20 * zoom) * escala, 42 * escala, 40 * zoom * escala, 36 * zoom * escala);
    texto('◀', 34, 68, 7, parpadeo ? '#ffd23f' : '#b38a1f');
    texto('▶', W - 34, 68, 7, parpadeo ? '#ffd23f' : '#b38a1f');
    texto(def.nombre, W / 2, 99, 6, '#ffd23f');
    texto(def.lema.toUpperCase(), W / 2, 107, 3, '#8fd2ff');
    texto(eleccion.modo === 0 && pantallaMenu === 'peleador' ? `A NIVEL ${nivelActual()} · B ATRAS` : 'A ELEGIR · B ATRAS', W / 2, 116, 3, '#7ee081');
    if (!lista.includes(POR_ID.kernel) && pantallaMenu !== 'peleador') texto('VENCE EL NIVEL 10 PARA USAR AL KERNEL', W / 2, 30, 2.6, '#7d8bb0');
  }

  /* ---------- Un peleador en pixel art, dibujado por partes ----------
     (x, y) son sus pies. Todo se dibuja mirando a la derecha y se refleja si mira a la izquierda. */
  function dibujarLuchador(g, f, x, y, s) {
    const c = f.c;
    const m = f.mira;
    const r = (lx, ly, w, h, color) => { g.fillStyle = color; g.fillRect(m === 1 ? x + lx * s : x - (lx + w) * s, y + ly * s, w * s, h * s); };
    const a = f.ataque;
    const fase = a ? (a.t < a.ini ? 'carga' : a.t < a.ini + a.act ? 'golpe' : 'vuelta') : null;
    const nombreA = a?.nombre;

    if (f.estado === 'ko' && f.y >= 0) {
      // Tirado en el piso
      r(-14, -5, 10, 4, c.pan); r(-4, -6, 9, 5, c.top); r(5, -7, 6, 6, c.piel); r(9, -6, 1, 1, c.ojo); r(7, -8, 4, 2, c.pelo);
      return;
    }
    const enAire = f.y < 0;
    const agachado = (f.agachado || nombreA === 'golpeB' || nombreA === 'barrida') && !enAire;
    const k = agachado ? 5 : 0;
    const bob = f.estado === 'quieto' && (f.t >> 4) % 2 ? 1 : 0;
    const golpeado = f.estado === 'golpeado';
    const lean = golpeado ? -1 : nombreA === 'patada' && fase === 'golpe' ? -1 : 0;
    const paso2 = (f.t >> 3) % 2;
    const kick = (nombreA === 'patada' || nombreA === 'aerea') && fase === 'golpe';
    const barrida = nombreA === 'barrida' && fase === 'golpe';
    const yb = k + bob;

    // Brazo de atrás
    if (golpeado) { r(-7 + lean, -19 + yb, 2, 4, c.topD); r(-8 + lean, -16 + yb, 2, 3, c.piel); }
    else if (f.gano) { r(-6, -19 + yb, 2, 5, c.topD); }
    else { r(-5 + lean, -19 + yb, 2, 4, c.topD); r(-4 + lean, -16 + yb, 5, 2, c.piel); }

    // Piernas
    if (enAire) {
      r(-4, -9, 3, 5, c.panD); r(-4, -5, 3, 2, c.zap);
      if (kick) { r(0, -9, 11, 3, c.pan); r(10, -10, 3, 4, c.zap); }
      else { r(0, -10, 5, 3, c.pan); r(3, -8, 3, 4, c.pan); r(3, -5, 4, 2, c.zap); }
    } else if (agachado) {
      r(-5, -5, 4, 5, c.panD); r(-6, -2, 5, 2, c.zap);
      if (barrida) { r(1, -3, 13, 3, c.pan); r(13, -4, 3, 4, c.zap); }
      else { r(1, -5, 5, 3, c.pan); r(4, -5, 3, 5, c.pan); r(4, -2, 4, 2, c.zap); }
    } else if (kick) {
      r(-4, -10, 3, 10, c.panD); r(-5, -2, 4, 2, c.zap);
      r(1, -12, 12, 3, c.pan); r(12, -13, 3, 4, c.zap);
    } else {
      const abre = f.estado === 'camina' ? (paso2 ? 1 : -1) : 0;
      r(-4 - abre, -10, 3, 10, c.panD); r(-5 - abre, -2, 4, 2, c.zap);
      r(1 + abre, -10, 3, 10, c.pan); r(1 + abre, -2, 4, 2, c.zap);
    }

    // Torso (Kernel lleva túnica larga)
    if (f.def.id === 'kernel') {
      r(-5 + lean, -20 + yb, 10, agachado ? 14 : 17, c.top); r(-5 + lean, -20 + yb, 2, agachado ? 14 : 17, c.topD);
      for (let i = 0; i < 3; i++) r(-1 + lean + i * 2, -16 + yb + i * 3, 1, 2, c.ojo);
    } else {
      r(-4 + lean, -20 + yb, 8, 10, c.top); r(-4 + lean, -20 + yb, 2, 10, c.topD);
      r(-4 + lean, -11 + yb, 8, 1, c.acc);
      if (f.def.id === 'glitch') { r(-4 + lean, -17 + yb, 8, 1, '#1a1a1a'); r(-4 + lean, -14 + yb, 8, 1, '#1a1a1a'); }
      if (f.def.id === 'firewall') { r(-2 + lean, -18 + yb, 1, 2, c.topD); r(1 + lean, -15 + yb, 1, 2, c.topD); r(-4 + lean, -16 + yb, 8, 1, c.topD); }
    }

    // Cabeza
    const hx = lean + (golpeado ? -1 : 0);
    const hy = -28 + yb;
    r(-3 + hx, hy, 7, 7, c.piel);
    r(1 + hx, hy + 2, 2, 2, golpeado ? '#ffffff' : c.ojo);
    if (!golpeado) r(2 + hx, hy + 5, 2, 1, '#5a2a2a');
    accesorio(r, f.def.id, c, hx, hy);

    // Brazo de adelante
    const golpeando = fase === 'golpe';
    if (f.gano) { r(3, -26 + yb, 2, 7, c.top); r(3, -28 + yb, 3, 3, c.piel); }
    else if (golpeado) { r(-1 + lean, -19 + yb, 2, 4, c.top); r(-2 + lean, -16 + yb, 2, 3, c.piel); }
    else if (f.estado === 'bloqueo' || (f.bloqueando && !a)) { r(4, -24 + yb, 3, 9, c.piel); r(3, -20 + yb, 2, 4, c.top); }
    else if (nombreA === 'especial' && fase !== 'vuelta') {
      const ex = fase === 'golpe' ? 8 : 4;
      r(3, -19 + yb, ex, 2, c.top); r(3, -16 + yb, ex, 2, c.topD);
      r(3 + ex, -20 + yb, 3, 6, c.piel);
      if (fase === 'golpe' && f.def.esp === 'muro') { for (let i = 0; i < 4; i++) r(10 + i * 2, -26 + yb + ((f.t + i) % 3), 2, 26 - ((f.t + i) % 3), i % 2 ? c.proy : '#ffd23f'); }
      if (fase === 'golpe' && (f.def.esp === 'embestida' || f.def.esp === 'rafaga')) { r(-12, -18 + yb, 6, 1, c.proy); r(-14, -12 + yb, 8, 1, c.proy); r(-10, -24 + yb, 5, 1, c.proy); }
      if (fase === 'carga' && (f.t >> 1) % 2) r(6 + ex, -18 + yb, 2, 2, c.proy);
    } else if ((nombreA === 'golpe' || nombreA === 'golpeB') && golpeando) {
      r(3, -19 + yb, 8, 2, c.top); r(10, -20 + yb, 3, 3, c.piel);
    } else if ((nombreA === 'golpe' || nombreA === 'golpeB') && fase === 'carga') {
      r(3, -19 + yb, 4, 2, c.top); r(6, -20 + yb, 3, 3, c.piel);
    } else {
      r(3 + lean, -19 + yb, 2, 4, c.top); r(4 + lean, -17 + yb, 5, 2, c.piel);
    }
  }

  function accesorio(r, id, c, hx, hy) {
    if (id === 'bit') { r(-3 + hx, hy - 1, 7, 2, c.pelo); r(-4 + hx, hy - 2, 9, 1, '#20242e'); r(-4 + hx, hy + 1, 2, 3, c.acc); }
    else if (id === 'root') { r(-4 + hx, hy - 2, 9, 3, c.top); r(-4 + hx, hy + 1, 2, 6, c.top); r(0 + hx, hy + 2, 4, 1, c.ojo); }
    else if (id === 'glitch') { r(-1 + hx, hy - 3, 1, 3, '#1a1a1a'); r(2 + hx, hy - 4, 1, 4, '#1a1a1a'); r(-2 + hx, hy - 4, 1, 1, '#ffe066'); r(3 + hx, hy - 5, 1, 1, '#ffe066'); }
    else if (id === 'firewall') { r(-4 + hx, hy - 2, 9, 4, c.top); r(0 + hx, hy + 2, 4, 2, c.acc); r(-4 + hx, hy + 2, 2, 4, c.topD); }
    else if (id === 'cache') { r(-4 + hx, hy - 1, 8, 3, c.pelo); r(-6 + hx, hy + 1, 2, 6, c.pelo); r(-5 + hx, hy + 2, 1, 1, '#ffd23f'); }
    else if (id === 'kernel') {
      r(-4 + hx, hy - 1, 9, 3, c.top); r(-4 + hx, hy + 1, 2, 7, c.top);
      r(-3 + hx, hy - 3, 7, 1, c.acc); r(-3 + hx, hy - 4, 1, 1, c.acc); r(0 + hx, hy - 5, 1, 2, c.acc); r(3 + hx, hy - 4, 1, 1, c.acc);
    }
  }

  /* ---------- Lo que usa la consola ---------- */
  function resize() {
    const ancho = canvas.clientWidth;
    if (!ancho) return;
    const dens = window.devicePixelRatio || 1;
    canvas.width = Math.round(ancho * dens);
    canvas.height = Math.round(ancho * H / W * dens);
    escala = canvas.width / W;
    ctx.imageSmoothingEnabled = false;
    dibujar();
  }
  function start() {
    state = 'playing';
    fase = 'menu';
    pantallaMenu = 'modo';
    combate = null;
    score = 0;
    Object.keys(tecla).forEach((k) => { tecla[k] = false; });
    emit('onScoreChange', nivelActual());
    sonar('start');
    arrancar();
  }
  function pause() { if (state === 'playing') { state = 'paused'; Object.keys(tecla).forEach((k) => { tecla[k] = false; }); } }
  function resume() { if (state === 'paused') { state = 'playing'; arrancar(); } }

  function entrada(control, presionado) {
    if (state !== 'playing') return;
    if (control in tecla && control !== 'a' && control !== 'b') tecla[control] = presionado;
    if (!presionado) return;
    if (fase === 'menu') {
      if (['up', 'down', 'left', 'right'].includes(control)) menuMover(control);
      else menuBoton(control === 'esp' ? 'a' : control);
      return;
    }
    if (control === 'a' || control === 'b' || control === 'esp') botonJugador(control);
  }
  function key(code, presionado) {
    const control = TECLAS[code];
    if (!control) return false;
    entrada(control, presionado);
    return true;
  }
  function press(boton, presionado) { entrada(boton, presionado); }

  dibujar();
  return {
    get state() { return state; },
    get score() { return score; },
    start, pause, resume, key, press, resize, draw: dibujar,
    tap: () => entrada('a', true),
  };
}

/* Escenario: un cuarto de servidores (se dibuja una sola vez) */
function dibujarFondo() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  r(0, 0, W, H, '#0a1430');
  for (let y = 0; y < 70; y += 6) r(0, y, W, 1, '#0d1938');
  // Ventana con la ciudad de noche al fondo
  r(62, 10, 36, 26, '#132653'); r(62, 10, 36, 1, '#24407a');
  for (let i = 0; i < 9; i++) r(64 + i * 4, 36 - (5 + (i * 7) % 14), 3, 5 + (i * 7) % 14, '#0b1a3c');
  r(79, 10, 1, 26, '#24407a'); r(62, 22, 36, 1, '#24407a');
  // Racks de servidores
  for (const x0 of [10, 62, 114]) {
    if (x0 === 62) continue;
    r(x0, 36, 36, 70, '#111d36'); r(x0, 36, 36, 2, '#22355c');
    for (let y = 40; y < 100; y += 9) { r(x0 + 2, y, 32, 7, '#16264a'); r(x0 + 2, y + 6, 32, 1, '#0b1428'); r(x0 + 26, y + 2, 6, 3, '#0b1428'); }
  }
  r(56, 40, 48, 66, '#0e1830');
  r(60, 44, 40, 24, '#05101f'); // monitor
  for (let i = 0; i < 5; i++) r(63, 47 + i * 4, 8 + ((i * 13) % 22), 1, ['#39ff88', '#2fa8ff', '#ffd23f', '#8fd2ff', '#e040fb'][i]);
  r(78, 68, 4, 6, '#0b1428');
  // Piso con baldosas y reflejo
  r(0, PISO, W, H - PISO, '#14213f');
  r(0, PISO, W, 1, '#2fa8ff');
  for (let x = 0; x < W; x += 16) r(x, PISO + 1, 1, H - PISO, '#1b2a50');
  r(0, PISO + 7, W, 1, '#1b2a50');
  return c;
}

/* ---------- Cartucho para la consola ---------- */
export const FIGHTERS_CARTRIDGE = {
  id: 'fighters',
  scoring: 'nivel',
  create: (canvas, events) => crearFighters(canvas, events),
  formato: (n) => `NIV ${String(Math.max(0, n)).padStart(2, '0')}`,
  etiqueta: 'NIV',
  splash: {
    text: 'Sube de nivel o pelea libre',
    keyboardHelp: 'Flechas mueven, J golpe, K patada, L especial',
    touchHelp: 'Cruceta mueve, A golpe, B patada, A+B especial',
  },
  controls: {
    keyboard: [
      ['Flechas o WASD', 'Mover, saltar y agacharse'], ['Atrás', 'Bloquear'], ['J o Z', 'Golpe'], ['K o X', 'Patada'],
      ['L o C', 'Especial (barra llena a la mitad)'], ['P', 'Pausa'], ['M', 'Sonido'],
    ],
    touch: [['Cruceta', 'Mover, saltar y agacharse'], ['Atrás', 'Bloquear'], ['A', 'Golpe'], ['B', 'Patada'], ['A + B', 'Especial'], ['Start', 'Pausa']],
  },
  end: { title: 'Fin del combate', noPoints: 'Modo libre: no cuenta para el ranking.' },
  buttons: { a: 'Golpe', b: 'Patada' },
  dpad: 'diagonal',
  endDelay: 1200,
};
