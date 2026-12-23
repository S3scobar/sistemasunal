// Mapa del sitio: toma solo las páginas que existen y deja por fuera las que llevan «noindex».
const paginas = import.meta.glob('./*.astro', { query: '?raw', import: 'default', eager: true });

export function GET({ site }) {
  const urls = Object.entries(paginas)
    .filter(([, codigo]) => !/robots=.*noindex/.test(codigo))
    .map(([ruta]) => new URL(ruta.slice(2).replace('.astro', '.html').replace(/^index\.html$/, ''), site).href);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
