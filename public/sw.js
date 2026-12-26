/* Service worker del portal · Sistemas UNAL Medellín
   Estrategia: lo que se pidió hace menos de 5 minutos sale de la copia guardada (cambiar de pestaña es inmediato);
   lo demás va primero a la red y, si no hay internet, se usa la última copia. Al recargar la página se pide todo de nuevo.
   No toca nada de otros dominios (Supabase, fuentes, etc.). */
const CACHE = 'sistemasunal-v3';
const RECIENTE = 5 * 60 * 1000;
let recargadoEn = 0;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Guarda la respuesta con la hora de este dispositivo (la del servidor puede no coincidir)
async function guardar(peticion, respuesta) {
  const cabeceras = new Headers(respuesta.headers);
  cabeceras.delete('content-encoding');
  cabeceras.delete('content-length');
  cabeceras.set('x-guardada', Date.now());
  const cuerpo = await respuesta.blob();
  await (await caches.open(CACHE)).put(peticion, new Response(cuerpo, { status: respuesta.status, headers: cabeceras }));
}

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  // El intercampus viene de la web de Minas: se guarda también para verlo sin internet
  if ((url.origin !== self.location.origin && !url.href.startsWith('https://ingenieria-de-minas-y-metalurgia.github.io/Minas/')) || url.pathname.startsWith('/api/')) return;

  if (peticion.mode === 'navigate' && ['reload', 'no-cache'].includes(peticion.cache)) recargadoEn = Date.now();

  evento.respondWith((async () => {
    const guardada = await caches.match(peticion);
    const hora = Number(guardada?.headers.get('x-guardada'));
    if (hora > recargadoEn && Date.now() - hora < RECIENTE) return guardada;
    try {
      const respuesta = await fetch(peticion);
      if (respuesta.status === 200 && (respuesta.type === 'basic' || respuesta.type === 'cors')) evento.waitUntil(guardar(peticion, respuesta.clone()).catch(() => {}));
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
