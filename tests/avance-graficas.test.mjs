/* Pruebas de los gráficos SVG de Mi avance (public/js/avance-graficas.js). */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const G = require('../public/js/avance-graficas.js');

const punto = (tipo, acumulado, etiqueta = 'P', clave = 1) => ({ tipo, acumulado, etiqueta, clave, creditos: 0 });
const CURVA = {
  exigidos: 160,
  base: 0,
  puntos: [punto('inicio', 0, 'Inicio', null), punto('hecho', 40, '2023-1S', 20231), punto('hecho', 80, '2023-2S', 20232), punto('curso', 100, '2024-1S', 20241), punto('proyectado', 160, '2024-2S', 20242)],
};

describe('coordenadas de la curva', () => {
  const c = G.coordenadas(CURVA.puntos, 160);
  test('x crece de izquierda a derecha dentro del margen', () => {
    assert.ok(c[0].x > 0 && c.at(-1).x < 100);
    c.slice(1).forEach((p, i) => assert.ok(p.x > c[i].x));
  });
  test('y es 100 en cero créditos y 0 en la meta', () => {
    assert.equal(c[0].y, 100);
    assert.equal(c.at(-1).y, 0);
  });
  test('un solo punto queda centrado', () => {
    assert.equal(G.coordenadas([punto('inicio', 0)], 160)[0].x, 50);
  });
  test('trazo en unidades del viewBox', () => {
    assert.equal(G.trazo([{ x: 10, y: 50 }, { x: 20, y: 0 }]), 'M100.0 150.0 L200.0 0.0');
  });
});

describe('curva de crecimiento', () => {
  const html = G.curva(CURVA, { seleccion: 20232 });
  test('un botón por semestre (sin el inicio)', () => {
    assert.equal((html.match(/<button/g) || []).length, 4);
  });
  test('marca el semestre elegido', () => {
    assert.match(html, /data-semestre="20232"[^>]*aria-pressed="true"/);
    assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
  });
  test('dibuja la proyección punteada solo si hay futuro', () => {
    assert.match(html, /curva__proyeccion/);
    const soloHecho = G.curva({ ...CURVA, puntos: CURVA.puntos.slice(0, 3) }, {});
    assert.doesNotMatch(soloHecho, /curva__proyeccion/);
  });
  test('incluye una tabla equivalente para lectores de pantalla', () => {
    assert.match(html, /<table class="visualmente-oculto"/);
    assert.equal((html.match(/<tr>/g) || []).length, 6);
  });
  test('escapa las etiquetas', () => {
    const r = G.curva({ ...CURVA, puntos: [punto('inicio', 0), punto('hecho', 10, '<b>x</b>', 1)] }, {});
    assert.doesNotMatch(r, /<b>x<\/b>/);
  });
});

describe('línea de promedios', () => {
  test('la escala empieza por debajo del peor promedio y lo avisa', () => {
    assert.deepEqual(G.escalaNotas([3.4, 4.2]), { desde: 3, hasta: 5 });
    assert.deepEqual(G.escalaNotas([2.1]), { desde: 0, hasta: 5 });
    assert.deepEqual(G.escalaNotas([]), { desde: 0, hasta: 5 });
  });
  test('dibuja un punto por semestre con promedio', () => {
    const html = G.lineaPromedios([{ etiqueta: 'A', promedio: 4 }, { etiqueta: 'B', promedio: null }, { etiqueta: 'C', promedio: 4.5 }], { papa: 4.2 });
    assert.equal((html.match(/class="promedios__punto"/g) || []).length, 2);
    assert.match(html, /promedios__papa/);
    assert.match(html, /El eje empieza en 3,0/);
  });
  test('sin promedios no dibuja nada', () => {
    assert.equal(G.lineaPromedios([{ etiqueta: 'A', promedio: null }], {}), '');
  });
});

describe('barras', () => {
  test('ancho proporcional al mayor valor', () => {
    const html = G.barras([{ etiqueta: 'a', valor: 2 }, { etiqueta: 'b', valor: 4 }]);
    assert.match(html, /--ancho: 50%/);
    assert.match(html, /--ancho: 100%/);
  });
  test('todo en cero no divide por cero', () => {
    assert.match(G.barras([{ etiqueta: 'a', valor: 0 }]), /--ancho: 0%/);
  });
});

describe('composición apilada', () => {
  test('una fila por tipología con aprobado e inscrito', () => {
    const html = G.apilada([{ nombre: 'Libre', grupo: 'libre', exigidos: 32, aprobados: 16, inscritos: 3, pendientes: 16, pctAprobado: 50, pctInscrito: 9.375 }]);
    assert.match(html, /--aprobado: 50%/);
    assert.match(html, /--inscrito: 9\.4%/);
    assert.match(html, /16 de 32/);
  });
});
