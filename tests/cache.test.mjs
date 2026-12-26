// Guardado en el dispositivo: la versión sale del contenido y sw.js pide solo lo que cambió
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { sellar } from '../tools/version.mjs';
import { VERSION as MARCA } from '../src/lib/version.js';

const SW = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

test('la versión cambia solo si cambia la web, y las imágenes van aparte', () => {
  const armar = (html, img) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'version-'));
    fs.mkdirSync(path.join(d, 'img'));
    fs.writeFileSync(path.join(d, 'index.html'), `<meta name="version" content="${MARCA}">${html}`);
    fs.writeFileSync(path.join(d, 'img/a.webp'), img);
    const sello = sellar(d);
    assert.match(fs.readFileSync(path.join(d, 'index.html'), 'utf8'), new RegExp(`content="${sello.v}"`));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'version.json'), 'utf8')), sello);
    return sello;
  };
  const uno = armar('a', '1'), igual = armar('a', '1'), foto = armar('a', '2'), texto = armar('b', '1');
  assert.deepEqual(igual, uno);
  assert.equal(foto.v, uno.v); assert.notEqual(foto.i, uno.i);
  assert.notEqual(texto.v, uno.v); assert.equal(texto.i, uno.i);
});

// Un navegador de mentira con lo que usa sw.js: red, Cache Storage y reloj
function montar() {
  const base = 'https://sistemas.test', cajas = new Map(), oyentes = {}, pedidas = [], reloj = { t: 1e12 };
  const red = { v: 'a', i: 'x', archivos: { '/': 'uno', '/data/a.json': 'dato', '/img/logo.webp': 'logo' } };
  const url = (k) => new URL(k.url ?? k, base).href;
  const caja = (n) => cajas.get(n) ?? cajas.set(n, new Map()).get(n);
  class Fecha extends Date { static now() { reloj.t += 1; return reloj.t; } }
  const fetch = async (p, { cache } = {}) => {
    const ruta = p.url ? new URL(p.url).pathname : p;
    pedidas.push(cache ? `${ruta} ${cache}` : ruta);
    const cuerpo = ruta === '/version.json' ? JSON.stringify({ v: red.v, i: red.i }) : red.archivos[ruta];
    const r = Object.defineProperty(new Response(cuerpo), 'type', { value: 'basic' });
    r.clone = () => new Response(cuerpo);
    return r;
  };
  const self = { addEventListener: (n, f) => { oyentes[n] = f; }, skipWaiting() {}, location: { origin: base } };
  vm.runInNewContext(SW, {
    self, fetch, Response, Headers, URL, AbortSignal, Date: Fecha,
    caches: {
      open: async (n) => ({ put: async (k, r) => { caja(n).set(url(k), r); } }),
      match: async (k, { cacheName } = {}) => (cacheName ? [caja(cacheName)] : [...cajas.values()]).map((c) => c.get(url(k))).find(Boolean)?.clone(),
    },
  });
  const pedir = async (ruta, mode = 'cors', cache = 'default') => {
    const esperas = []; let respuesta;
    oyentes.fetch({ request: { url: base + ruta, method: 'GET', mode, cache }, waitUntil: (p) => esperas.push(p), respondWith: (p) => { respuesta = p; } });
    const texto = await (await respuesta).text();
    await Promise.all(esperas);
    return texto;
  };
  const todo = async (cache) => [await pedir('/', 'navigate', cache), await pedir('/data/a.json'), await pedir('/img/logo.webp')];
  return { red, reloj, oyentes, todo, gastadas: () => pedidas.splice(0) };
}

test('publicar algo que no cambia la web solo cuesta la consulta de la versión', async () => {
  const n = montar(); await n.todo(); n.gastadas();
  n.reloj.t += 11 * 60000;
  assert.deepEqual(await n.todo(), ['uno', 'dato', 'logo']);
  assert.deepEqual(n.gastadas(), ['/version.json no-store']);
});

test('un logo reemplazado con el mismo nombre llega sin esperar 7 días ni volver a pedir las páginas', async () => {
  const n = montar(); await n.todo(); n.gastadas();
  n.red.i = 'y'; n.red.archivos['/img/logo.webp'] = 'logo nuevo';
  assert.deepEqual(await n.todo('no-cache'), ['uno', 'dato', 'logo nuevo']);
  assert.deepEqual(n.gastadas(), ['/version.json no-store', '/img/logo.webp no-cache']);
});

test('una versión nueva trae páginas y datos, y deja quietas las imágenes', async () => {
  const n = montar(); await n.todo(); n.gastadas();
  n.red.v = 'b'; n.red.archivos['/'] = 'dos';
  assert.deepEqual(await n.todo('no-cache'), ['dos', 'dato', 'logo']);
  assert.deepEqual(n.gastadas(), ['/version.json no-store', '/ no-cache', '/data/a.json no-cache']);
});

test('Chrome no adelanta la página a la red, y donde no existe esa opción se instala igual', () => {
  const { oyentes } = montar(), reglas = [];
  oyentes.install({ addRoutes: async (r) => { reglas.push(r.source); } });
  assert.deepEqual(reglas, ['fetch-event']);
  assert.doesNotThrow(() => oyentes.install({}));
});
