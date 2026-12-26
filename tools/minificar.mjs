/* ==============================================================================
   PORTAL WEB · INGENIERÍA DE SISTEMAS E INFORMÁTICA · UNAL SEDE MEDELLÍN
   Comprime el JS y el CSS de dist/ al publicar, para gastar menos del CDN.
   Autoría: Santiago Escobar Arias · saescobara@unal.edu.co
   Firma de autoría: SEA-SIS-UNAL-2026-AUTH-F45123
   ============================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { minifySync } from 'rolldown/utils';
import { transform } from 'lightningcss';

const listar = (dir) => fs.readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && /\.(js|css)$/.test(e.name)).map((e) => path.join(e.parentPath, e.name));

for (const archivo of [...listar('dist/js'), ...listar('dist/css')]) {
  const codigo = fs.readFileSync(archivo, 'utf8');
  // La firma de autoría viaja en los comentarios de cabecera: esos se conservan
  const firmas = (codigo.match(/\/\*[\s\S]*?\*\//g) || []).filter((c) => /Firma|Huella|Autor/.test(c));
  let corto;
  if (archivo.endsWith('.css')) {
    corto = String(transform({ filename: archivo, code: Buffer.from(codigo), minify: true }).code);
  } else {
    // Como script clásico: los nombres globales que comparten las páginas no cambian
    const r = minifySync(archivo, codigo, { module: false, codegen: { legalComments: 'none' } });
    if (r.errors.length) throw new Error(`${archivo}: ${r.errors[0].message}`);
    corto = r.code;
  }
  const faltan = firmas.filter((c) => !corto.includes(c));
  fs.writeFileSync(archivo, [...faltan, corto].join('\n'));
}
