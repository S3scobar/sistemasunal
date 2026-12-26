/* Service worker del portal · Sistemas UNAL Medellín
   Objetivo: pedirle a Vercel lo mínimo. Lo que ya se descargó sale de la copia guardada en el dispositivo (Cache Storage):
   - Páginas, código y datos: hasta que se publique una versión nueva. Eso se pregunta a /version.json (una sola
     petición diminuta) máximo cada 10 minutos, al entrar a una página no guardada o al recargar.
   - Imágenes: 7 días, o hasta que se publique alguna distinta.
   No toca nada de otros dominios (Supabase, fuentes, etc.). */
const PAGINAS = 'sistemasunal-paginas';
const IMAGENES = 'sistemasunal-imagenes';
const INTERVALO = 10 * 60 * 1000;
const DIAS_IMAGEN = 7 * 24 * 60 * 60 * 1000;
const ESTADO = '/__version';
let revisando = null;

self.addEventListener('install', (evento) => {
  // Con el service worker dormido, Chrome pide la página a la red por adelantado aunque haya copia: así no lo hace
  evento.addRoutes?.({ condition: { requestMode: 'navigate' }, source: 'fetch-event' })?.catch(() => {});
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== PAGINAS && c !== IMAGENES).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Guarda la respuesta con la hora de este dispositivo (la del servidor puede no coincidir)
async function guardar(nombre, peticion, respuesta) {
  const cabeceras = new Headers(respuesta.headers);
  cabeceras.delete('content-encoding');
  cabeceras.delete('content-length');
  cabeceras.set('x-guardada', Date.now());
  const cuerpo = await respuesta.blob();
  await (await caches.open(nombre)).put(peticion, new Response(cuerpo, { status: respuesta.status, headers: cabeceras }));
}

const leerEstado = async () => (await caches.match(ESTADO, { cacheName: PAGINAS }))?.json();

// Si hay un despliegue nuevo, las páginas guardadas antes quedan como «viejas»: se vuelven a pedir,
// pero no se borran, para que sin internet se sigan viendo
function revisarVersion(forzar) {
  revisando ||= (async () => {
    const estado = await leerEstado();
    if (!forzar && estado && Date.now() - estado.hora < INTERVALO) return;
    const { v, i } = await (await fetch('/version.json', { cache: 'no-store', signal: AbortSignal.timeout?.(3000) })).json();
    const desde = estado && estado.v !== v ? Date.now() : estado?.desde || 0;
    const desdeImg = estado?.i && estado.i !== i ? Date.now() : estado?.desdeImg || 0;
    await (await caches.open(PAGINAS)).put(ESTADO, new Response(JSON.stringify({ v, i, desde, desdeImg, hora: Date.now() })));
  })().catch(() => {}).finally(() => { revisando = null; });   // sin internet: se sigue con la copia
  return revisando;
}

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/version.json') return;
  const imagen = url.pathname.startsWith('/img/');
  const conHuella = url.pathname.startsWith('/_astro/');   // el nombre cambia si cambia el contenido
  const nombre = imagen ? IMAGENES : PAGINAS;

  evento.respondWith((async () => {
    if (peticion.mode === 'navigate') {
      const recarga = ['reload', 'no-cache'].includes(peticion.cache);
      await revisarVersion(recarga || !(await caches.match(peticion, { cacheName: PAGINAS })));
    }
    const guardada = await caches.match(peticion, { cacheName: nombre });
    const { desde = 0, desdeImg = 0 } = (await leerEstado()) || {};
    if (guardada) {
      const hora = Number(guardada.headers.get('x-guardada'));
      const vigente = imagen ? hora > desdeImg && Date.now() - hora < DIAS_IMAGEN : conHuella || hora > desde;
      if (vigente) return guardada;
    }
    try {
      // Lo de /_astro/ lleva huella en el nombre y las imágenes duran 7 días: sirve la copia del navegador,
      // salvo que se hayan publicado imágenes distintas.
      // Lo demás se confirma con el servidor para no mezclar versiones (si no cambió, responde 304 sin contenido).
      const respuesta = await fetch(peticion, conHuella || (imagen && !desdeImg) ? undefined : { cache: 'no-cache' });
      if (respuesta.status === 200 && respuesta.type === 'basic') evento.waitUntil(guardar(nombre, peticion, respuesta.clone()).catch(() => {}));
      return respuesta;
    } catch (error) {
      const copia = guardada || await caches.match(peticion, { ignoreSearch: true });
      if (copia) return copia;
      if (peticion.mode === 'navigate') {
        const inicio = await caches.match('/index.html', { ignoreSearch: true });
        if (inicio) return inicio;
      }
      throw error;
    }
  })());
});
