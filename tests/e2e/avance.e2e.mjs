/* Prueba de punta a punta del tablero de Mi avance, en PC y en celular.
   Uso: npm run build && npx astro preview --port 4330  (en otra terminal)  y luego  npm run test:e2e
   No toca Supabase: el servicio de sesión se reemplaza por uno de prueba con la historia de ejemplo
   (tests/fixtures/historia-sia.mjs) y se bloquea cualquier petición a supabase.co. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { historiaTexto, CORREO } from '../fixtures/historia-sia.mjs';

const BASE = process.env.BASE_URL || 'http://localhost:4330';
const CHROME = process.env.CHROME_PATH || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].find((r) => existsSync(r));
const CAPTURAS = new URL('../../.hallmark/capturas/', import.meta.url);
mkdirSync(CAPTURAS, { recursive: true });
const captura = (n) => fileURLToPath(new URL(`${n}.png`, CAPTURAS));

const servicio = (texto) => `
  function estaSupabaseConfigurado() { return false; }
  var clienteSupabase;
  const ServicioAuth = {
    obtenerSesion: async () => ({ usuario: { id: 'u-prueba', correo: ${JSON.stringify(CORREO)}, nombre: 'Estudiante de prueba', ritmo: null, aceptoPolitica: true, historiaTexto: ${JSON.stringify(texto)} } }),
    actualizarHistoria: async () => true,
    estadisticasEnCache: () => null,
    obtenerEstadisticasLogros: async () => ({ primiparo: 100, 'primer-commit': 92.4 }),
    sincronizarLogrosDesbloqueados: async () => true,
    obtenerCodigoPromocion: async () => ({ ok: false, mensaje: 'Sin servidor en la prueba.' }),
    registrarAutorizacion: async () => true,
    iniciarConSmartKey: async () => {},
    cerrarSesion: async () => {},
  };
  window.ServicioAuth = ServicioAuth;`;

const resultados = [];
async function paso(nombre, fn) {
  try { await fn(); resultados.push(`ok   ${nombre}`); } catch (e) { resultados.push(`FAIL ${nombre}: ${e.message.split('\n')[0]}`); }
}

async function abrir(navegador, opciones, texto = historiaTexto()) {
  // El service worker del sitio pediría los archivos por su cuenta y se saltaría el servicio de prueba
  const contexto = await navegador.newContext({ serviceWorkers: 'block', ...opciones });
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push(String(e)));
  pagina.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  await pagina.route('**/js/supabase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: servicio(texto) }));
  await pagina.route(/supabase\.(co|js)|supabase-js/, (r) => r.abort());
  await pagina.goto(`${BASE}/avance.html`);
  await pagina.waitForSelector('#avance-juego.tablero .perfil', { timeout: 15000 });
  await pagina.waitForTimeout(400);
  return { contexto, pagina, errores };
}

const navegador = await chromium.launch({ executablePath: CHROME });

