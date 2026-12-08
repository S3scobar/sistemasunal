// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import vercel from '@astrojs/vercel';

// Todas las páginas se generan estáticas: cada una sale como «pagina.html» para conservar las mismas URL de siempre.
// Solo el editor /keystatic (y su API) corre en el servidor de Vercel.
export default defineConfig({
  site: 'https://sistemasunal.vercel.app',
  output: 'static',
  adapter: vercel(),
  integrations: [
    react(),
    keystatic(),
    // El adaptador de Vercel cambia a carpetas («/malla/index.html»); se vuelve a «malla.html»
    // para no romper enlaces compartidos, la app instalada ni las rutas relativas de css/ y js/.
    { name: 'urls-html', hooks: { 'astro:config:setup': ({ updateConfig }) => updateConfig({ build: { format: 'file' } }) } },
  ],
  build: { format: 'file' },
  trailingSlash: 'ignore',
  compressHTML: true,
});
