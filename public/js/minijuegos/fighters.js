/* =============================================================
   SYSTEM FIGHTERS · juego de peleas original de Sistemas UNAL
   Peleadores, golpes, escenario y sonidos propios, con el tema de la carrera.

   Dos modos, que se eligen en el menú dentro de la pantalla:
   - Competitivo: una escalera de 10 niveles. Cada nivel es un rival más difícil. Tu progreso queda
     guardado: si pierdes, vuelves a intentar el mismo nivel. El ranking muestra el nivel más alto superado.
   - Libre: eliges tu peleador, el rival y la dificultad. No cuenta para el ranking.

   Cada combate es al mejor de 3 rondas de 45 s. La lógica corre a 60 pasos por segundo fijos (no depende
   del computador) en unidades de un tablero de 160 × 120. El mundo se dibuja al doble (320 × 240 píxeles de
   arte) y se escala a la pantalla; los peleadores los dibuja fighters-arte.js. Los textos se escriben encima
   a la resolución real para que se lean nítidos.
   ============================================================= */
import { dibujarPeleador, COLORES } from './fighters-arte.js';

const W = 160, H = 120, PISO = 106, PASO = 1000 / 60;
const X2 = 2;   // píxeles de arte por unidad del tablero
const LEDS = [];   // luces de los racks (las llena dibujarFondo)
const RONDA_SEG = 45;
const NIVELES = 10;

/* ---------- Peleadores ----------
   vel: caminar (px/paso) · salto · fuerza: multiplica el daño · esp: su ataque especial */
/* ---------- Peleadores ----------
   vel: caminar · salto · fuerza: multiplica el daño · ritmo: multiplica la duración de los golpes (menos = más rápido)
   alcance: multiplica el alcance · cadena: cuántos golpes caben en un combo · armadura: multiplica el daño recibido
   esp: poder X · super: poder Y · rasgo: lo que lo hace distinto (se muestra al elegirlo) */
const PELEADORES = [
  { id: 'aegis', nombre: 'AEGIS', lema: 'Exoarmadura con escudo de energia', vel: 0.62, salto: 3.1, fuerza: 1.1, ritmo: 1.15, alcance: 1, cadena: 3, armadura: 0.8,
    esp: 'embestida', super: 'domo', poderX: 'CARGA DE ESCUDO', poderY: 'DOMO DE ENERGIA', rasgo: 'TANQUE: RECIBE MENOS DANO' },
  { id: 'lumen', nombre: 'LUMEN', lema: 'Elfo de la antorcha de plasma', vel: 0.78, salto: 3.5, fuerza: 1, ritmo: 1, alcance: 1.25, cadena: 3,
    esp: 'llama', super: 'pilar', poderX: 'OLA DE FUEGO', poderY: 'PILARES DE PLASMA', rasgo: 'LA ANTORCHA LLEGA MAS LEJOS' },
  { id: 'arco', nombre: 'ARCO', lema: 'Arquera de flechas de luz', vel: 0.8, salto: 3.6, fuerza: 0.85, ritmo: 0.95, alcance: 0.9, cadena: 2, costoX: 35,
    esp: 'flechas', super: 'lluvia', poderX: 'TRIPLE FLECHA', poderY: 'LLUVIA DE LUZ', rasgo: 'A DISTANCIA: PODER MAS BARATO' },
  { id: 'volt', nombre: 'VOLT', lema: 'Espada de alto voltaje', vel: 0.92, salto: 3.7, fuerza: 0.9, ritmo: 0.75, alcance: 1.1, cadena: 4,
    esp: 'rafaga', super: 'relampago', poderX: 'RAFAGA VOLTAICA', poderY: 'RELAMPAGO', rasgo: 'VELOZ: COMBOS DE 4 GOLPES' },
  { id: 'hexa', nombre: 'HEXA', lema: 'Bruja de los circuitos', vel: 0.72, salto: 3.4, fuerza: 0.9, ritmo: 1, alcance: 1, cadena: 2, costoX: 40,
    esp: 'orbe', super: 'maldicion', poderX: 'ORBE HEX', poderY: 'MALDICION', rasgo: 'SU MALDICION VUELVE LENTO AL RIVAL' },
  { id: 'forja', nombre: 'FORJA', lema: 'Enano del hacha hidraulica', vel: 0.58, salto: 3, fuerza: 1.35, ritmo: 1.3, alcance: 1.05, cadena: 2, superArmadura: true,
    esp: 'sismo', super: 'terremoto', poderX: 'GOLPE SISMICO', poderY: 'TERREMOTO', rasgo: 'NO SE DETIENE AL ATACAR' },
  { id: 'glitch', nombre: 'GLITCH', lema: 'El duende del error', vel: 1, salto: 3.8, fuerza: 0.85, ritmo: 0.8, alcance: 0.95, cadena: 4, dobleSalto: true,
    esp: 'teleport', super: 'pantallazo', poderX: 'SALTO DE ERROR', poderY: 'PANTALLAZO AZUL', rasgo: 'DOBLE SALTO Y COMBOS DE 4' },
  { id: 'kernel', nombre: 'KERNEL', lema: 'Hechicero del nucleo en llamas', vel: 0.7, salto: 3.4, fuerza: 1.2, ritmo: 1, alcance: 1.15, cadena: 3, armadura: 0.85, jefe: true,
    esp: 'nucleo', super: 'apocalipsis', poderX: 'NUCLEO IGNEO', poderY: 'APOCALIPSIS', rasgo: 'JEFE: FUERZA Y ARMADURA' },
];
PELEADORES.forEach((p) => { p.c = COLORES[p.id]; });
const POR_ID = Object.fromEntries(PELEADORES.map((p) => [p.id, p]));
// Escalera del modo competitivo: rival y dificultad (0 a 1) de cada nivel
const ESCALERA = [
  ['glitch', 0.12], ['lumen', 0.2], ['arco', 0.3], ['hexa', 0.4], ['forja', 0.5],
  ['volt', 0.58], ['aegis', 0.66], ['hexa', 0.76], ['volt', 0.86], ['kernel', 0.95],
];
// Especiales a distancia (los demás son de contacto)
const A_DISTANCIA = new Set(['llama', 'flechas', 'orbe', 'sismo', 'nucleo']);
const DIFICULTADES = [['FACIL', 0.2], ['NORMAL', 0.45], ['DIFICIL', 0.7], ['EXPERTO', 0.95]];

/* ---------- Ataques (en pasos de 1/60 s) ---------- */
const ATAQUES = {
  golpe:  { ini: 4, act: 3, rec: 8,  dano: 5,  alcance: 16, altura: 'medio', aturde: 14, empuje: 2.2, sonido: 'golpe' },
  patada: { ini: 7, act: 4, rec: 14, dano: 9,  alcance: 17, altura: 'medio', aturde: 18, empuje: 3,   sonido: 'patada' },
  golpeB: { ini: 4, act: 3, rec: 9,  dano: 4,  alcance: 15, altura: 'bajo',  aturde: 13, empuje: 2,   sonido: 'golpe' },
  barrida:{ ini: 8, act: 4, rec: 16, dano: 8,  alcance: 17, altura: 'bajo',  aturde: 18, empuje: 3,   sonido: 'patada' },
  aerea:  { ini: 3, act: 9, rec: 4,  dano: 8,  alcance: 14, altura: 'alto',  aturde: 16, empuje: 2.5, sonido: 'patada' },
  especial: { ini: 10, act: 6, rec: 18, dano: 13, alcance: 16, altura: 'medio', aturde: 22, empuje: 4, sonido: 'especial' },
};
const COSTO_ESPECIAL = 50;   // poder X (algunos cuestan menos)
const COSTO_SUPER = 100;     // poder Y: barra llena
ATAQUES.super = { ini: 6, act: 34, rec: 16, dano: 0, alcance: 0, altura: 'medio', aturde: 0, empuje: 0, sonido: 'especial' };
const costoX = (f) => f.def.costoX || COSTO_ESPECIAL;

