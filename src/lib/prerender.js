// Ejecuta el script de una página (public/js/<nombre>.js) al compilar y devuelve lo que pintaría en cada
// contenedor, para que el contenido ya venga en el HTML y no dependa de que el buscador ejecute JavaScript.
// En el navegador el mismo script vuelve a pintar encima (agrega sesión, hora y cambios del panel), así que
// solo hay una plantilla que mantener.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leer = (ruta) => readFileSync(`public/${ruta}`, 'utf8');
const nada = () => {};

// Elemento de mentira: guarda lo que le pintan e ignora lo demás
const elemento = () => ({
  innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {},
  classList: { add: nada, remove: nada, toggle: nada, contains: () => false },
  addEventListener: nada, setAttribute: nada, querySelector: () => null, querySelectorAll: () => [],
});

export async function prerender(nombre, contenedores) {
  const elementos = {};
  const errores = [];
  const contexto = vm.createContext({
    EN_COMPILACION: true,
    console, setTimeout, URLSearchParams, setInterval: nada,
    location: { hash: '', search: '', pathname: '/' }, history: { replaceState: nada },
    document: { ...elemento(), body: elemento(), documentElement: elemento() },
    addEventListener: nada, matchMedia: () => ({ matches: false, addEventListener: nada }),
    $: (selector) => (elementos[selector] ??= elemento()),
    $$: () => [],
    esc: (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    cargarDatos: async (ruta) => JSON.parse(leer(`data/${ruta}.json`)),
    mostrarErrorDeCarga: (_, error) => errores.push(error),
  });
  contexto.window = contexto;
  vm.runInContext(leer(`js/${nombre}.js`), contexto, { filename: `${nombre}.js` });
  await new Promise((listo) => setTimeout(listo, 50));   // los datos llegan por promesas ya resueltas

  if (errores.length) throw errores[0];
  return Object.fromEntries(contenedores.map((id) => {
    // Un contenedor puede traer otro adentro (p. ej. #estrato dentro de #programa-contenido)
    const html = elementos[id]?.innerHTML.replace(/ id="([\w-]+)"><\/div>/g, (todo, hijo) => ` id="${hijo}">${elementos[`#${hijo}`]?.innerHTML ?? ''}</div>`);
    if (!html) throw new Error(`prerender: ${nombre}.js no pintó ${id}`);   // mejor que falle la compilación a publicar una página vacía
    return [id, html];
  }));
}
