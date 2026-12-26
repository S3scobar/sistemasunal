/* ==============================================================================
   PORTAL WEB OFICIAL · INGENIERÍA DE SISTEMAS E INFORMÁTICA · UNAL SEDE MEDELLÍN
   Arquitectura de software, maquetación y desarrollo integral por:
   Santiago Escobar Arias · Representante Estudiantil de Sistemas e Informática
   Facultad de Minas — Universidad Nacional de Colombia, Sede Medellín
   Contacto: saescobara@unal.edu.co | Instagram: @s_escobar__ | WhatsApp: (+57) 312 377 2091
   Firma de autoría: SEA-SIS-UNAL-2026-AUTH-F45123
   Huella SHA-256: f45123e9c6328f942d84c447bcbfbc58f68513a98ed11862fca064413f831c2c
   Todos los derechos reservados © 2026. Ver LICENSE.
   ============================================================================== */


/* =============================================
   RUTAS INTERCAMPUS
   La página ya trae los horarios en el HTML (src/pages/intercampus.astro). Aquí se calcula la próxima
   salida (entre campus o al metro) y se mueven el mapa y los selectores.
   ============================================= */

const CAMPUS = { rob: 'Robledo', vol: 'El Volador', rio: 'Río' };
// Minutos de viaje, tomados de las rutas del metro que pasan por los mismos campus
const DURACION = { 'rob-vol': 15, 'vol-rob': 15, 'rio-vol': 5 };
const MINIMO_CAMBIO = 3;   // para bajarse en El Volador y tomar la que sube a Robledo

const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const aEspera = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
const enLista = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);

/**
 * Busca la próxima salida en una lista de minutos ordenada.
 * hora: la elegida por la persona, o null para usar el reloj
 * reloj: { m, dia (0 domingo), fecha 'AAAA-MM-DD' } en hora de Colombia · fin: último día del semestre
 * Terminado el semestre sigue mandando la hora real, pero se aclara que es la de un día de clase.
 */
function buscarSalida({ lista, hora, reloj, fin }) {
  const terminado = reloj.fecha > fin;
  const habil = terminado || (reloj.dia > 0 && reloj.dia < 6);
  const m = hora ?? reloj.m;
  const i = hora !== null || habil ? lista.findIndex((x) => x >= m) : -1;
  const hay = i >= 0;
  const sale = lista[hay ? i : 0];

  let rotulo = terminado ? 'En día de clase sale a las' : 'Próxima salida', falta;
  if (hay) falta = sale === m ? 'sale ya' : hora !== null || terminado ? `${aEspera(sale - m)} de espera` : `sale en ${aEspera(sale - m)}`;
  else if (hora !== null || terminado) { rotulo = 'Primera del otro día'; falta = 'a esa hora ya no hay más'; }
  else { rotulo = reloj.dia >= 5 || reloj.dia === 0 ? 'Primera del lunes' : 'Primera de mañana'; falta = habil ? 'por hoy no hay más' : 'hoy no hay rutas'; }
  return { sale, desde: hay ? m : -1, rotulo, falta, terminado, siguen: lista.slice((hay ? i : 0) + 1, (hay ? i : 0) + 4).map(aHora) };
}

const despues = (siguen) => (siguen.length ? `Después ${siguen.length > 1 ? 'salen' : 'sale'} ${enLista(siguen)}.` : 'Es la última del día.');

/** Viaje entre campus. salidas: minutos por ruta ('rob-vol', 'vol-rob', 'rio-vol') */
function calcularViaje({ de, a, salidas, ...cuando }) {
  const conCambio = de === 'rio' && a === 'rob';
  const ruta = conCambio ? 'rio-vol' : `${de}-${a}`;
  const v = buscarSalida({ lista: salidas[ruta], ...cuando });
  const llega = v.sale + DURACION[ruta];
  if (!conCambio) return { ...v, ruta, detalle: `Llegas a ${CAMPUS[a]} cerca de las ${aHora(llega)}. ${despues(v.siguen)}` };
  const cambio = salidas['vol-rob'].find((x) => x >= llega + MINIMO_CAMBIO);
  return { ...v, ruta, detalle: `Llegas a El Volador cerca de las ${aHora(llega)}${cambio === undefined ? ', pero ya no hay ruta a Robledo.'
    : `. Allí tomas la de las ${aHora(cambio)} y subes a Robledo cerca de las ${aHora(cambio + DURACION['vol-rob'])}.`}` };
}

