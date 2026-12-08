// Keystatic: editor de contenidos en /keystatic. En producción guarda en GitHub (cada cambio es un commit
// y Vercel publica en 1–2 minutos); al trabajar en local (`npm run dev`) guarda directo en los archivos.
import { config, fields, collection } from '@keystatic/core';
import { singletons } from './src/keystatic/esquemas';

export default config({
  storage: import.meta.env.DEV
    ? { kind: 'local' }
    : { kind: 'github', repo: 'S3scobar/sistemasunal' },
  ui: {
    brand: { name: 'Sistemas UNAL' },
    navigation: {
      'Portadas': ['portadas'],
      'Inicio': ['programa', 'perfil', 'grupos'],
      'Información y rutas': ['info', 'intercampus'],
      'Convenios': Object.keys(singletons).filter((k) => k.startsWith('convenios_')),
    },
  },
  collections: {
    portadas: collection({
      label: 'Portadas de las páginas',
      path: 'src/content/portadas/*',
      slugField: 'titulo',
      format: { data: 'json' },
      schema: {
        lugar: fields.text({ label: 'Línea superior', description: 'Texto pequeño encima del título' }),
        antetitulo: fields.text({ label: 'Antetítulo', description: 'Palabra antes del título grande (p. ej. «Malla»)' }),
        titulo: fields.slug({ name: { label: 'Título grande' }, slug: { label: 'Identificador de la página', description: 'No lo cambies: une esta portada con su página' } }),
        subtitulo: fields.text({ label: 'Segunda línea del título (opcional)' }),
        texto: fields.text({ label: 'Descripción (opcional)', multiline: true }),
        ruta: fields.text({ label: 'Ruta de la terminal (opcional)', description: 'Ej.: ~/sistemas/malla' }),
        comando: fields.text({ label: 'Comando de la terminal', description: 'Ej.: ./abrir' }),
      },
    }),
  },
  singletons,
});
