/* =============================================================
   RANKING DE MINIJUEGOS · top 5 por juego y tu puesto
   - Todo se guarda primero en este dispositivo (localStorage): tu mejor puntaje por juego y una copia del top 5.
   - Tu mejor puntaje se sube a la base al instante solo si entra al top 5; si no, se sube cuando pasan
     7 horas desde la última subida (se revisa al abrir la página, al volver a ella y al terminar cada partida).
   - La copia del top 5 se pide de nuevo como mucho una vez por hora, o al instante cuando subes un puntaje.
   - Para subir hay que tener sesión (correo @unal.edu.co y cuenta verificada en Mi avance). Sin sesión, tus
     récords quedan solo en este dispositivo.
   El servidor (función minijuegos_guardar) vuelve a validar todo: sesión, cuenta, juego, límites y frecuencia.
   ============================================================= */
const CLAVE = 'sistemasunal.minijuegos.v1';
const SIETE_HORAS = 7 * 60 * 60 * 1000;
const VIGENCIA_TOP = 60 * 60 * 1000;
const JUEGOS = ['snake', 'tetris', 'fighters'];
// System Fighters sube cada nivel superado al instante: son como mucho 10 envíos por persona, y así
// el servidor puede exigir que los niveles se superen de uno en uno.
const SIEMPRE_AL_INSTANTE = new Set(['fighters']);
const MAXIMO = { snake: 2960, tetris: 200000, fighters: 10 };   // los mismos límites que aplica el servidor

const oyentes = new Set();
let cliente = null;
let usuario = null;          // { id, correo } con sesión válida
let sinVerificar = false;    // el servidor dijo que la cuenta no está verificada
const subiendo = new Set();

/* ---------- Almacenamiento local (se valida al leer: lo puede editar cualquiera desde la consola) ---------- */
const entero = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
function leer() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return d && typeof d === 'object' ? d : {};
  } catch { return {}; }
}
function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch { /* sin espacio: sigue en memoria */ } }
const dueno = () => usuario?.id || 'invitado';

function propio(juego, d = leer()) {
  const p = d.propio?.[dueno()]?.[juego] || {};
  const max = MAXIMO[juego];
  return { mejor: entero(p.mejor, max), subido: entero(p.subido, max), subidoEn: Number(p.subidoEn) || 0 };
}
function guardarPropio(juego, cambios) {
  const d = leer();
  d.propio ??= {};
  d.propio[dueno()] ??= {};
  d.propio[dueno()][juego] = { ...propio(juego, d), ...cambios };
  escribir(d);
}

function limpiarFilas(filas) {
  if (!Array.isArray(filas)) return [];
  return filas.slice(0, 6).filter((f) => f && Number.isInteger(f.puesto) && f.puesto > 0).map((f) => ({
    puesto: f.puesto,
    alias: String(f.alias ?? '').slice(0, 24),
    puntaje: Number.isInteger(f.puntaje) ? f.puntaje : 0,
    es_mio: f.es_mio === true,
  }));
}
function copiaTop(juego, d = leer()) {
  const c = d.top?.[juego];
  // La copia guarda quién estaba conectado: «es_mio» solo vale para esa persona
  return c && c.de === dueno() ? { filas: limpiarFilas(c.filas), en: Number(c.en) || 0 } : null;
}
function guardarTop(juego, filas) {
  const d = leer();
  d.top ??= {};
  d.top[juego] = { filas: limpiarFilas(filas), en: Date.now(), de: dueno() };
  escribir(d);
}

const avisar = (juego) => oyentes.forEach((fn) => fn(juego));

/* ---------- Lo que se pinta en la pantalla ---------- */
export function vista(juego) {
  const filas = copiaTop(juego)?.filas || [];
  const top = filas.filter((f) => f.puesto <= 5);
  const servidor = filas.find((f) => f.es_mio);
  const p = propio(juego);
  const puntaje = Math.max(p.mejor, servidor?.puntaje || 0);
  const pendiente = Boolean(usuario) && p.mejor > Math.max(p.subido, servidor?.puntaje || 0);
  return {
    top,
    tu: { puntaje, puesto: pendiente ? null : servidor?.puesto ?? null, pendiente },
    sesion: Boolean(usuario),
    sinVerificar,
    // Cuánto falta para la próxima subida automática (ms), si hay algo pendiente
    faltaSubir: pendiente ? Math.max(0, p.subidoEn + SIETE_HORAS - Date.now()) : 0,
    cargado: Boolean(copiaTop(juego)),
  };
}

export function alCambiar(fn) { oyentes.add(fn); }
export const sesionIniciada = () => Boolean(usuario);