/* ---------- Teclado ---------- */
const TECLAS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'a', KeyZ: 'a', Space: 'a', Enter: 'a',
  KeyK: 'b', KeyX: 'b', Backspace: 'b',
  KeyL: 'x', KeyC: 'x', KeyU: 'x',
  KeyI: 'y', KeyV: 'y', KeyO: 'y',
};

const lerp = (a, b, t) => a + (b - a) * t;
const azar = Math.random;

function crearFighters(canvas, events = {}) {
  const ctx = canvas.getContext('2d');
  const buf = document.createElement('canvas');
  buf.width = W * X2; buf.height = H * X2;
  const b = buf.getContext('2d');
  const fondo = dibujarFondo();
  const emit = (n, ...a) => events[n]?.(...a);
  const sonar = (n) => emit('playSound', n);

  let escala = 1;
  let state = 'ready';
  let score = 0;
  let frame = 0, ultimo = 0, acumulado = 0, tic = 0;

  // Lo que se eligió en el menú (se recuerda entre partidas)
  const eleccion = { modo: 0, peleador: 0, rival: 6, dificultad: 1 };
  let fase = 'menu';           // menu | previa | intro | pelea | ko | finRonda | finCombate
  let pantallaMenu = 'modo';   // modo | peleador | rival | dificultad
  let faseT = 0;
  let combate = null;          // { modo, nivel, d, p1, p2, rondas:[a,b], ronda, tiempo, ganadorRonda }
  let proyectiles = [], chispas = [], textos = [];
  let pausaGolpe = 0, temblor = 0;
  let congelar = 0, cine = null;   // pausa dramática al usar un poder (cine: quién y cuál)
  let efectos = [];                // pilares, flechas que caen, círculos de maldición
  let saltoPedido = false;         // para el doble salto (se pide al presionar arriba)
  let tuto = null;                 // progreso del tutorial
  const tecla = { left: false, right: false, up: false, down: false, a: false, b: false };

  const progreso = () => Math.max(0, Math.min(NIVELES, Number(events.progreso?.()) || 0));
  const nivelActual = () => Math.min(progreso() + 1, NIVELES);
  const elegibles = () => PELEADORES.filter((p) => !p.jefe || progreso() >= NIVELES);

  /* ---------- Peleador en combate ---------- */
  function crearLuchador(def, x, mira, ia = null, alterno = false) {
    // Si los dos eligen el mismo peleador, el rival usa colores alternos
    const c = alterno ? { ...def.c, top: '#8a909e', top2: '#4b505c', pan: '#3a3f4a', pelo: '#d9d9d9' } : def.c;
    return {
      def, c, x, y: 0, vx: 0, vy: 0, mira, vida: 100, vidaVista: 100, energia: 0,
      estado: 'quieto', t: 0, ataque: null, golpeo: false, aturdido: 0, agachado: false, bloqueando: false,
      ia, iaT: 0, iaPlan: null, gano: false,
      cadena: 0, cancelable: false, combo: 0, domo: 0, maldito: 0, dobleUsado: false, aura: 0,
    };
  }

  function empezarCombate() {
    if (eleccion.modo === 2) { empezarTutorial(); return; }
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

  // Tutorial: tu peleador contra un robot de práctica que no hace daño
  const ROBOT = { id: 'aegis', nombre: 'ROBOT', lema: 'Muñeco de practica', vel: 0.6, salto: 3, fuerza: 0.2, ritmo: 1.2, alcance: 1, cadena: 2, esp: 'embestida', super: 'domo' };
  function empezarTutorial() {
    const jugador = elegibles()[Math.min(eleccion.peleador, elegibles().length - 1)];
    const robot = crearLuchador({ ...ROBOT, c: COLORES.aegis }, 104, -1, { d: 0, robot: true }, true);
    combate = { modo: 'tutorial', nivel: 0, d: 0, p1: crearLuchador(jugador, 52, 1), p2: robot, rondas: [0, 0], ronda: 1, tiempo: RONDA_SEG * 60, ganadorRonda: null };
    tuto = { paso: 0, bien: 0, camino: 0, saltos: 0, agachado: 0, usados: {}, comboMax: 0, bloqueos: 0 };
    emit('onScoreChange', 0);
    reiniciarRonda();
    ponerFase('pelea');
    sonar('ronda');
  }
  const PASOS = (f) => [
    { txt: 'MUEVETE A LOS LADOS', ok: () => tuto.camino > 40 },
    { txt: 'SALTA: ARRIBA', ok: () => tuto.saltos > 0 },
    { txt: 'AGACHATE: ABAJO', ok: () => tuto.agachado > 40 },
    { txt: 'GOLPE: BOTON A', ok: () => tuto.usados.golpe },
    { txt: 'PATADA: BOTON B', ok: () => tuto.usados.patada },
    { txt: 'ATAQUE BAJO: ABAJO + A', ok: () => tuto.usados.golpeB || tuto.usados.barrida },
    { txt: `COMBO: ${f.def.cadena} GOLPES SEGUIDOS (A A B)`, ok: () => tuto.comboMax >= f.def.cadena },
    { txt: 'BLOQUEA: MANTEN ATRAS', ok: () => tuto.bloqueos >= 2, robotAtaca: true },
    { txt: `PODER X: ${f.def.poderX}`, ok: () => tuto.usados.especial, energia: costoX(f) },
    { txt: `SUPER Y: ${f.def.poderY}`, ok: () => tuto.usados.super, energia: COSTO_SUPER },
  ];
  function pasoTutorial() {
    const { p1, p2 } = combate;
    // En el tutorial nadie pierde: la vida se recupera sola
    for (const f of [p1, p2]) f.vida = Math.max(f.vida, 30) + (f.vida < 100 ? 0.3 : 0);
    if (p1.estado === 'agachado') tuto.agachado++;
    const pasos = PASOS(p1);
    const actual = pasos[tuto.paso];
    if (actual.energia && p1.energia < actual.energia && !p1.ataque) p1.energia = actual.energia;
    // En el paso de bloquear, el robot se acerca de una vez para que ataque enseguida
    if (actual.robotAtaca && tuto.preparado !== tuto.paso) {
      tuto.preparado = tuto.paso;
      p2.x = Math.max(12, Math.min(W - 12, p1.x + (p1.x < W / 2 ? 20 : -20)));
      p2.iaT = 20;
      chispa(p2.x, -15, '#8fd2ff', 8);
    }
    if (tuto.bien > 0) { if (--tuto.bien === 0) { tuto.paso++; if (tuto.paso >= pasos.length) finTutorial(); } return; }
    if (actual.ok()) { tuto.bien = 50; sonar('elegir'); }
  }
  function finTutorial() {
    ponerFase('finCombate');
    state = 'over';
    emit('onStateChange');
    sonar('record');
    emit('onEnd', 0, true, '', { titulo: '¡Tutorial completado!', mensaje: `Ya dominas a ${combate.p1.def.nombre}. Prueba el modo competitivo.` });
  }

  function reiniciarRonda() {
    const { p1, p2 } = combate;
    for (const [f, x, m] of [[p1, 48, 1], [p2, 112, -1]]) {
      Object.assign(f, { x, y: 0, vx: 0, vy: 0, mira: m, vida: 100, vidaVista: 100, estado: 'quieto', t: 0, ataque: null, aturdido: 0, agachado: false, bloqueando: false, gano: false, domo: 0, maldito: 0, cadena: 0, combo: 0 });
    }
    combate.tiempo = RONDA_SEG * 60;
    combate.ganadorRonda = null;
    proyectiles = []; chispas = []; textos = []; efectos = []; cine = null; congelar = 0;
  }

  function ponerFase(f) { fase = f; faseT = 0; }

  /* ---------- Paso de la lógica ---------- */
  function paso() {
    tic++;
    faseT++;
    if (fase === 'menu') return;
    if (fase === 'previa') { if (faseT > 100) { reiniciarRonda(); ponerFase('intro'); sonar('ronda'); } return; }
    if (congelar > 0) { congelar--; if (cine) cine.t++; if (!congelar) cine = null; return; }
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
      if (combate.modo === 'tutorial') pasoTutorial();
      else combate.tiempo--;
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
    moverEfectos();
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
    const nuevo = saltoPedido;
    saltoPedido = false;
    if (f.pedido) { if (tic - f.pedido.t > 10 || atacar(f, f.pedido.tipo)) f.pedido = null; }
    if (!puedeActuar(f)) { f.bloqueando = false; return; }
    const atras = f.mira === 1 ? tecla.left : tecla.right;
    const adelante = f.mira === 1 ? tecla.right : tecla.left;
    if (tuto) { if (tecla.left || tecla.right) tuto.camino += 1; }
    mover(f, { atras, adelante, arriba: tecla.up, abajo: tecla.down, nuevo });
  }

  function mover(f, { atras, adelante, arriba, abajo, nuevo }) {
    const enSuelo = f.y >= 0;
    const lento = f.maldito > 0 ? 0.5 : 1;
    f.agachado = enSuelo && abajo;
    f.bloqueando = enSuelo && atras;
    if (!enSuelo) {
      // Doble salto (Glitch): un segundo impulso en el aire
      if (nuevo && f.def.dobleSalto && !f.dobleUsado) {
        f.dobleUsado = true; f.vy = -f.def.salto * 0.85;
        f.vx = adelante ? f.def.vel * 1.3 * f.mira : atras ? -f.def.vel * 1.3 * f.mira : f.vx;
        chispa(f.x, -2 + f.y, '#ffffff', 6);
      }
      return;
    }
    if (arriba) {
      if (tuto && f === combate.p1) tuto.saltos++;
      f.vy = -f.def.salto * (f.maldito > 0 ? 0.8 : 1);
      f.vx = (adelante ? f.def.vel * 1.3 * f.mira : atras ? -f.def.vel * 1.3 * f.mira : 0) * lento;
      f.estado = 'salto';
      f.agachado = false; f.bloqueando = false;
      return;
    }
    if (f.agachado) { f.vx = 0; f.estado = 'agachado'; return; }
    f.vx = (adelante ? f.def.vel * f.mira : atras ? -f.def.vel * 0.75 * f.mira : 0) * lento;
    f.estado = f.vx ? 'camina' : 'quieto';
  }

  // Un golpe que conecta se puede encadenar con el siguiente (hasta "cadena" golpes; el último es un remate).
  // Los poderes también se pueden usar en medio de un combo.
  function atacar(f, tipo) {
    const encadena = f.ataque && f.cancelable && f.aturdido <= 0 && f.estado !== 'ko' && fase === 'pelea'
      && (f.cadena < f.def.cadena || tipo === 'especial' || tipo === 'super') && f.ataque.nombre !== 'super';
    if (!encadena && !puedeActuar(f)) return false;
    if (tipo === 'especial') {
      if (f.energia < costoX(f) || f.y < 0) return false;
      f.energia -= costoX(f);
    }
    if (tipo === 'super') {
      if (f.energia < COSTO_SUPER || f.y < 0) return false;
      f.energia -= COSTO_SUPER;
    }
    let nombre = tipo;
    // Si el jugador tiene abajo presionado, el golpe sale bajo aunque se haya agachado en este mismo instante
    const agachado = f.agachado || (f === combate.p1 && tecla.down && f.y >= 0);
    if (tipo === 'golpe' && agachado) nombre = 'golpeB';
    if (tipo === 'patada' && agachado) nombre = 'barrida';
    if ((tipo === 'golpe' || tipo === 'patada') && f.y < 0) nombre = 'aerea';
    const base = ATAQUES[nombre];
    const ritmo = f.def.ritmo * (f.maldito > 0 ? 1.4 : 1);
    const normal = !['especial', 'super'].includes(nombre);
    f.cadena = encadena && normal ? f.cadena + 1 : 1;
    const remate = normal && f.cadena >= 2 && f.cadena === f.def.cadena;
    f.ataque = {
      nombre, ...base, t: 0, golpes: 0, remate,
      ini: normal ? Math.max(2, Math.round(base.ini * ritmo)) : base.ini,
      rec: normal ? Math.max(3, Math.round(base.rec * ritmo)) : base.rec,
      alcance: base.alcance * (normal ? f.def.alcance : 1),
      dano: base.dano * (remate ? 1.35 : 1),
      // En medio de un combo el golpe empuja poco, para que el siguiente alcance; el remate sí lo manda lejos
      empuje: base.empuje * (remate ? 2 : f.cadena < f.def.cadena && normal && f.def.cadena > 1 ? 0.2 : 1),
      aturde: base.aturde + (remate ? 8 : 0),
    };
    f.golpeo = false;
    f.cancelable = false;
    f.bloqueando = false;
    if (f.y >= 0) f.vx = 0;
    if (encadena && normal && f.y >= 0) f.vx = f.mira * 0.9;   // al encadenar se desliza hacia el rival y no lo pierde
    if (tuto && f === combate.p1) tuto.usados[nombre] = true;
    if (nombre === 'especial') {
      sonar('carga');
      if (f.def.esp === 'rafaga') f.ataque.act = 16;
      if (f.def.esp === 'embestida') f.ataque.act = 14;
      if (f.def.esp === 'teleport') f.ataque.act = 8;
      // Pausa corta y el nombre del poder: que se note
      congelar = 14; cine = { f, nombre: f.def.poderX, t: 0, grande: false };
      f.aura = 40;
    }
    if (nombre === 'super') {
      sonar('ko');
      congelar = 52; cine = { f, nombre: f.def.poderY, t: 0, grande: true };
      f.aura = 90;
    }
    return true;
  }

  // Botones del jugador: A golpe, B patada, X poder, Y súper
  function botonJugador(boton) {
    if (fase === 'menu') { menuBoton(boton); return; }
    if (fase !== 'pelea') return;
    const f = combate.p1;
    const tipo = { a: 'golpe', b: 'patada', x: 'especial', y: 'super' }[boton];
    // Si todavía no se puede, el botón se guarda unos cuadros y sale apenas se pueda (como en los juegos de pelea)
    if (!atacar(f, tipo)) f.pedido = { tipo, t: tic };
  }

  /* ---------- Inteligencia del rival ---------- */
  function controlIA(f, o) {
    f.mira = o.x >= f.x ? 1 : -1;
    const d = f.ia.d;
    if (f.ia.robot) { controlRobot(f, o); return; }
    // Si su golpe conectó, sigue el combo (más seguido cuanto más difícil)
    if (f.ataque && f.cancelable && f.cadena < f.def.cadena && azar() < d * 0.35) { atacar(f, azar() < 0.5 ? 'golpe' : 'patada'); return; }
    if (!puedeActuar(f)) { f.bloqueando = false; return; }
    const dist = Math.abs(o.x - f.x);
    const amenaza = (o.ataque && o.ataque.t < o.ataque.ini + o.ataque.act && dist < o.ataque.alcance + 10)
      || proyectiles.some((p) => p.duenio === o && Math.abs(p.x - f.x) < 36 && Math.sign(f.x - p.x) === Math.sign(p.vx));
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
    if (f.energia >= COSTO_SUPER && azar() < d * 0.25) { atacar(f, 'super'); return; }
    if (dist < 19 && azar() < lerp(0.35, 0.85, d)) {
      if (f.energia >= costoX(f) && azar() < d * 0.5) { atacar(f, 'especial'); return; }
      const r = azar();
      const tipo = dist < 15 ? (r < 0.5 ? 'golpe' : 'patada') : 'patada';
      if (o.bloqueando && !o.agachado && azar() < d) f.agachado = true;    // contra el bloqueo alto, ataque bajo
      atacar(f, tipo);
      return;
    }
    // Proyectil a distancia
    if (dist > 40 && f.energia >= costoX(f) && (A_DISTANCIA.has(f.def.esp) || f.def.esp === 'teleport') && azar() < d * 0.6) { atacar(f, 'especial'); return; }
    // Acercarse, saltar encima o retroceder
    const r = azar();
    if (dist > 21) f.iaPlan = r < 0.12 * d && dist < 60 ? { arriba: true, adelante: true } : { adelante: true };
    else if (r < 0.25 * (1 - d)) f.iaPlan = {};                          // se queda quieto (error de principiante)
    else if (r < 0.45) f.iaPlan = { atras: true };
    else f.iaPlan = { adelante: true };
    mover(f, f.iaPlan);
  }

  // Robot del tutorial: se queda quieto y, en el paso de bloquear, lanza golpes suaves cada tanto
  function controlRobot(f, o) {
    f.energia = 0;
    if (!puedeActuar(f)) return;
    const paso = PASOS(o)[tuto?.paso ?? 0];
    const dist = Math.abs(o.x - f.x);
    if (paso?.robotAtaca) {
      if (dist > 15) mover(f, { adelante: true });
      else { mover(f, {}); if (f.iaT-- <= 0) { atacar(f, 'golpe'); f.iaT = 35; } }
    } else mover(f, {});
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
      if (a.nombre === 'super') animarSuper(f, a);
      if (a.t >= a.ini + a.act + a.rec) { f.ataque = null; if (f.y >= 0) f.estado = f.agachado ? 'agachado' : 'quieto'; }
    }
    if (f.maldito > 0) { f.maldito--; if (tic % 6 === 0) chispa(f.x + (azar() - 0.5) * 10, -30, '#c86bff', 1); }
    if (f.domo > 0) f.domo--;
    if (f.aura > 0) f.aura--;
    f.x += f.vx;
    if (f.y < 0 || f.vy < 0) {
      f.vy += 0.22;
      f.y += f.vy;
      if (f.y >= 0) { f.y = 0; f.vy = 0; f.vx = 0; f.dobleUsado = false; if (f.estado !== 'ko') f.estado = 'quieto'; if (f.ataque?.nombre === 'aerea') f.ataque = null; }
    } else if (!f.ataque && f.aturdido <= 0 && f.estado !== 'ko' && fase !== 'pelea') {
      f.vx = 0;
    }
    if (f.estado === 'ko' && f.y >= 0) f.vx *= 0.85;
    if (f.aturdido > 0 && f.y >= 0) f.vx *= 0.8;
    f.x = Math.max(12, Math.min(W - 12, f.x));
    if (f.estado === 'ko' || f.gano) return;
    f.mira = o.x >= f.x ? 1 : -1;
  }

  function separar(a, c) {
    if (Math.abs(a.y - c.y) > 24) return;
    if (a.ataque?.relampago || c.ataque?.relampago) return;   // el relámpago atraviesa al rival
    const dx = c.x - a.x;
    const min = 13;
    if (Math.abs(dx) < min) {
      const empuje = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x -= empuje; c.x += empuje;
      a.x = Math.max(12, Math.min(W - 12, a.x)); c.x = Math.max(12, Math.min(W - 12, c.x));
      // Contra la pared: el que no está pegado a ella es el que se corre
      if (Math.abs(c.x - a.x) < min) {
        const lado = c.x >= a.x ? 1 : -1;
        const enPared = (f) => f.x <= 12.5 || f.x >= W - 12.5;
        if (enPared(c)) a.x = c.x - lado * min; else c.x = a.x + lado * min;
      }
    }
  }

  function iniciarEspecial(f) {
    const tipo = f.def.esp;
    const o = f === combate.p1 ? combate.p2 : combate.p1;
    const fz = f.def.fuerza;
    const disparo = (extra) => proyectiles.push({ duenio: f, x: f.x + f.mira * 14, y: -15, vx: f.mira * 2.1, dano: 11 * fz, r: 3, color: f.c.proy, t: 0, tipo, altura: 'medio', ...extra });
    if (A_DISTANCIA.has(tipo)) f.ataque.alcance = 0;      // el golpe lo da el proyectil
    if (tipo === 'nucleo') disparo({ vx: f.mira * 1.5, dano: 15 * fz, r: 5 });
    else if (tipo === 'llama') disparo({ y: -5, vx: f.mira * 1.9, dano: 12 * fz, r: 4, altura: 'bajo' });         // ola de fuego al ras del piso
    else if (tipo === 'sismo') disparo({ y: -3, vx: f.mira * 2.3, dano: 13 * fz, r: 4, altura: 'bajo' });         // onda sísmica: hay que saltarla
    else if (tipo === 'orbe') disparo({ vx: f.mira * 1.2, dano: 14 * fz, r: 5, sigue: true });                    // orbe que persigue la altura del rival
    else if (tipo === 'flechas') [-21, -15, -9].forEach((y, i) => disparo({ y, vx: f.mira * (3 - i * 0.15), dano: 5 * fz, r: 2 }));
    else if (tipo === 'embestida') f.vx = f.mira * 3.4;
    else if (tipo === 'rafaga') f.vx = f.mira * 2.2;
    else if (tipo === 'teleport') {
      // Desaparece y reaparece detrás del rival
      chispa(f.x, -15, f.c.proy, 10);
      const lado = o.x >= f.x ? 1 : -1;
      f.x = Math.max(12, Math.min(W - 12, o.x + lado * 14));
      f.mira = o.x >= f.x ? 1 : -1;
      chispa(f.x, -15, f.c.proy, 10);
      sonar('carga');
    }
  }

  // Poder Y: cada personaje tiene el suyo. Se llama en cada paso del ataque 'super'.
  function animarSuper(f, a) {
    const o = f === combate.p1 ? combate.p2 : combate.p1;
    const k = a.t - a.ini;   // pasos desde que arrancó
    const fz = f.def.fuerza;
    const golpeSuper = (dano, extra = {}) => impacto(o, f, dano * fz, { nombre: 'super', altura: 'medio', aturde: 26, empuje: 4, sonido: 'especial', ...extra }, o.x, -18 + o.y);
    const tipo = f.def.super;
    if (k === 0) temblor = 10;
    if (tipo === 'domo') {
      // Domo: invulnerable un rato, devuelve proyectiles y empuja a quien esté cerca
      if (k === 0) { f.domo = 70; if (Math.abs(o.x - f.x) < 26) golpeSuper(14, { empuje: 6, inbloqueable: true }); }
    } else if (tipo === 'pilar') {
      if (k === 0) [22, 38, 54].forEach((dx, i) => efectos.push({ tipo: 'pilar', x: f.x + f.mira * dx, t: -i * 8, dueno: f, dano: 9 * fz, color: f.c.proy, alto: 60 }));
    } else if (tipo === 'lluvia') {
      if (k === 0) for (let i = 0; i < 8; i++) efectos.push({ tipo: 'flechaCae', x: o.x + (azar() - 0.5) * 30, y: -120, t: -i * 5, dueno: f, dano: 5 * fz, color: f.c.proy });
    } else if (tipo === 'relampago') {
      // Atraviesa al rival a toda velocidad, golpeándolo varias veces
      if (k === 0) { a.relampago = true; f.vx = f.mira * 4.2; }
      if (k < 24 && Math.abs(o.x - f.x) < 10 && k % 4 === 0) golpeSuper(4.5, { aturde: 14, empuje: 0.5, inbloqueable: k > 0 });
      if (k % 2 === 0) chispa(f.x, -18 + (azar() - 0.5) * 20, f.c.proy, 2);
      if (k === 24) { f.vx = 0; a.relampago = false; }
    } else if (tipo === 'maldicion') {
      if (k === 0) efectos.push({ tipo: 'maldicion', x: o.x, t: -26, dueno: f, dano: 16 * fz, color: f.c.proy });
    } else if (tipo === 'terremoto') {
      // Salta y cae con el hacha: todo el que esté en el piso recibe el golpe
      if (k === 0) f.vy = -3.2;
      if (k === 16) {
        temblor = 26;
        efectos.push({ tipo: 'grieta', x: f.x, t: 0, dueno: f, color: f.c.proy });
        if (o.y >= -2) golpeSuper(20, { aturde: 40, empuje: 3, inbloqueable: true }); else chispa(o.x, -2, '#ffffff', 6);
      }
    } else if (tipo === 'pantallazo') {
      // Pantallazo azul: el rival se congela si está en el piso
      if (k === 0) { efectos.push({ tipo: 'pantallazo', x: 0, t: 0, dueno: f }); if (o.y >= -2) { golpeSuper(10, { aturde: 75, empuje: 0, inbloqueable: true }); } }
    } else if (tipo === 'apocalipsis') {
      if (k === 0) for (let i = 0; i < 5; i++) efectos.push({ tipo: 'pilar', x: f.x + f.mira * (18 + i * 22), t: -i * 7, dueno: f, dano: 8 * fz, color: f.c.proy, alto: 80 });
    }
  }

  function moverEfectos() {
    const { p1, p2 } = combate;
    for (const e of efectos) {
      e.t++;
      const o = e.dueno === p1 ? p2 : p1;
      if (e.t < 0) continue;
      if (e.tipo === 'pilar' && e.t >= 4 && e.t < 22 && !e.pego && Math.abs(o.x - e.x) < 9 && o.estado !== 'ko') {
        e.pego = true; impacto(o, e.dueno, e.dano, { nombre: 'super', altura: 'medio', aturde: 22, empuje: 2.5, sonido: 'especial' }, e.x, -20 + o.y);
      }
      if (e.tipo === 'flechaCae') {
        e.y += 4;
        if (!e.pego && Math.abs(o.x - e.x) < 7 && e.y > o.y - 32 && e.y < o.y + 2 && o.estado !== 'ko') { e.pego = true; e.fin = true; impacto(o, e.dueno, e.dano, { nombre: 'super', altura: 'alto', aturde: 12, empuje: 1, sonido: 'golpe' }, e.x, e.y); }
        if (e.y >= 0) { e.fin = true; chispa(e.x, -1, e.color, 3); }
      }
      if (e.tipo === 'maldicion' && e.t === 0) {
        temblor = 8;
        if (Math.abs(o.x - e.x) < 13 && o.y > -12 && o.estado !== 'ko') { impacto(o, e.dueno, e.dano, { nombre: 'super', altura: 'medio', aturde: 24, empuje: 1, sonido: 'especial', inbloqueable: true }, e.x, -16); o.maldito = 240; }
      }
    }
    efectos = efectos.filter((e) => !e.fin && e.t < (e.tipo === 'pantallazo' ? 45 : e.tipo === 'grieta' ? 40 : e.tipo === 'maldicion' ? 22 : 30));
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
    if (a.altura === 'bajo' && o.y < -5) return;
    if (a.altura !== 'alto' && o.y < -17) return;
    if (a.nombre === 'aerea' && f.y < -28) return;
    f.golpeo = true;
    a.golpes++;
    let dano = a.dano * f.def.fuerza * (multi ? 0.42 : 1);
    impacto(o, f, dano, a, f.x + f.mira * Math.min(dx - 4, a.alcance - 3), -20 + (a.altura === 'bajo' ? 13 : 0) + f.y);
  }

  function impacto(o, atacante, dano, a, cx, cy) {
    // Domo de energía: no le entra nada
    if (o.domo > 0) { chispa(cx, cy, o.c.proy, 6); sonar('bloqueo'); return; }
    if (combate.modo === 'tutorial' && atacante.ia?.robot) dano = 0;   // el robot de práctica no hace daño
    dano *= o.def.armadura || 1;
    // Súper armadura (Forja): mientras lanza un golpe normal, recibe el daño pero no se detiene
    const aguanta = o.def.superArmadura && o.ataque && ['golpe', 'patada', 'golpeB', 'barrida'].includes(o.ataque.nombre) && !a.inbloqueable;
    if (!a.inbloqueable && bloquea(o, a.altura)) {
      if (tuto && o === combate.p1) tuto.bloqueos++;
      o.vida = Math.max(0, o.vida - (a.nombre === 'especial' || a.nombre === 'proyectil' ? 2 : 0));
      o.aturdido = Math.round(a.aturde * 0.6);
      o.estado = 'bloqueo';
      o.vx = atacante.mira * a.empuje * 0.8;
      o.energia = Math.min(100, o.energia + 3);
      chispa(cx, cy, '#8fd2ff', 4);
      sonar('bloqueo');
      pausaGolpe = 3;
    } else if (aguanta) {
      o.vida = Math.max(0, o.vida - dano * 0.8);
      chispa(cx, cy, '#ffffff', 5);
      textos.push({ txt: 'AGUANTA', x: o.x, y: -38, v: 30 });
      sonar('bloqueo');
      pausaGolpe = 3;
    } else {
      // Contador de combo: golpes seguidos mientras el rival sigue aturdido
      atacante.combo = o.aturdido > 0 || o.estado === 'golpeado' ? atacante.combo + 1 : 1;
      if (atacante.combo >= 2) textos.push({ txt: `COMBO x${atacante.combo}`, x: atacante.x, y: -44, v: 45, grande: true, color: atacante.c.proy });
      if (tuto && atacante === combate.p1) tuto.comboMax = Math.max(tuto.comboMax, atacante.combo);
      if (a.remate) { textos.push({ txt: '¡REMATE!', x: o.x, y: -50, v: 45, grande: true, color: '#ffd23f' }); temblor = 8; }
      if (['golpe', 'patada', 'golpeB', 'barrida', 'aerea'].includes(a.nombre)) atacante.cancelable = true;
      o.vida = Math.max(0, o.vida - dano);
      o.aturdido = a.aturde;
      o.estado = 'golpeado';
      o.ataque = null;
      o.bloqueando = false;
      o.vx = atacante.mira * a.empuje;
      if (o.y < 0 || a.remate) { o.vy = -1.6; }
      atacante.energia = Math.min(100, atacante.energia + 9);
      o.energia = Math.min(100, o.energia + 5);
      if (a.nombre === 'super') atacante.energia = Math.max(0, atacante.energia - 9);   // el súper no recarga la barra
      chispa(cx, cy, '#ffd23f', a.nombre === 'especial' || a.nombre === 'super' ? 14 : 6);
      if (a.nombre === 'super' || a.nombre === 'especial' || a.nombre === 'proyectil') chispa(cx, cy, atacante.c.proy, 10);
      textos.push({ txt: String(Math.round(dano)), x: cx, y: cy - 4, v: 40 });
      sonar(a.sonido || 'golpe');
      pausaGolpe = a.nombre === 'especial' || a.remate ? 8 : 5;
      temblor = Math.max(temblor, a.nombre === 'especial' || a.nombre === 'super' ? 8 : 4);
    }
    if (o.vida <= 0 && fase === 'pelea' && combate.modo !== 'tutorial') ko(o, atacante);
  }

  function chispa(x, y, color, n) {
    for (let i = 0; i < n; i++) chispas.push({ x, y, vx: (azar() - 0.5) * 3, vy: (azar() - 0.8) * 2.5, color, v: 12 + Math.floor(azar() * 8) });
  }

  function moverProyectiles() {
    const { p1, p2 } = combate;
    for (const p of proyectiles) {
      p.x += p.vx; p.t++;
      const o = p.duenio === p1 ? p2 : p1;
      if (p.sigue) p.y += Math.max(-0.35, Math.min(0.35, (o.y - 15) - p.y));
      // El domo de Aegis devuelve los proyectiles
      if (o.domo > 0 && Math.abs(o.x - p.x) < p.r + 14) { p.duenio = o; p.vx = -p.vx; chispa(p.x, p.y, o.c.proy, 6); continue; }
      if (o.estado !== 'ko' && Math.abs(o.x - p.x) < p.r + 6 && o.y > p.y - p.r - 2) {
        impacto(o, p.duenio, p.dano, { nombre: 'proyectil', altura: p.altura || 'medio', aturde: 20, empuje: 3.2, sonido: 'especial' }, p.x, p.y);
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
    if (pantallaMenu === 'modo' && (dir === 'up' || dir === 'down')) { eleccion.modo = (eleccion.modo + (dir === 'down' ? 1 : 2)) % 3; sonar('menu'); }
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
    else if (pantallaMenu === 'peleador') { if (eleccion.modo === 1) pantallaMenu = 'rival'; else empezarCombate(); }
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
  // rect: en unidades del tablero · px: en píxeles de arte (el doble de fino)
  function rect(x, y, w, h, color) { b.fillStyle = color; b.fillRect(Math.round(x * X2), Math.round(y * X2), w * X2, h * X2); }
  function px(x, y, w, h, color) { b.fillStyle = color; b.fillRect(Math.round(x), Math.round(y), w, h); }

  function dibujar() {
    b.clearRect(0, 0, W, H);
    b.drawImage(fondo, 0, 0);
    // Luces de los racks que parpadean
    LEDS.forEach(([x, y], i) => { const on = ((tic >> 4) + i * 7) % 5 < 2; px(x, y, 2, 1, on ? (i % 4 ? '#39ff88' : '#ffb000') : '#1b2a44'); });
    if (fase === 'menu') {
      // Antes de empezar solo se ve el escenario: el menú aparece al presionar A
      if (state === 'playing') { dibujarMenu(); return; }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
      return;
    }
    const { p1, p2 } = combate;
    for (const f of [p2, p1]) sombra(f);
    for (const f of [p2, p1]) {
      // Aura del color del poder mientras lo usa
      if (f.aura > 0) {
        b.globalAlpha = Math.min(0.55, f.aura / 60) * (0.6 + 0.4 * Math.sin(tic * 0.6));
        b.fillStyle = f.c.proy;
        b.fillRect(Math.round(f.x * X2 - 20), Math.round((PISO + f.y) * X2 - 76), 40, 76);
        b.globalAlpha = 1;
      }
      dibujarPeleador(b, f, f.x * X2, (PISO + f.y) * X2, f.mira);
      if (f.maldito > 0) px(f.x * X2 - 10, (PISO + f.y) * X2 - 78, 20, 2, '#c86bff');
      if (f.domo > 0) dibujarDomo(f);
    }
    for (const e of efectos) dibujarEfecto(e);
    for (const p of proyectiles) dibujarProyectil(p);
    for (const c of chispas) { c.x += c.vx; c.y += c.vy; c.vy += 0.15; px(c.x * X2, (PISO + c.y) * X2, 2, 2, c.color); }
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
    const ancho = Math.max(8, 17 + f.y / 3) * X2;
    b.fillStyle = 'rgba(0,0,0,.38)';
    b.beginPath();
    b.ellipse(f.x * X2, PISO * X2 + 1, ancho / 2, 3, 0, 0, Math.PI * 2);
    b.fill();
  }

  function dibujarDomo(f) {
    const cx = f.x * X2, cy = (PISO + f.y) * X2 - 34, r = 44 + Math.sin(tic * 0.4) * 2;
    b.globalAlpha = 0.22; b.fillStyle = f.c.proy; b.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; b.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    b.fill(); b.globalAlpha = 1;
    b.strokeStyle = f.c.proy; b.lineWidth = 2; b.beginPath();
    for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; b.lineTo(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)); }
    b.stroke();
  }

  function dibujarEfecto(e) {
    if (e.t < 0 && e.tipo !== 'flechaCae') {
      // Aviso en el piso de dónde va a salir
      if (e.tipo === 'maldicion' || e.tipo === 'pilar') { b.globalAlpha = 0.5 + 0.5 * ((tic >> 2) % 2); px(e.x * X2 - 14, PISO * X2 - 2, 28, 3, e.color); b.globalAlpha = 1; }
      return;
    }
    const piso = PISO * X2;
    if (e.tipo === 'pilar') {
      const vida = e.t < 4 ? e.t / 4 : e.t > 20 ? Math.max(0, (30 - e.t) / 10) : 1;
      const alto = Math.round(e.alto * 2 * vida), ancho = 18;
      px(e.x * X2 - ancho / 2, piso - alto, ancho, alto, e.color);
      px(e.x * X2 - ancho / 2 + 4, piso - alto, ancho - 8, alto, '#ffd23f');
      px(e.x * X2 - 2, piso - alto, 4, alto, '#ffffff');
      for (let i = 0; i < 4; i++) px(e.x * X2 - 12 + ((tic * 3 + i * 7) % 24), piso - alto - 4 - (i * 5 + tic) % 12, 3, 3, e.color);
    } else if (e.tipo === 'flechaCae') {
      const x = e.x * X2, y = (PISO + e.y) * X2;
      px(x - 1, y - 14, 2, 14, e.color); px(x - 3, y - 2, 6, 3, '#ffffff');
    } else if (e.tipo === 'maldicion') {
      const r = 12 + e.t * 2;
      b.strokeStyle = e.color; b.lineWidth = 3; b.beginPath();
      for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; b.lineTo(e.x * X2 + Math.cos(a) * r, piso - 4 + Math.sin(a) * r * 0.3); }
      b.stroke();
      if (e.t < 12) { px(e.x * X2 - 12, piso - 90, 24, 90, e.color); px(e.x * X2 - 4, piso - 90, 8, 90, '#ffffff'); }
    } else if (e.tipo === 'grieta') {
      // Onda que recorre todo el piso
      const d = e.t * 9;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) px(e.x * X2 + s * (d - i * 10) - 4, piso - 6 - (i % 3) * 4, 8, 6 + (i % 3) * 4, i % 2 ? e.color : '#8a6a4a');
    } else if (e.tipo === 'pantallazo') {
      b.globalAlpha = 0.45 * (1 - e.t / 45); b.fillStyle = '#1f5fd6'; b.fillRect(0, 0, W * X2, H * X2); b.globalAlpha = 1;
      for (let i = 0; i < 6; i++) px(((tic * 37 + i * 53) % 300), ((tic * 17 + i * 41) % 200) + 20, 30 + i * 4, 3, i % 2 ? '#ff3b3b' : '#5ef0ff');
    }
  }

  function dibujarProyectil(p) {
    const x = Math.round(p.x * X2), y = Math.round((PISO + p.y) * X2);
    const pul = (p.t >> 2) % 2;
    const s = Math.sign(p.vx);
    const circulo = (cx, cy, r, color) => { b.fillStyle = color; b.beginPath(); b.arc(cx, cy, r, 0, Math.PI * 2); b.fill(); };
    if (p.tipo === 'flechas') {
      // Flecha de luz con estela
      b.globalAlpha = 0.4; px(x - s * 22, y, 18, 1, p.color); b.globalAlpha = 1;
      px(s > 0 ? x - 10 : x - 2, y - 1, 12, 2, p.color);
      px(s > 0 ? x + 2 : x - 4, y - 3, 2, 6, '#ffffff');
      return;
    }
    if (p.tipo === 'llama' || p.tipo === 'sismo') {
      // Ola que avanza pegada al piso: llamas o rocas con polvo
      const fuego = p.tipo === 'llama';
      for (let i = 0; i < 6; i++) {
        const alto = (fuego ? 10 : 7) + ((p.t + i * 3) % 5) * 2 - i;
        const xx = x - s * i * 4;
        px(xx - 2, PISO * X2 - alto, 4, alto, i % 2 ? p.color : (fuego ? '#ffd23f' : '#8a6a4a'));
        if (!fuego && i % 2 === 0) px(xx - 1, PISO * X2 - alto - 3, 3, 3, '#5a4030');
      }
      if (fuego) px(x - 1, PISO * X2 - 14, 2, 4, '#ffffff');
      return;
    }
    // Esferas: núcleo de fuego (Kernel) u orbe hexagonal (Hexa)
    for (let i = 1; i <= 4; i++) { b.globalAlpha = 0.45 - i * 0.09; circulo(x - s * (6 + i * 6), y, p.r * X2 - i, p.color); }
    b.globalAlpha = 1;
    const r = p.r * X2 + pul;
    circulo(x, y, r + 2, p.tipo === 'nucleo' ? '#6b0f0a' : '#3a1458');
    circulo(x, y, r, p.color);
    circulo(x - 2, y - 2, r * 0.45, '#ffffff');
    if (p.tipo === 'orbe') {
      b.strokeStyle = '#ffffff'; b.lineWidth = 1; b.beginPath();
      for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + p.t * 0.08; b.lineTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)); }
      b.stroke();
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
    const listoY = f.energia >= COSTO_SUPER;
    const listoX = f.energia >= costoX(f);
    rect(x, y, w, 3, listoY ? ((tic >> 2) % 2 ? '#ffd23f' : '#ff8a1c') : listoX ? ((tic >> 3) % 2 ? '#5ef0ff' : '#2fa8ff') : '#2f6fb3');
    rect(x + Math.round(40 * costoX(f) / 100), y, 1, 3, '#05070d');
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
    if (combate.modo === 'tutorial') texto('PRACTICA', W / 2, 9, 4.5, '#7ee081');
    else texto(String(seg).padStart(2, '0'), W / 2, 8, 7, seg <= 10 ? '#ff5c5c' : '#ffffff');
    texto(combate.modo === 'competitivo' ? `NIVEL ${combate.nivel}` : combate.modo === 'tutorial' ? 'TUTORIAL' : 'LIBRE', W / 2, 16, 3, '#7ee081');
    if (fase === 'pelea') {
      if (p1.energia >= COSTO_SUPER) texto((tic >> 3) % 2 ? 'Y SUPER' : '', 49, 113, 3, '#ffd23f', 'left');
      else if (p1.energia >= costoX(p1)) texto((tic >> 4) % 2 ? 'X PODER' : '', 49, 113, 3, '#5ef0ff', 'left');
    }
    for (const t of textos) texto(t.txt, t.x, PISO + t.y - (45 - t.v) / 4, t.grande ? 5 : 4, t.color || '#ffffff');
    // Tutorial: instrucción del paso actual
    if (tuto && combate.modo === 'tutorial' && fase === 'pelea') {
      const pasos = PASOS(p1);
      const actual = pasos[Math.min(tuto.paso, pasos.length - 1)];
      ctx.fillStyle = 'rgba(5,7,13,.72)'; ctx.fillRect(10 * escala, 27 * escala, (W - 20) * escala, 17 * escala);
      texto(`PASO ${Math.min(tuto.paso + 1, pasos.length)} DE ${pasos.length}`, W / 2, 31, 2.8, '#7d8bb0');
      texto(tuto.bien > 0 ? '¡BIEN!' : actual.txt, W / 2, 38.5, 4, tuto.bien > 0 ? '#7ee081' : '#ffd23f');
    }
    // Poder en uso: pausa dramática con el nombre del poder
    if (cine) {
      const { f, nombre, grande } = cine;
      if (grande) {
        ctx.fillStyle = 'rgba(5,7,13,.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = f.c.proy; ctx.globalAlpha = 0.35;
        for (let i = 0; i < 8; i++) ctx.fillRect(((i * 23 + cine.t * 6) % (W + 30) - 30) * escala, 0, 6 * escala, canvas.height);
        ctx.globalAlpha = 1;
        ctx.fillStyle = f.c.proy; ctx.fillRect(0, 50 * escala, canvas.width, 22 * escala);
        ctx.fillStyle = '#05070d'; ctx.fillRect(0, 52 * escala, canvas.width, 18 * escala);
        texto(f.def.nombre, W / 2, 46, 5, '#ffffff');
        texto(nombre, W / 2 + Math.max(0, 40 - cine.t * 4), 61, 8, f.c.proy, 'center', '#000000');
        texto('SUPER', W / 2, 79, 5, '#ffd23f');
      } else {
        ctx.fillStyle = f.c.proy; ctx.globalAlpha = 0.18; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.globalAlpha = 1;
        texto(nombre, f.x, 30, 5, f.c.proy, 'center', '#000000');
      }
    }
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
        ['TUTORIAL', 'APRENDE A PELEAR PASO A PASO'],
      ];
      opciones.forEach(([t, sub], i) => {
        const y = 42 + i * 21;
        const sel = eleccion.modo === i;
        if (sel) { ctx.fillStyle = 'rgba(47,168,255,.18)'; ctx.fillRect(18 * escala, (y - 7) * escala, 124 * escala, 18 * escala); }
        texto(`${sel ? '▶ ' : '  '}${t}`, 24, y, 5.5, sel ? '#ffffff' : '#7d8bb0', 'left');
        texto(sub, 36, y + 8, 3.2, sel ? '#7ee081' : '#4f5b78', 'left');
      });
      texto(parpadeo ? 'A ELEGIR' : '', W / 2, 112, 4, '#7ee081');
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
    const muestra = { def, c: def.c, x: 0, y: 0, mira: 1, estado: 'quieto', t: tic, vida: 100 };
    dibujarPeleador(ctx, muestra, (W / 2) * escala, 93 * escala, pantallaMenu === 'peleador' ? 1 : -1, { escala: escala * 1.4, sinMezcla: true, pose: 'guardia' });
    texto('◀', 34, 68, 7, parpadeo ? '#ffd23f' : '#b38a1f');
    texto('▶', W - 34, 68, 7, parpadeo ? '#ffd23f' : '#b38a1f');
    texto(def.nombre, W / 2, 98, 6, '#ffd23f');
    texto(def.rasgo, W / 2, 105, 2.8, '#ff8fa3');
    texto(`X ${def.poderX} · Y ${def.poderY}`, W / 2, 110, 2.6, '#8fd2ff');
    texto(eleccion.modo === 0 && pantallaMenu === 'peleador' ? `A NIVEL ${nivelActual()} · B ATRAS` : eleccion.modo === 2 && pantallaMenu === 'peleador' ? 'A EMPEZAR TUTORIAL · B ATRAS' : 'A ELEGIR · B ATRAS', W / 2, 116, 2.8, '#7ee081');
    if (!lista.includes(POR_ID.kernel) && pantallaMenu !== 'peleador') texto('VENCE EL NIVEL 10 PARA USAR A KERNEL', W / 2, 30, 2.6, '#7d8bb0');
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
    tuto = null;
    efectos = []; cine = null; congelar = 0;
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
    if (control === 'up') saltoPedido = true;
    if (fase === 'menu') {
      if (['up', 'down', 'left', 'right'].includes(control)) menuMover(control);
      else menuBoton(control === 'x' ? 'a' : control);
      return;
    }
    if (['a', 'b', 'x', 'y'].includes(control)) botonJugador(control);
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

