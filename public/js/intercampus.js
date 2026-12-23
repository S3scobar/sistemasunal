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
   salida y se mueven el mapa, la línea del día y los selectores.
   ============================================= */

const CAMPUS = { rob: 'Robledo', vol: 'El Volador', rio: 'Río' };
// Minutos de viaje, tomados de las rutas del metro que pasan por los mismos campus
const DURACION = { 'rob-vol': 15, 'vol-rob': 15, 'rio-vol': 5 };
const MINIMO_CAMBIO = 3;   // para bajarse en El Volador y tomar la que sube a Robledo

const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const aEspera = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
const enLista = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);

/**
 * Próxima salida de un campus a otro.
 * salidas: minutos por ruta · hora: la elegida por la persona, o null para usar el reloj
 * reloj: { m, dia (0 domingo), fecha 'AAAA-MM-DD' } en hora de Colombia · fin: último día del semestre
 */
function calcularViaje({ de, a, hora, reloj, fin, salidas }) {
  const conCambio = de === 'rio' && a === 'rob';
  const ruta = conCambio ? 'rio-vol' : `${de}-${a}`;
  const lista = salidas[ruta];
  const terminado = reloj.fecha > fin;
  const simulada = hora !== null || terminado;               // sin semestre no hay «ahora»: se muestra un día de clase
  const habil = reloj.dia > 0 && reloj.dia < 6;
  const m = hora ?? (terminado ? 600 : reloj.m);
  const i = simulada || habil ? lista.findIndex((x) => x >= m) : -1;
  const hay = i >= 0;
  const sale = lista[hay ? i : 0];

  let rotulo = 'Próxima salida', falta;
  if (hay) falta = sale === m ? 'Sale ya' : simulada ? `${aEspera(sale - m)} de espera` : `Sale en ${aEspera(sale - m)}`;
  else if (simulada) { rotulo = 'Primera del otro día'; falta = 'A esa hora ya no hay más rutas'; }
  else { rotulo = reloj.dia >= 5 || reloj.dia === 0 ? 'Primera del lunes' : 'Primera de mañana'; falta = habil ? 'Por hoy ya no hay más rutas' : 'Hoy no hay rutas'; }

  const llega = sale + DURACION[ruta];
  let detalle = `Llegas a El Volador cerca de las ${aHora(llega)}`;
  if (conCambio) {
    const cambio = salidas['vol-rob'].find((x) => x >= llega + MINIMO_CAMBIO);
    detalle += cambio === undefined ? ', pero ya no hay ruta a Robledo.'
      : `. Allí tomas la de las ${aHora(cambio)} y subes a Robledo cerca de las ${aHora(cambio + DURACION['vol-rob'])}.`;
  } else {
    const siguen = lista.slice((hay ? i : 0) + 1, (hay ? i : 0) + 4).map(aHora);
    detalle = `Llegas a ${CAMPUS[a]} cerca de las ${aHora(llega)}. ${siguen.length ? `Después ${siguen.length > 1 ? 'salen' : 'sale'} ${enLista(siguen)}.` : 'Es la última del día.'}`;
  }
  return { ruta, sale, m, desde: hay ? m : -1, rotulo, falta, detalle, terminado };
}

if (typeof module !== 'undefined') module.exports = { calcularViaje };
else iniciarRutas();