function entraAlTop(juego, puntaje) {
  const top = (copiaTop(juego)?.filas || []).filter((f) => f.puesto <= 5);
  if (puntaje <= 0) return false;
  if (top.length < 5) return true;
  const mio = top.find((f) => f.es_mio);
  if (mio) return puntaje > mio.puntaje;
  return puntaje > top[top.length - 1].puntaje;
}

/* ---------- Servidor ---------- */
async function pedirTop(juego, forzar = false) {
  if (!cliente) return;
  const c = copiaTop(juego);
  if (!forzar && c && Date.now() - c.en < VIGENCIA_TOP) return;
  const { data, error } = await cliente.rpc('minijuegos_ranking', { p_juego: juego });
  if (error) return;
  guardarTop(juego, data);
  avisar(juego);
}

async function subir(juego) {
  if (!cliente || !usuario || sinVerificar || subiendo.has(juego)) return { ok: false };
  const p = propio(juego);
  if (p.mejor <= p.subido) return { ok: false };
  subiendo.add(juego);
  try {
    const { data, error } = await cliente.rpc('minijuegos_guardar', { p_juego: juego, p_puntaje: p.mejor });
    if (error) {
      if (error.code === '42501' || error.code === '28000') { sinVerificar = error.code === '42501'; avisar(juego); }
      return { ok: false, codigo: error.code };
    }
    const mio = limpiarFilas(data).find((f) => f.es_mio);
    // El servidor puede guardar menos de lo enviado (System Fighters avanza de a un nivel): lo que falte sigue pendiente
    guardarPropio(juego, { subido: Math.min(p.mejor, mio?.puntaje ?? p.mejor), subidoEn: Date.now() });
    guardarTop(juego, data);
    avisar(juego);
    return { ok: true, puesto: mio?.puesto ?? null };
  } catch {
    return { ok: false };
  } finally {
    subiendo.delete(juego);
  }
}

// Sube lo pendiente si ya pasaron 7 horas desde la última subida
async function sincronizar() {
  if (!usuario) return;
  for (const j of JUEGOS) {
    const p = propio(j);
    if (p.mejor > p.subido && Date.now() - p.subidoEn >= SIETE_HORAS) await subir(j);
  }
}

/* ---------- Al terminar una partida ---------- */
// Devuelve qué pasó, para el mensaje de la pantalla final
export async function registrar(juego, puntaje) {
  if (!JUEGOS.includes(juego) || !Number.isInteger(puntaje) || puntaje <= 0 || puntaje > MAXIMO[juego]) {
    return { tipo: 'nada', mejor: propio(juego).mejor };
  }
  const antes = propio(juego).mejor;
  const record = puntaje > antes;
  if (record) guardarPropio(juego, { mejor: puntaje });
  avisar(juego);
  if (!record) return { tipo: 'nada', mejor: antes };
  if (!usuario) return { tipo: 'local-sin-sesion', mejor: puntaje };
  if (sinVerificar) return { tipo: 'sin-verificar', mejor: puntaje };

  const p = propio(juego);
  if (SIEMPRE_AL_INSTANTE.has(juego) || entraAlTop(juego, puntaje) || Date.now() - p.subidoEn >= SIETE_HORAS) {
    const r = await subir(juego);
    if (r.ok) return { tipo: r.puesto && r.puesto <= 5 ? 'top' : 'subido', puesto: r.puesto, mejor: puntaje };
    if (r.codigo === '42501') return { tipo: 'sin-verificar', mejor: puntaje };
    return { tipo: 'pendiente', mejor: puntaje, falta: vista(juego).faltaSubir };
  }
  return { tipo: 'pendiente', mejor: puntaje, falta: vista(juego).faltaSubir };
}

export async function mostrarJuego(juego) {
  avisar(juego);
  await pedirTop(juego);
}

/* ---------- Sesión ---------- */
async function leerSesion() {
  if (!cliente) return null;
  try {
    const { data: { session } } = await cliente.auth.getSession();
    const correo = String(session?.user?.email || '').toLowerCase();
    return session && correo.endsWith('@unal.edu.co') ? { id: session.user.id, correo } : null;
  } catch { return null; }
}

export async function iniciar(juegoActual) {
  cliente = typeof clienteSupabase !== 'undefined' ? clienteSupabase : null;   // lo crea supabase-config.js
  const previo = dueno();
  usuario = await leerSesion();
  if (dueno() !== previo) sinVerificar = false;
  avisar(juegoActual);
  await pedirTop(juegoActual);   // la copia de otra persona no sirve: copiaTop la ignora y se pide de nuevo
  await sincronizar();
  cliente?.auth.onAuthStateChange(async () => {
    const id = dueno();
    usuario = await leerSesion();
    if (dueno() !== id) { sinVerificar = false; JUEGOS.forEach((j) => pedirTop(j, true)); }
    avisar();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
}