/* ---------- PC ---------- */
{
  const { contexto, pagina, errores } = await abrir(navegador, { viewport: { width: 1440, height: 900 } });
  // La bienvenida de logros aparece sola la primera vez: se cierra para seguir
  const cerrarDialogo = async () => { const b = pagina.locator('dialog[open] [data-cerrar]').first(); if (await b.count()) { await b.click(); await pagina.waitForTimeout(350); } };
  await pagina.waitForTimeout(1800);
  await cerrarDialogo();

  await paso('perfil, seis cifras y cuatro pestañas', async () => {
    assert.equal(await pagina.locator('.cifras__item').count(), 6);
    assert.deepEqual(await pagina.locator('.pestana-juego').evaluateAll((b) => b.map((x) => x.dataset.pestana)), ['ruta', 'metricas', 'logros', 'bitacora']);
    assert.equal(await pagina.inputValue('#nombre-jugador'), 'Estudiante de prueba');
  });
  await paso('la curva tiene un checkpoint por semestre y elige el último cerrado', async () => {
    const puntos = await pagina.locator('.curva__punto').count();
    assert.ok(puntos >= 7, `solo ${puntos} checkpoints`);
    assert.equal(await pagina.locator('.curva__punto[aria-pressed="true"]').getAttribute('data-semestre'), '20252');
    assert.match(await pagina.locator('.semestre__titulo').innerText(), /2025-2S/);
  });
  // Copia del tablero pintado, para pasarle el linter de Hallmark (el HTML lo arma JavaScript)
  const html = await pagina.evaluate(() => { document.querySelectorAll('.pestana-panel').forEach((p) => { p.hidden = false; }); const h = document.querySelector('#avance-juego').outerHTML; return h; });
  writeFileSync(fileURLToPath(new URL('tablero.html', CAPTURAS)), `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mi avance</title><link rel="stylesheet" href="../../public/css/avance-tablero.css"></head><body><main>${html}</main></body></html>`);
  await pagina.evaluate(() => document.querySelectorAll('.pestana-panel:not(#panel-ruta)').forEach((p) => { p.hidden = true; }));
  await pagina.locator('.ruta').screenshot({ path: captura('pc-ruta') });
  await pagina.screenshot({ path: captura('pc-arriba') });
  await paso('tocar un checkpoint muestra su desglose', async () => {
    await pagina.click('.curva__punto[data-semestre="20242"]');
    assert.match(await pagina.locator('.semestre__titulo').innerText(), /2024-2S/);
    assert.equal(await pagina.locator('#ruta-detalle .tb-tabla__fila--mal').count(), 1);
    assert.equal(await pagina.locator('.curva__punto[aria-pressed="true"]').count(), 1);
  });
  await paso('un checkpoint de proyección explica el ritmo', async () => {
    await pagina.locator('.curva__item--proyectado .curva__punto').last().click();
    assert.match(await pagina.locator('.semestre__tipo').innerText(), /Proyección/);
  });
  await paso('mover el ritmo recalcula la graduación', async () => {
    const antes = await pagina.locator('.meta__valor').innerText();
    await pagina.locator('#ritmo').fill('24');
    await pagina.locator('#ritmo').dispatchEvent('change');
    await pagina.waitForTimeout(300);
    assert.notEqual(await pagina.locator('.meta__valor').innerText(), antes);
    assert.ok(await pagina.locator('#ritmo-reiniciar').isVisible());
    await pagina.click('#ritmo-reiniciar');
  });
  await paso('Métricas: promedios, notas y componentes, con la pestaña en la URL', async () => {
    await pagina.click('#pest-metricas');
    await pagina.waitForTimeout(700);
    assert.ok(pagina.url().endsWith('#metricas'));
    assert.ok(await pagina.locator('.promedios__punto').count() >= 5);
    assert.equal(await pagina.locator('.barras__fila').count(), 5);
    assert.ok(await pagina.locator('.composicion__fila').count() >= 5);
  });
  await pagina.locator('#panel-metricas').screenshot({ path: captura('pc-metricas') });
  await paso('Logros: vitrina con 3 medallas y colección por rareza', async () => {
    await pagina.click('#pest-logros');
    await pagina.waitForTimeout(900);
    assert.equal(await pagina.locator('.vitrina__item').count(), 3);
    assert.ok(await pagina.locator('.coleccion__fila').count() >= 4);
    assert.ok(await pagina.locator('.proximo').count() >= 1);
  });
  await pagina.locator('#panel-logros').screenshot({ path: captura('pc-logros') });
  await paso('fijar un logro en la vitrina y que se recuerde', async () => {
    await pagina.click('[data-editar-vitrina]');
    const id = await pagina.locator('.logro--listo:not(.logro--fijado)').last().getAttribute('data-id');
    await pagina.click(`.logro[data-id="${id}"]`);
    assert.equal(await pagina.locator('.vitrina__item').first().getAttribute('data-abrir-logro'), id);
    assert.deepEqual(JSON.parse(await pagina.evaluate(() => localStorage.getItem('sistemasunal.avance.vitrina.v1:u-prueba'))), [id]);
    await pagina.click('[data-editar-vitrina]');
    assert.equal(await pagina.locator('.logros--editando').count(), 0);
  });
  await paso('un logro desbloqueado dice en qué semestre se ganó', async () => {
    const fechado = pagina.locator('.logro--listo .logro__estado', { hasText: 'Desbloqueado en' }).first();
    assert.ok(await fechado.count(), 'ningún logro fechado');
    await fechado.click();
    await pagina.waitForSelector('dialog[open] .dialogo-logro__fecha');
    await cerrarDialogo();
  });
  await paso('filtro de completados', async () => {
    await pagina.click('.logros__filtro[data-filtro="desbloqueados"]');
    const visibles = await pagina.locator('.logros__rejilla > .logro:visible').evaluateAll((l) => l.map((x) => x.classList.contains('logro--listo')));
    assert.ok(visibles.length > 0 && visibles.every(Boolean));
  });
  await paso('Bitácora: filtrar por semestre', async () => {
    await pagina.click('#pest-bitacora');
    await pagina.selectOption('[data-filtro-bitacora="semestre"]', '2024-1S');
    const filas = await pagina.locator('.tb-tabla--bitacora tbody tr:visible').count();
    assert.equal(filas, 5);
  });
  await pagina.locator('#panel-bitacora').screenshot({ path: captura('pc-bitacora') });
  await paso('recargar con #logros abre esa pestaña', async () => {
    await pagina.evaluate(() => { location.hash = 'metricas'; });
    await pagina.waitForTimeout(200);
    assert.equal(await pagina.locator('#pest-metricas').getAttribute('aria-selected'), 'true', 'el cambio de hash no cambió de pestaña');
    await pagina.goto(`${BASE}/avance.html#logros`);
    await pagina.reload();
    await pagina.waitForSelector('#avance-juego.tablero .perfil');
    assert.equal(await pagina.locator('#pest-logros').getAttribute('aria-selected'), 'true');
  });
  await paso('sin errores en la consola (PC)', async () => assert.deepEqual(errores, []));
  await contexto.close();
}

