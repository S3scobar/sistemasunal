/* ==============================================================================
   PORTAL WEB · INGENIERÍA DE SISTEMAS E INFORMÁTICA · UNAL SEDE MEDELLÍN
   Último paso del build: pone la versión en las páginas y en /version.json.
   Sale del contenido y no del commit: publicar algo que no cambia la web (el README, una prueba)
   no obliga a los celulares a volver a pedir todo. Las imágenes llevan su propia versión.
   Autoría: Santiago Escobar Arias · saescobara@unal.edu.co
   Firma de autoría: SEA-SIS-UNAL-2026-AUTH-F45123
   ============================================================================== */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { VERSION as MARCA } from '../src/lib/version.js';

export function sellar(carpeta) {
  const web = createHash('sha256'), imagenes = createHash('sha256');
  const archivos = fs.readdirSync(carpeta, { withFileTypes: true, recursive: true }).filter((e) => e.isFile())
    .map((e) => path.relative(carpeta, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .filter((r) => r !== 'version.json' && r !== 'sw.js').sort();
  for (const ruta of archivos) {
    (ruta.startsWith('img/') ? imagenes : web).update(ruta).update('\0').update(fs.readFileSync(path.join(carpeta, ruta))).update('\0');
  }
  const v = web.digest('hex').slice(0, 12), i = imagenes.digest('hex').slice(0, 12);
  for (const ruta of archivos.filter((r) => r.endsWith('.html'))) {
    const archivo = path.join(carpeta, ruta), html = fs.readFileSync(archivo, 'utf8');
    if (html.includes(MARCA)) fs.writeFileSync(archivo, html.replaceAll(MARCA, v));
  }
  fs.writeFileSync(path.join(carpeta, 'version.json'), JSON.stringify({ v, i }));
  return { v, i };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) sellar('dist');
