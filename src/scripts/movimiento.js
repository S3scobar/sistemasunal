/* Movimiento del sitio: sutil, nunca bloquea la lectura.
   - Sin animaciones si la persona pidió «reducir movimiento».
   - Solo se animan bloques que aún no se ven: nada visible desaparece ni parpadea, y si este
     archivo no carga, la página queda exactamente igual que antes. */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reducir) {
  gsap.registerPlugin(ScrollTrigger);

  // Rueda del mouse suave; en celulares Lenis no interviene (el scroll táctil sigue nativo)
  const lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 0.95,
    anchors: { offset: -80 },          // la barra fija no tapa el título al saltar a un ancla
    allowNestedScroll: true,           // listas, chat de sofIA y modales con scroll propio siguen funcionando
    prevent: (nodo) => Boolean(nodo.closest?.('dialog, [data-lenis-prevent], .sofia-ventana')),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  // Con un modal abierto el fondo no debe desplazarse
  new MutationObserver(() => (document.querySelector('dialog[open]') ? lenis.stop() : lenis.start()))
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

  // Secciones que entran a la vista: suben 24 px y aparecen. El contenido llega después por JS,
  // así que se anima el bloque contenedor, no sus piezas.
  // Inicio tiene su propia coreografía (pieza por pieza), así que ahí solo se anima el pie
  const esInicio = document.body.dataset.pagina === 'inicio';
  if (esInicio) import('./inicio-scroll.js');
  const alto = innerHeight;
  const bloques = [...document.querySelectorAll(esInicio ? '.pie' : 'main > section, main > .contenedor > section, .pie')]
    .filter((el) => el.getBoundingClientRect().top > alto * 0.92);
  gsap.set(bloques, { autoAlpha: 0, y: 24 });
  ScrollTrigger.batch(bloques, {
    start: 'top 88%',
    once: true,
    onEnter: (lote) => gsap.to(lote, {
      autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity,visibility',
    }),
  });

  // El pie y las secciones que cargan después cambian el alto de la página: recalcular posiciones
  let espera;
  // true: si la página se está moviendo espera a que pare; recalcular a la mitad corta el desplazamiento
  new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(() => ScrollTrigger.refresh(true), 150); })
    .observe(document.body);
}