/** Viaje de una estación del metro. viajes: [{ m, desde, texto }] */
function calcularMetro({ viajes, ...cuando }) {
  const v = buscarSalida({ lista: [...new Set(viajes.map((x) => x.m))].sort((x, y) => x - y), ...cuando });
  const viaje = viajes.find((x) => x.m === v.sale);
  return { ...v, desdeDonde: viaje.desde, detalle: `${viaje.texto} ${despues(v.siguen)}` };
}

if (typeof module !== 'undefined') module.exports = { calcularViaje, calcularMetro };
else iniciarRutas();

function iniciarRutas() {
  const pagina = $('#rutas');
  const estado = { modo: 'campus', de: 'rob', a: 'vol', metro: 'hospital', hora: null };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const salidas = {}, viajes = {};
  $$('[data-ruta]').forEach((n) => { salidas[n.dataset.ruta] = $$('[data-m]', n).map((b) => Number(b.dataset.m)); });
  $$('[data-estacion]').forEach((n) => { viajes[n.dataset.estacion] = $$('[data-m]', n).map((b) => ({ m: Number(b.dataset.m), desde: b.dataset.desde, texto: b.dataset.texto })); });

  const poner = (id, texto) => { const n = $(id); if (n.textContent !== texto) n.textContent = texto; };
  // Botón elegido de un selector; el fondo se desliza con las variables --n (cuántos) e --i (cuál)
  const elegir = (atributo) => $$(`.seg [data-${atributo}]`).forEach((b, i) => {
    const activo = b.dataset[atributo] === estado[atributo];
    b.setAttribute('aria-pressed', activo);
    if (activo) b.parentElement.style.setProperty('--i', i);
  });

  function relojColombia() {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }));
    const dos = (n) => String(n).padStart(2, '0');
    return { m: d.getHours() * 60 + d.getMinutes(), dia: d.getDay(), fecha: `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}` };
  }

  function pintar() {
    const enMetro = estado.modo === 'metro';
    const cuando = { hora: estado.hora, reloj: relojColombia(), fin: pagina.dataset.fin };
    const v = enMetro ? calcularMetro({ viajes: viajes[estado.metro], ...cuando }) : calcularViaje({ de: estado.de, a: estado.a, salidas, ...cuando });
    poner('#salida-rotulo', v.rotulo);
    poner('#salida-hora', aHora(v.sale));
    poner('#salida-falta', v.falta);
    poner('#salida-detalle', v.detalle);
    $('#salida-ahora').hidden = estado.hora === null;
    $('#rutas-aviso').hidden = !v.terminado;

    ['modo', 'de', 'a', 'metro'].forEach(elegir);
    $$('[data-ver]').forEach((n) => { n.hidden = n.dataset.ver !== estado.modo; });
    $$('[data-ruta]').forEach((n) => { n.hidden = n.dataset.ruta !== v.ruta; });
    $$('[data-estacion]').forEach((n) => { n.hidden = n.dataset.estacion !== estado.metro; });
    $$('button.campus').forEach((c) => {
      const id = c.dataset.de;
      c.disabled = enMetro;
      c.dataset.rol = enMetro ? (id === v.desdeDonde ? 'origen' : '') : id === estado.de ? 'origen' : id === estado.a ? 'destino' : '';
    });
    $$('[data-en-mapa]').forEach((n) => {
      n.hidden = !enMetro || n.dataset.enMapa !== estado.metro;
      n.dataset.rol = v.desdeDonde === 'metro' ? 'origen' : 'destino';
    });

    const bloque = $(enMetro ? `[data-estacion="${estado.metro}"]` : `[data-ruta="${v.ruta}"]`);
    $$('[data-m]', bloque).forEach((n) => {
      const m = Number(n.dataset.m);
      n.dataset.estado = m === v.sale ? 'sigue' : m < v.desde ? 'pasada' : '';
    });
    // En celular las franjas se deslizan de lado: queda a la vista la de la próxima salida
    const franjas = $('.franjas', bloque), franja = $('[data-estado="sigue"]', bloque)?.closest('.franjas > li');
    if (franjas && franja && franjas.dataset.vista !== String(v.sale)) {
      franjas.dataset.vista = v.sale;
      franjas.scrollLeft = franja.offsetLeft - franjas.firstElementChild.offsetLeft;   // sin animar: cortaría el desplazamiento de la página
    }
    moverBus(enMetro ? `${estado.metro}-${v.desdeDonde}` : `${estado.de}-${estado.a}`);
  }

  /* ---------- Mapa ---------- */
  const RIO_VOL = 'C560 330 500 300 420 292', VOL_ROB = 'C330 284 330 170 250 150C200 138 170 150 132 128', ROB_VOL = 'C170 150 200 138 250 150C330 170 330 284 420 292';
  const ORILLA = { hospital: 'M700 176C770 290 700 390 588 408', suramericana: 'M420 292C400 380 330 450 230 480', caribe: 'M420 292C440 230 620 190 700 70' };
  const TRAZOS = {
    'rob-vol': `M132 128${ROB_VOL}`, 'vol-rob': `M420 292${VOL_ROB}`, 'rio-vol': `M588 408${RIO_VOL}`, 'rio-rob': `M588 408${RIO_VOL}${VOL_ROB}`,
    'hospital-metro': `${ORILLA.hospital}${RIO_VOL}${VOL_ROB}`, 'hospital-vol': 'M420 292C530 350 680 320 700 176',   // directa: no para en Río
    'suramericana-rio': `M588 408${RIO_VOL}C400 380 330 450 230 480`, 'suramericana-vol': ORILLA.suramericana,
    'caribe-rio': `M588 408${RIO_VOL}C440 230 620 190 700 70`,
  };
  let viajeDibujado = '';
  function moverBus(viaje) {
    if (viaje === viajeDibujado) return;
    viajeDibujado = viaje;
    const linea = $('#mapa-viaje'), bus = $('#mapa-bus');
    linea.setAttribute('d', TRAZOS[viaje]);
    $('#mapa-orilla').setAttribute('d', estado.modo === 'metro' ? TRAZOS[viaje] : '');
    const largo = linea.getTotalLength();
    bus.querySelector('animateMotion')?.remove();
    if (quieto) {
      const p = linea.getPointAtLength(largo / 2);
      bus.setAttribute('transform', `translate(${p.x} ${p.y})`);
      return;
    }
    // El trazo se dibuja y luego el bus lo recorre sin parar
    linea.animate([{ strokeDasharray: `0 ${largo}` }, { strokeDasharray: `${largo} 0` }], { duration: 520, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    const mover = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion');
    Object.entries({
      path: TRAZOS[viaje], dur: `${(2.6 + largo / 190).toFixed(1)}s`, repeatCount: 'indefinite', calcMode: 'spline',
      keyPoints: '0.08;0.92;0.92', keyTimes: '0;0.8;1', keySplines: '.45 0 .55 1;0 0 1 1',
    }).forEach(([k, valor]) => mover.setAttribute(k, valor));
    bus.append(mover);
  }

  /* ---------- Interacción ---------- */
  // En el cuadro siguiente: así el desplazamiento parte de la página ya actualizada
  const llevar = (selector, block = 'center') => requestAnimationFrame(() => $(selector).scrollIntoView({ block, behavior: quieto ? 'auto' : 'smooth' }));
  function saltar(nodos) {
    if (quieto) return;
    nodos.forEach((n, i) => n.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 420, delay: 420 + i * 160, easing: 'cubic-bezier(.23, 1, .32, 1)' }));
  }
  // «Cómo funciona»: cada paso hace en la página lo que explica
  const PRUEBAS = {
    campus: () => { llevar('#mapa', 'start'); saltar($$('button.campus')); },
    hora: () => { llevar('#t-salidas', 'start'); saltar($$('[data-ruta]:not([hidden]) li:has([data-estado="sigue"]) button')); },
    cambio: () => { Object.assign(estado, { de: 'rio', a: 'rob', hora: null }); llevar('#mapa', 'start'); },
  };

  pagina.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { modo, de, a, metro, m, prueba } = b.dataset;
    if (modo) estado.modo = modo;
    else if (de) {
      estado.de = de;
      if (de !== 'rio') estado.a = de === 'rob' ? 'vol' : 'rob';   // de Río se puede ir a cualquiera de los dos
    } else if (a) {
      estado.a = a;
      if (estado.de === a) estado.de = a === 'rob' ? 'vol' : 'rob';
    } else if (metro) estado.metro = metro;
    else if (m) { estado.hora = Number(m); llevar('#salida'); }
    else if (prueba) { estado.modo = 'campus'; pintar(); PRUEBAS[prueba](); }
    else if (b.id === 'salida-ahora') estado.hora = null;
    pintar();
  });

  pintar();
  setInterval(pintar, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pintar(); });   // al volver a la app, la hora queda al día
}