function iniciarRutas() {
  const pagina = $('#rutas');
  const estado = { de: 'rob', a: 'vol', hora: null };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const salidas = {};
  $$('.dia__marcas').forEach((n) => { salidas[n.dataset.ruta] = $$('i', n).map((i) => Number(i.dataset.m)); });

  const poner = (id, texto) => { const n = $(id); if (n.textContent !== texto) n.textContent = texto; };
  // Botón elegido de un selector; el fondo se desliza con las variables --n (cuántos) e --i (cuál)
  const elegir = (atributo, valor) => $$(`.seg [data-${atributo}]`).forEach((b, i) => {
    const activo = b.dataset[atributo] === valor;
    b.setAttribute('aria-pressed', activo);
    if (activo) b.parentElement.style.setProperty('--i', i);
  });

  function relojColombia() {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }));
    const dos = (n) => String(n).padStart(2, '0');
    return { m: d.getHours() * 60 + d.getMinutes(), dia: d.getDay(), fecha: `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}` };
  }

  function pintar() {
    const v = calcularViaje({ ...estado, reloj: relojColombia(), fin: pagina.dataset.fin, salidas });
    poner('#salida-rotulo', v.rotulo);
    poner('#salida-hora', aHora(v.sale));
    poner('#salida-falta', v.falta);
    poner('#salida-detalle', v.detalle);
    poner('#dia-modo', estado.hora !== null ? 'Salidas desde las' : v.terminado ? 'Un día de clase, desde las' : 'Ahora son las');
    poner('#dia-valor', aHora(v.m));
    const control = $('#dia-hora');
    control.value = v.m;
    control.setAttribute('aria-valuetext', aHora(v.m));
    $('#dia-ahora').hidden = estado.hora === null || v.terminado;
    $('#rutas-aviso').hidden = !v.terminado;

    elegir('de', estado.de);
    elegir('a', estado.a);
    $$('.campus').forEach((c) => { c.dataset.rol = c.dataset.de === estado.de ? 'origen' : c.dataset.de === estado.a ? 'destino' : ''; });
    $$('[data-ruta]').forEach((n) => { n.hidden = n.dataset.ruta !== v.ruta; });
    $$(`[data-ruta="${v.ruta}"] [data-m]`).forEach((n) => {
      const m = Number(n.dataset.m);
      n.dataset.estado = m === v.sale ? 'sigue' : m < v.desde ? 'pasada' : '';
    });
    moverBus();
  }

  let viajeDibujado = '';
  function moverBus() {
    const viaje = `${estado.de}-${estado.a}`;
    if (viaje === viajeDibujado) return;
    viajeDibujado = viaje;
    const A = 'M588 408C560 330 500 300 420 292', B = 'C330 284 330 170 250 150C200 138 170 150 132 128';
    const linea = $('#mapa-viaje');
    linea.setAttribute('d', { 'rio-vol': A, 'rio-rob': A + B }[viaje] || `M420 292${B}`);
    const bus = $('#mapa-bus');
    bus.querySelector('animateMotion')?.remove();
    if (quieto) {
      const p = linea.getPointAtLength(linea.getTotalLength() / 2);
      bus.setAttribute('transform', `translate(${p.x} ${p.y})`);
      return;
    }
    const mover = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion');
    const [ini, fin] = viaje === 'rob-vol' ? [0.92, 0.08] : [0.08, 0.92];   // el trazo va de Río a Robledo
    Object.entries({
      path: linea.getAttribute('d'), dur: viaje === 'rio-rob' ? '6.4s' : '4.4s', repeatCount: 'indefinite', calcMode: 'spline',
      keyPoints: `${ini};${fin};${fin}`, keyTimes: '0;0.75;1', keySplines: '.45 0 .55 1;0 0 1 1',
    }).forEach(([k, valor]) => mover.setAttribute(k, valor));
    bus.append(mover);
  }

  pagina.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.de) {
      estado.de = b.dataset.de;
      if (estado.de !== 'rio') estado.a = estado.de === 'rob' ? 'vol' : 'rob';   // de Río se puede ir a cualquiera de los dos
    } else if (b.dataset.a) {
      estado.a = b.dataset.a;
      if (estado.de === estado.a) estado.de = estado.a === 'rob' ? 'vol' : 'rob';
    } else if (b.dataset.metro) {
      elegir('metro', b.dataset.metro);
      $$('[data-estacion]').forEach((n) => { n.hidden = n.dataset.estacion !== b.dataset.metro; });
      return;
    } else if (b.dataset.m) {
      estado.hora = Number(b.dataset.m);
      $('#salida').scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
    } else if (b.id === 'dia-ahora') estado.hora = null;
    pintar();
  });
  $('#dia-hora').addEventListener('input', (e) => { estado.hora = Number(e.target.value); pintar(); });

  pintar();
  setInterval(pintar, 30000);
}
