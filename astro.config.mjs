// @ts-check
import { defineConfig } from 'astro/config';

// Sitio estático: cada página sale como «pagina.html» para conservar las mismas URL de siempre
// (enlaces compartidos, service worker y redirecciones siguen funcionando).
export default defineConfig({
  site: 'https://sistemasunal.vercel.app',
  output: 'static',
  build: { format: 'file' },
  trailingSlash: 'ignore',
  compressHTML: true,
});
