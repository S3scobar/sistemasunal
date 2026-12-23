/* El contenido de cada página debe salir en el HTML al compilar (src/lib/prerender.js). Se corre con «npm test». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prerender } from '../src/lib/prerender.js';

test('Información sale completa y sin estados que dependan del día', async () => {
  const html = (await prerender('info', ['#info-contenido']))['#info-contenido'];
  for (const cat of ['calendario', 'solicitudes', 'citas', 'papa', 'creditos', 'corresponsabilidad', 'faq']) assert.match(html, new RegExp(`data-panel="${cat}"`));
  assert.doesNotMatch(html, /Vence (en|mañana)|Finalizó|Próximos vencimientos/);
});

test('Intercampus no congela una próxima salida', async () => {
  const html = (await prerender('intercampus', ['#intercampus-contenido']))['#intercampus-contenido'];
  assert.match(html, /Calculando la próxima salida/);
  assert.doesNotMatch(html, /Sale en|hora-chip--(proxima|pasada)/);
});

test('un contenedor vacío detiene la compilación', async () => {
  await assert.rejects(prerender('info', ['#no-existe']), /no pintó #no-existe/);
});
