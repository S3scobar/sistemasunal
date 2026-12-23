/* Próxima salida del intercampus (public/js/intercampus.js) con los horarios reales. Se corre con «npm test». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { calcularViaje, calcularMetro } = createRequire(import.meta.url)('../public/js/intercampus.js');
const datos = JSON.parse(readFileSync(new URL('../public/data/intercampus.json', import.meta.url), 'utf8'));
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const horas = (id) => datos.rutas.find((r) => r.id === id).franjas.flatMap((f) => f.horarios).map(min);
const salidas = { 'rob-vol': horas('robledo-volador'), 'vol-rob': horas('volador-robledo'), 'rio-vol': horas('rio-volador') };
const martes = (h) => ({ m: min(h), dia: 2, fecha: '2026-10-06' });
const viaje = (o) => calcularViaje({ de: 'rob', a: 'vol', hora: null, reloj: martes('10:00'), fin: datos.finPeriodo, salidas, ...o });

test('los horarios vienen en orden (de eso depende la próxima salida)', () => {
  for (const lista of Object.values(salidas)) assert.deepEqual(lista, [...lista].sort((a, b) => a - b));
});

test('en semestre usa el reloj', () => {
  const v = viaje();
  assert.equal(v.sale, min('10:05'));
  assert.equal(v.falta, 'sale en 5 min');
  assert.equal(v.detalle, 'Llegas a El Volador cerca de las 10:20. Después salen 10:35, 11:05 y 11:10.');
  assert.equal(viaje({ reloj: martes('10:05') }).falta, 'sale ya');
});

test('de Río a Robledo cambia en El Volador', () => {
  assert.match(viaje({ de: 'rio', a: 'rob', reloj: martes('09:15') }).detalle, /El Volador cerca de las 09:25\. Allí tomas la de las 09:30 y subes a Robledo cerca de las 09:45/);
  assert.match(viaje({ de: 'rio', a: 'rob', hora: min('19:45') }).detalle, /ya no hay ruta a Robledo/);
});

test('noche, viernes y fin de semana', () => {
  assert.equal(viaje({ reloj: martes('21:00') }).rotulo, 'Primera de mañana');
  assert.equal(viaje({ reloj: { m: min('21:00'), dia: 5, fecha: '2026-10-09' } }).rotulo, 'Primera del lunes');
  const domingo = viaje({ reloj: { m: min('10:00'), dia: 0, fecha: '2026-10-11' } });
  assert.deepEqual([domingo.rotulo, domingo.falta, domingo.desde], ['Primera del lunes', 'hoy no hay rutas', -1]);
});

test('terminado el semestre usa la hora real, sin prometer que «sale en»', () => {
  const v = viaje({ reloj: { m: min('13:52'), dia: 3, fecha: '2026-12-23' } });
  assert.deepEqual([v.terminado, v.sale, v.rotulo, v.falta], [true, min('13:55'), 'En día de clase sale a las', '3 min de espera']);
  assert.equal(viaje({ reloj: { m: min('23:00'), dia: 6, fecha: '2026-12-26' } }).rotulo, 'Primera del otro día');
});

test('metro: ordena las salidas y dice desde dónde sale', () => {
  const viajes = [{ m: min('19:30'), desde: 'vol', texto: 'Sale de El Volador.' }, { m: min('05:30'), desde: 'metro', texto: 'A.' }, { m: min('05:30'), desde: 'metro', texto: 'B.' }];
  const v = calcularMetro({ viajes, hora: null, reloj: martes('10:00'), fin: datos.finPeriodo });
  assert.deepEqual([v.sale, v.desdeDonde, v.detalle], [min('19:30'), 'vol', 'Sale de El Volador. Es la última del día.']);
  assert.equal(calcularMetro({ viajes, hora: min('05:00'), reloj: martes('10:00'), fin: datos.finPeriodo }).detalle, 'A. Después sale 19:30.');
});
