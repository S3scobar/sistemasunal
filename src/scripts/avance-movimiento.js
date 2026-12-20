/* Movimiento del tablero de Mi avance (GSAP + ScrollTrigger + Lenis).
   - El tablero lo pinta public/js/avance.js y avisa con eventos: avance:dibujado, avance:pestana,
     avance:semestre y avance:filtro. Aquí solo se anima lo que ya está visible y pintado.
   - Con «reducir movimiento» no hay animaciones ni desplazamiento suave.
   - Si este archivo no carga, el tablero se ve completo y sin animar: nada empieza oculto. */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const punteroFino = matchMedia('(hover: hover) and (pointer: fine)').matches;

if (!reducir) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'power3.out', duration: 0.8 });
  iniciarLenis();
  let ctx = null;
  const curvasDibujadas = new WeakSet();

  document.addEventListener('avance:dibujado', (e) => {
    const { raiz, animar } = e.detail;
    if (ctx) ctx.revert();
    ctx = gsap.context(() => {
      if (animar) entrada(raiz);
      const panel = raiz.querySelector('.pestana-panel:not([hidden])');
      if (panel) prepararPanel(panel, animar, curvasDibujadas);
      inclinar(raiz);
    }, raiz);
    ScrollTrigger.refresh();
  });

  document.addEventListener('avance:pestana', (e) => {
    if (!ctx) return;
    ctx.add(() => {
      const { panel } = e.detail;
      gsap.fromTo(panel.children, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.07, clearProps: 'transform,opacity,visibility' });
      prepararPanel(panel, true, curvasDibujadas);
    });
    ScrollTrigger.refresh();
  });

  document.addEventListener('avance:semestre', (e) => {
    if (!ctx) return;
    ctx.add(() => {
      const { detalle } = e.detail;
      gsap.fromTo(detalle.children, { x: 16, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.5, stagger: 0.05, clearProps: 'transform,opacity,visibility' });
      gsap.fromTo([...detalle.querySelectorAll('tbody tr')].slice(0, 20), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, stagger: 0.025, delay: 0.12, clearProps: 'opacity,visibility' });
    });
  });

  document.addEventListener('avance:filtro', (e) => {
    if (!ctx || !e.detail.lista) return;
    ctx.add(() => {
      const visibles = [...e.detail.lista.children].filter((li) => !li.hidden).slice(0, 18);
      gsap.fromTo(visibles, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.03, clearProps: 'transform,opacity,visibility' });
    });
  });

  // Si el tablero ya estaba pintado cuando cargó este módulo, se conecta igual (sin animar la entrada)
  const yaPintado = document.querySelector('#avance-juego.tablero');
  if (yaPintado) document.dispatchEvent(new CustomEvent('avance:dibujado', { detail: { raiz: yaPintado, animar: false } }));
}

/* Primera vez: el perfil y las cifras entran en orden de lectura */
function entrada(raiz) {
  const tl = gsap.timeline();
  tl.fromTo(raiz.querySelector('.perfil__avatar'), { scale: 0.94, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity,visibility' })
    .fromTo(raiz.querySelectorAll('.perfil__id > *, .perfil__puntos > *'), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.1)
    .fromTo(raiz.querySelector('.perfil__xp-relleno'), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power4.out', clearProps: 'transform' }, 0.3)
    .fromTo(raiz.querySelectorAll('.cifras__item'), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.25)
    .fromTo(raiz.querySelector('.pestanas-juego'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, clearProps: 'opacity,visibility' }, 0.45);
}

/* Lo propio de cada pestaña la primera vez que se ve */
function prepararPanel(panel, animar, curvasDibujadas) {
  const curva = panel.querySelector('.curva');
  if (curva && animar && !curvasDibujadas.has(curva)) {
    curvasDibujadas.add(curva);
    dibujarCurva(curva);
  }
  const medallas = panel.querySelectorAll('.logros__rejilla > .logro');
  if (medallas.length && animar) {
    ScrollTrigger.batch(medallas, {
      start: 'top 88%',
      once: true,
      onEnter: (lote) => gsap.fromTo(lote, { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, clearProps: 'transform,opacity,visibility' }),
    });
  }
  const vitrina = panel.querySelectorAll('.vitrina__item .medalla');
  if (vitrina.length && animar) {
    gsap.fromTo(vitrina, { scale: 0.7, rotate: -8, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.9, ease: 'expo.out', stagger: 0.1, clearProps: 'transform,opacity,visibility' });
    gsap.fromTo(panel.querySelectorAll('.vitrina__item .medalla__brillo'), { xPercent: -140, autoAlpha: 1 }, { xPercent: 140, autoAlpha: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.12, delay: 0.5 });
  }
  const barras = panel.querySelectorAll('.barras__relleno, .composicion__aprobado, .tb-progreso > span');
  if (barras.length && animar) {
    gsap.fromTo(barras, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'power4.out', stagger: 0.04, clearProps: 'transform' });
  }
}

/* La línea de créditos se traza de izquierda a derecha y cada checkpoint aparece cuando la línea lo alcanza */
function dibujarCurva(curva) {
  const linea = curva.querySelector('.curva__linea');
  const items = curva.querySelectorAll('.curva__item');
  const tl = gsap.timeline({ delay: 0.15 });
  if (linea) tl.fromTo(linea, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: 'power3.inOut', clearProps: 'strokeDasharray,strokeDashoffset' });
  tl.fromTo(curva.querySelectorAll('.curva__area, .curva__proyeccion'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, clearProps: 'opacity,visibility' }, 0.6)
    .fromTo(items, { scale: 0.5, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'expo.out', stagger: 1.1 / Math.max(1, items.length), clearProps: 'transform,opacity,visibility' }, 0.1);
}

/* Medallas de la vitrina: se inclinan apenas hacia el puntero (solo mouse) */
function inclinar(raiz) {
  if (!punteroFino) return;
  raiz.querySelectorAll('[data-tilt]').forEach((el) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5 });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5 });
    gsap.set(el, { transformPerspective: 600 });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 8);
      rx(((e.clientY - r.top) / r.height - 0.5) * -8);
    });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}

/* Rueda del mouse suave en escritorio; en celulares Lenis no interviene (el scroll táctil sigue nativo) */
function iniciarLenis() {
  const lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 0.95,
    anchors: { offset: -80 },
    allowNestedScroll: true,
    prevent: (nodo) => Boolean(nodo.closest?.('dialog, [data-lenis-prevent], .sofia-ventana')),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  // Con un modal abierto el fondo no debe desplazarse
  new MutationObserver(() => (document.querySelector('dialog[open]') ? lenis.stop() : lenis.start()))
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
}