/* Escenario: un cuarto de servidores de noche, a 320 × 240 (se dibuja una sola vez) */
function dibujarFondo() {
  const c = document.createElement('canvas');
  c.width = W * X2; c.height = H * X2;
  const g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const P = PISO * X2;
  // Pared con degradado y paneles
  const cielo = g.createLinearGradient(0, 0, 0, P);
  cielo.addColorStop(0, '#081028'); cielo.addColorStop(1, '#0f1d40');
  g.fillStyle = cielo; g.fillRect(0, 0, 320, P);
  for (let x = 0; x < 320; x += 40) r(x, 0, 1, P, '#0c1838');
  // Ventanal con la ciudad de noche
  r(112, 22, 96, 66, '#0a1a3e');
  for (let i = 0; i < 40; i++) r(114 + ((i * 37) % 92), 24 + ((i * 53) % 24), 1, 1, i % 3 ? '#4e6fae' : '#c7d8ff');   // estrellas
  for (let i = 0; i < 14; i++) {
    const alto = 18 + ((i * 29) % 34), ancho = 6 + (i * 3) % 5, x = 113 + i * 7;
    r(x, 88 - alto, ancho, alto, i % 2 ? '#0c1730' : '#101e3d');
    for (let y = 88 - alto + 3; y < 86; y += 4) for (let xx = x + 1; xx < x + ancho - 1; xx += 2) if ((xx * 7 + y * 3 + i) % 5 === 0) r(xx, y, 1, 1, '#ffd479');
  }
  r(110, 20, 100, 2, '#2a4278'); r(110, 88, 100, 3, '#2a4278'); r(110, 20, 2, 70, '#2a4278'); r(208, 20, 2, 70, '#2a4278'); r(159, 22, 2, 66, '#1d3260');
  // Racks de servidores a los lados
  for (const x0 of [14, 232]) {
    r(x0, 64, 76, P - 64, '#0c162e'); r(x0, 64, 76, 3, '#2b4475'); r(x0, 64, 3, P - 64, '#1c2d52'); r(x0 + 73, 64, 3, P - 64, '#070d1d');
    for (let y = 72; y < P - 8; y += 14) {
      r(x0 + 6, y, 64, 11, '#14244a'); r(x0 + 6, y, 64, 1, '#24396a'); r(x0 + 6, y + 10, 64, 1, '#08101f');
      for (let v = 0; v < 6; v++) r(x0 + 30 + v * 5, y + 3, 3, 5, '#0a1428');   // rejillas
      LEDS.push([x0 + 10, y + 4], [x0 + 15, y + 4], [x0 + 20, y + 4]);
    }
  }
  // Escritorio con monitor en el centro, detrás de la pelea
  r(120, 120, 80, 4, '#2a3e6a'); r(124, 124, 4, P - 124, '#16264a'); r(192, 124, 4, P - 124, '#16264a');
  r(132, 92, 56, 28, '#05101f'); r(132, 92, 56, 2, '#24396a');
  ['#39ff88', '#2fa8ff', '#ffd23f', '#8fd2ff', '#e040fb', '#39ff88'].forEach((col, i) => r(136 + (i % 2) * 4, 96 + i * 4, 10 + ((i * 13) % 30), 2, col));
  r(156, 120, 8, 2, '#0b1428');
  // Cables que cuelgan del techo
  g.strokeStyle = '#06102a'; g.lineWidth = 2;
  for (const [a, b2] of [[30, 120], [200, 300]]) { g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo((a + b2) / 2, 40, b2, 0); g.stroke(); }
  // Piso con baldosas en perspectiva y reflejo de la luz
  const piso = g.createLinearGradient(0, P, 0, 240);
  piso.addColorStop(0, '#1a2a52'); piso.addColorStop(1, '#0b1430');
  g.fillStyle = piso; g.fillRect(0, P, 320, 240 - P);
  r(0, P, 320, 2, '#2fa8ff'); r(0, P + 2, 320, 1, '#1b5f9c');
  for (let i = -10; i <= 10; i++) { g.strokeStyle = '#162448'; g.lineWidth = 1; g.beginPath(); g.moveTo(160 + i * 18, P + 3); g.lineTo(160 + i * 44, 240); g.stroke(); }
  for (const y of [P + 9, P + 18]) r(0, y, 320, 1, '#162448');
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
    text: 'Sube de nivel, pelea libre o aprende',
    keyboardHelp: 'Flechas mueven, J golpe, K patada, L poder, I súper',
    touchHelp: 'A golpe, B patada, X poder, Y súper',
  },
  controls: {
    keyboard: [
      ['Flechas o WASD', 'Mover, saltar y agacharse'], ['Atrás', 'Bloquear'], ['J o Z', 'A · Golpe'], ['K o X', 'B · Patada'],
      ['L o C', 'X · Poder (media barra)'], ['I o V', 'Y · Súper (barra llena)'], ['A A B…', 'Combo si el golpe conecta'], ['P', 'Pausa'], ['M', 'Sonido'],
    ],
    touch: [['Cruceta', 'Mover, saltar y agacharse'], ['Atrás', 'Bloquear'], ['A', 'Golpe'], ['B', 'Patada'], ['X', 'Poder'], ['Y', 'Súper'], ['Start', 'Pausa']],
  },
  end: { title: 'Fin del combate', noPoints: 'Modo libre: no cuenta para el ranking.' },
  buttons: { a: 'Golpe', b: 'Patada', x: 'Poder', y: 'Súper' },
  botones: 4,
  dpad: 'diagonal',
  endDelay: 1200,
};
