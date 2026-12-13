/* Scroll de Inicio: cada tramo responde al desplazamiento para que bajar se sienta como recorrer una terminal viva.
   - Barra de progreso de lectura bajo la navegación.
   - La portada se aleja suavemente al bajar (parallax).
   - Los títulos «se decodifican» al entrar, como texto llegando por consola.
   - Tarjetas, ficha técnica y acreditación aparecen en cascada a medida que llegan (el contenido se carga por JS).
   - Las cifras cuentan desde cero y los banderines de los grupos se mecen con la velocidad del scroll.
   Solo corre si la persona no pidió reducir movimiento (lo controla movimiento.js). */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/* 1. Progreso de lectura */
const barra = document.createElement('div');
barra.className = 'progreso-scroll';
barra.setAttribute('aria-hidden', 'true');
document.body.append(barra);
gsap.to(barra, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

/* 2. Portada: el contenido sube y se atenúa; el fondo va más lento */
const portada = document.querySelector('.portada');
if (portada) {
  gsap.timeline({ scrollTrigger: { trigger: portada, start: 'top top', end: 'bottom top', scrub: 0.6 } })
    .to(portada.querySelector('.portada__contenido'), { yPercent: -14, autoAlpha: 0.25, ease: 'none' }, 0)
    .to(portada.querySelector('.portada__logo-wrap'), { scale: 0.9, ease: 'none' }, 0)
    .fromTo(portada, { backgroundPositionY: '50%' }, { backgroundPositionY: '62%', ease: 'none' }, 0);
}

/* 3. Títulos que se decodifican */
const SIGNOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&/<>_';
function decodificar(el) {
  const final = el.textContent;
  el.setAttribute('aria-label', final);
  const estado = { p: 0 };
  gsap.to(estado, {
    p: 1, duration: 0.9, ease: 'power2.out',
    onUpdate: () => {
      const n = Math.floor(estado.p * final.length);
      el.textContent = final.slice(0, n) + [...final.slice(n)].map((c) => (c === ' ' ? ' ' : SIGNOS[(Math.random() * SIGNOS.length) | 0])).join('');
    },
    onComplete: () => { el.textContent = final; },
  });
}

/* 4. Cifras que cuentan desde cero (solo números enteros sin texto extra) */
function contar(el) {
  const nodo = [...el.childNodes].find((n) => n.nodeType === 3 && /^\s*\d[\d.]*\s*$/.test(n.textContent));
  if (!nodo || /c[oó]digo|snies|nit/i.test((el.closest('li') || el).textContent)) return;   // los códigos no son cantidades
  const texto = nodo.textContent.trim();
  const valor = Number(texto.replace(/\./g, ''));
  if (!Number.isFinite(valor) || valor < 2) return;
  const formato = (v) => (texto.includes('.') ? Math.round(v).toLocaleString('es-CO') : String(Math.round(v)));
  const estado = { v: 0 };
  nodo.textContent = formato(0);
  gsap.to(estado, { v: valor, duration: 1.4, ease: 'power3.out', onUpdate: () => { nodo.textContent = formato(estado.v); } });
}

/* 5. Piezas que entran en cascada. El contenido llega después (inicio.js), así que se registran al aparecer en el DOM. */
const PIEZAS = '.programa__texto > *, .ficha > li, .estrato, .acreditacion__cabecera, .acreditacion__tarjeta, .rasgo, .grupo, .seccion-titulo__intro, .perfil__fuente';
const vistos = new WeakSet();

function registrar(raiz) {
  const alto = innerHeight;
  const nuevas = [...raiz.querySelectorAll(PIEZAS)].filter((el) => !vistos.has(el) && el.getBoundingClientRect().top > alto * 0.9);
  nuevas.forEach((el) => vistos.add(el));
  if (nuevas.length) {
    gsap.set(nuevas, { autoAlpha: 0, y: 36, rotateX: 8, transformPerspective: 900, transformOrigin: '50% 100%' });
    ScrollTrigger.batch(nuevas, {
      start: 'top 90%', once: true, interval: 0.08,
      onEnter: (lote) => gsap.to(lote, {
        autoAlpha: 1, y: 0, rotateX: 0, duration: 0.85, ease: 'power3.out', stagger: 0.07, overwrite: true,
        clearProps: 'transform,opacity,visibility',
        onStart() { lote.forEach((el) => el.querySelectorAll('.ficha__valor, .acreditacion__anio-badge').forEach(contar)); },
      }),
    });
  }
  raiz.querySelectorAll('.seccion-titulo h2, .acreditacion h3').forEach((h) => {
    if (vistos.has(h)) return;
    vistos.add(h);
    ScrollTrigger.create({ trigger: h, start: 'top 88%', once: true, onEnter: () => decodificar(h) });
  });
  if (nuevas.length) ScrollTrigger.refresh();
}

/* 6. Banderines de los grupos: se mecen según la velocidad del scroll y vuelven a su sitio */
let meceo;
function mecerBanderines() {
  const lista = document.querySelector('.grupos__lista');
  if (!lista || meceo) return;
  const ajustar = gsap.quickTo(lista.querySelectorAll('.banderin'), 'skewY', { duration: 0.6, ease: 'power3.out' });
  meceo = ScrollTrigger.create({
    trigger: lista, start: 'top bottom', end: 'bottom top',
    onUpdate: (st) => ajustar(gsap.utils.clamp(-6, 6, st.getVelocity() / -180)),
    onLeave: () => ajustar(0), onLeaveBack: () => ajustar(0),
  });
}

const main = document.querySelector('main');
// Cifras de la portada: cuentan una sola vez cuando se dibujan
let cifrasContadas = false;
let espera;
new MutationObserver(() => {
  clearTimeout(espera);
  espera = setTimeout(revisar, 120);   // agrupa los cambios (los títulos que se decodifican también mueven el DOM)
}).observe(document.body, { childList: true, subtree: true });
function revisar() {
  registrar(main);
  mecerBanderines();
  const cifras = document.querySelectorAll('#portada-cifras > li');
  if (!cifrasContadas && cifras.length) { cifrasContadas = true; cifras.forEach(contar); }
}
revisar();
