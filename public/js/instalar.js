/* ==============================================================================
   PORTAL WEB · INGENIERÍA DE SISTEMAS E INFORMÁTICA · UNAL SEDE MEDELLÍN
   Botón "Instalar": el navegador lo hace solo donde puede (Android, Chrome y Edge) y donde no,
   se abre el paso a paso. Igual que en las otras webs de la Facultad.
   Autoría: Santiago Escobar Arias · saescobara@unal.edu.co
   Firma de autoría: SEA-SIS-UNAL-2026-AUTH-F45123
   Todos los derechos reservados © 2026. Ver LICENSE.
   ============================================================================== */
(() => {
  'use strict';

  // Service worker: hace que el navegador reconozca la web como app y permite ver lo último guardado sin internet
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'all' }).catch(() => {}));
  }

  const botones = document.querySelectorAll('[data-instalar]');
  // App instalada: no hay nada que instalar, pero sí avisar cuando se publica una versión nueva (la app puede quedar abierta días)
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
    const actual = document.querySelector('meta[name="version"]')?.content;
    if (!actual) return;
    const aviso = document.createElement('div');
    aviso.className = 'version-nueva';
    aviso.setAttribute('role', 'status');
    document.body.appendChild(aviso);
    const revisar = async () => {
      if (document.hidden || aviso.firstChild) return;
      try {
        // Máximo una consulta cada 10 minutos, aunque se cambie de app o de pestaña muchas veces
        if (Date.now() - Number(localStorage.getItem('version_revisada')) < 10 * 60 * 1000) return;
        localStorage.setItem('version_revisada', Date.now());
        const { v } = await (await fetch('/version.json', { cache: 'no-store' })).json();
        if (!v || v === actual || aviso.firstChild) return;
        aviso.innerHTML = '<span>Hay una versión nueva</span><button type="button">Actualizar</button>';
        aviso.querySelector('button').addEventListener('click', async () => {
          try { await Promise.all((await caches.keys()).map((c) => caches.delete(c))); } catch { /* sin caché: basta recargar */ }
          location.reload();
        });
      } catch { /* sin internet: se revisa al volver */ }
    };
    document.addEventListener('visibilitychange', revisar);
    window.addEventListener('load', revisar);
    return;
  }

  const ua = navigator.userAgent || '';
  const ipad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // el iPad se hace pasar por Mac
  const ios = ipad || /iPhone|iPod/.test(ua);
  const enApp = (ios || /Android/.test(ua)) && /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|GSA\/|\bLine\//.test(ua);
  const equipo = enApp ? 'en-app' : ios ? (/CriOS|FxiOS|EdgiOS|OPT\//.test(ua) ? 'ios-otro' : ipad ? 'ipad' : 'iphone') : /Android/.test(ua) ? 'android' : 'pc';
  const pestana = ios ? 'iphone' : /Android/.test(ua) ? 'android' : 'pc';

  let oferta = null;                                   // evento beforeinstallprompt (Chrome, Edge, Android)
  let ventana = null;

  const icono = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PUNTOS = icono('M5 12h.01M12 12h.01M19 12h.01');
  const PUNTOS_V = icono('M12 5h.01M12 12h.01M12 19h.01');
  const COMPARTIR = icono('M12 3v12m0-12L8 7m4-4 4 4M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2');
  const BAJAR = icono('m6 9 6 6 6-6');
  const MAS = icono('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8');
  const MONITOR = icono('M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 21h8M12 7v6m-3-3 3 3 3-3');

  const paso = (titulo, texto, dibujo = '', solo = '') =>
    `<li${solo && ` data-pasos="${solo}"`}><div><b>${titulo}</b><p>${texto}</p></div>${dibujo && `<div class="dib" aria-hidden="true">${dibujo}</div>`}</li>`;
  const direccion = (boton) => `<span class="dib__barra"><span>sistemasunal</span><i class="toca">${boton}</i></span>`;

  const PLANTILLA = `
    <div class="inst__c">
      <button type="button" class="inst__x" data-cerrar aria-label="Cerrar">${icono('M18 6 6 18M6 6l12 12')}</button>
      <div class="inst__cab"><img src="img/app/icono-192.png" alt="" width="64" height="64"><div><h2 id="instalar-t">Instala Sistemas</h2><p>Se abre como una app y lo último que viste funciona sin internet.</p></div></div>
      <div class="inst__equipos" role="group" aria-label="Tu equipo">
        <button type="button" data-equipo="iphone">iPhone</button><button type="button" data-equipo="android">Android</button><button type="button" data-equipo="pc">Computador</button>
      </div>

      <ol class="inst__p" data-pasos="iphone ipad ios-otro">
        ${paso('Toca los tres puntos y luego Compartir', `Están al lado de la dirección. Si ya ves el ícono ${COMPARTIR} en la barra, tócalo de una.`, `${direccion(PUNTOS)}<span class="dib__fila dib__fila--ini">${COMPARTIR}Compartir</span>`, 'iphone')}
        ${paso('Toca Compartir y luego Ver más', 'Compartir es el cuadro con la flecha hacia arriba, en la barra de arriba.', `${direccion(COMPARTIR)}<span class="dib__fila">Ver más${BAJAR}</span>`, 'ipad')}
        ${paso('Toca Compartir en la barra de la dirección', 'Es el cuadro con la flecha hacia arriba. Si no lo ves, abre esta página en Safari.', direccion(COMPARTIR), 'ios-otro')}
        ${paso('Baja y elige Agregar a Inicio', '¿No aparece? Al final de la lista toca Editar acciones. Si abriste la página desde otra app, ábrela en Safari.', `<span class="dib__fila dib__fila--gris">Agregar a marcadores</span><span class="dib__fila toca">Agregar a Inicio${MAS}</span>`)}
        ${paso('Deja encendido «Abrir como app web» y toca Agregar', 'Listo: Sistemas queda en tu pantalla de inicio.', '<span class="dib__fila">Abrir como app web<i class="dib__si"></i></span><span class="dib__ok toca">Agregar</span>')}
      </ol>

      <div data-pasos="en-app">
        <p class="inst__n">Estás dentro de otra app y desde aquí no se puede instalar. Pásate al navegador:</p>
        <ol class="inst__p">
          ${paso('Toca el menú de esta app', `Suele ser ${PUNTOS}, arriba a la derecha.`)}
          ${paso('Elige abrir en el navegador', 'En iPhone debe ser Safari. En Android, Chrome.')}
          ${paso('Allá, toca Instalar otra vez', 'También puedes copiar el enlace y pegarlo en el navegador.')}
        </ol>
        <button type="button" class="inst__copiar">Copiar enlace</button>
      </div>

      <ol class="inst__p" data-pasos="android">
        ${paso('Abre el menú del navegador', `Son los tres puntos ${PUNTOS_V} de Chrome, a la derecha.`)}
        ${paso('Toca Agregar a la pantalla principal', 'En otros navegadores dice «Instalar app».')}
        ${paso('Confirma con Instalar', 'Sistemas aparece con tus demás apps.')}
      </ol>

      <div data-pasos="instalada">
        <p class="inst__n">Ya la tienes instalada: ábrela desde tus apps con el ícono de Sistemas. Se actualiza sola.</p>
      </div>

      <ol class="inst__p" data-pasos="pc">
        ${paso('En Chrome o Edge, busca el ícono de instalar', `Está a la derecha de la dirección: ${MONITOR}.`)}
        ${paso('¿No sale? Ábrelo desde el menú', `Toca ${PUNTOS_V}, luego Guardar y compartir, e Instalar.`)}
        ${paso('En Safari de Mac', 'Menú Archivo, Agregar al Dock. En Firefox no se puede: usa Chrome o Edge.')}
      </ol>
    </div>`;

  function ver(cual) {
    ventana.querySelectorAll('[data-pasos]').forEach((n) => { n.hidden = !n.dataset.pasos.split(' ').includes(cual); });
    const activa = cual === 'en-app' ? pestana : cual === 'ipad' || cual === 'ios-otro' ? 'iphone' : cual;
    ventana.querySelectorAll('[data-equipo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.equipo === activa)));
    ventana.querySelector('.inst__equipos').hidden = cual === 'instalada';
  }

  function crearVentana() {
    ventana = document.createElement('dialog');
    ventana.className = 'inst';
    ventana.setAttribute('aria-labelledby', 'instalar-t');
    ventana.innerHTML = PLANTILLA;
    ventana.addEventListener('click', async (e) => {
      if (e.target === ventana || e.target.closest('[data-cerrar]')) { ventana.close(); return; }
      const elegido = e.target.closest('[data-equipo]')?.dataset.equipo;
      if (elegido) { ver(elegido === pestana ? equipo : elegido); return; }
      const copiar = e.target.closest('.inst__copiar');
      if (!copiar) return;
      try { await navigator.clipboard.writeText(`${location.origin}/`); copiar.textContent = 'Enlace copiado'; } catch { copiar.textContent = location.host; }
    });
    document.body.appendChild(ventana);
  }

  function abrirPasos(cual = equipo) {
    if (!ventana) crearVentana();
    ver(cual);
    ventana.showModal();
  }

  // Android, Chrome y Edge avisan cuando dejan instalar; si ya está instalada, no avisan nunca
  async function instalar() {
    if (!oferta && !ios && !enApp && 'onbeforeinstallprompt' in window) {
      const instaladas = await navigator.getInstalledRelatedApps?.().catch(() => []);
      if (instaladas?.length) { abrirPasos('instalada'); return; }
      // Toque apenas cargada la página: el aviso puede venir en camino
      if (performance.now() < 8000) await new Promise((listo) => { window.addEventListener('beforeinstallprompt', listo, { once: true }); setTimeout(listo, 2000); });
    }
    if (!oferta) { abrirPasos(); return; }
    const evento = oferta;
    oferta = null;                                     // cada oferta sirve una sola vez
    try { await evento.prompt(); } catch { abrirPasos(); }
  }

  const mostrar = (si) => botones.forEach((b) => { b.hidden = !si; });
  botones.forEach((b) => b.addEventListener('click', () => instalar()));
  mostrar(true);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); oferta = e; mostrar(true); });
  window.addEventListener('appinstalled', () => { oferta = null; mostrar(false); });
})();