/* ---------- Celular ---------- */
{
  const { contexto, pagina, errores } = await abrir(navegador, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pagina.waitForTimeout(1800);
  const b = pagina.locator('dialog[open] [data-cerrar]').first(); if (await b.count()) { await b.click(); await pagina.waitForTimeout(350); }
  await paso('celular: sin desplazamiento horizontal de la página', async () => {
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  });
  await paso('celular: la curva se desliza de lado y el checkpoint responde al toque', async () => {
    const r = await pagina.locator('.curva-scroll').evaluate((el) => ({ ancho: el.scrollWidth, visible: el.clientWidth }));
    assert.ok(r.ancho > r.visible, 'la curva no se desliza');
    await pagina.locator('.curva__punto[data-semestre="20231"]').tap();
    assert.match(await pagina.locator('.semestre__titulo').innerText(), /2023-1S/);
  });
  await pagina.screenshot({ path: captura('movil-arriba') });
  await pagina.locator('.ruta').screenshot({ path: captura('movil-ruta') });
  for (const id of ['metricas', 'logros', 'bitacora']) {
    await pagina.locator(`#pest-${id}`).tap();
    await pagina.waitForTimeout(900);
    await pagina.locator(`#panel-${id}`).screenshot({ path: captura(`movil-${id}`) });
  }
  await paso('celular: botones de 40 px o más en las pestañas y filtros', async () => {
    const altos = await pagina.locator('.pestana-juego').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().height));
    assert.ok(altos.every((h) => h >= 40), altos.join(','));
  });
  await paso('celular: sin errores en la consola', async () => assert.deepEqual(errores, []));
  await contexto.close();
}

/* ---------- Primíparo: sin materias todavía ---------- */
{
  const texto = 'Portal de Servicios Académicos\nestudianteprueba\n3534 INGENIERÍA DE SISTEMAS E INFORMÁTICA\nFacultad: FACULTAD DE MINAS\nResumen de créditos\nTOTAL 160 0 160 0 0';
  const { contexto, pagina, errores } = await abrir(navegador, { viewport: { width: 390, height: 844 } }, texto);
  await pagina.waitForTimeout(1800);
  const cerrar = pagina.locator('dialog[open] [data-cerrar]').first(); if (await cerrar.count()) { await cerrar.click(); await pagina.waitForTimeout(350); }
  await paso('primíparo: el tablero carga con proyección y estados vacíos, sin errores', async () => {
    assert.ok(await pagina.locator('.curva__item--proyectado').count() > 0);
    await pagina.locator('#pest-metricas').click();
    assert.ok(await pagina.locator('#panel-metricas .tb-vacio').count() > 0);
    await pagina.locator('#pest-bitacora').click();
    assert.ok(await pagina.locator('#panel-bitacora .tb-vacio').count() > 0);
    assert.deepEqual(errores, []);
  });
  await contexto.close();
}

/* ---------- Reducir movimiento ---------- */{
  const { contexto, pagina } = await abrir(navegador, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await paso('con «reducir movimiento» todo se ve de una vez', async () => {
    const opacidades = await pagina.locator('.perfil, .cifras__item, .curva__item').evaluateAll((l) => l.map((x) => getComputedStyle(x).opacity));
    assert.ok(opacidades.every((o) => o === '1'), opacidades.join(','));
  });
  await contexto.close();
}

await navegador.close();
console.log(resultados.join('\n'));
const fallas = resultados.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${resultados.length - fallas} de ${resultados.length} pasos bien`);
process.exit(fallas ? 1 : 0);
