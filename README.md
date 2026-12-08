# Ingeniería de Sistemas e Informática · UNAL Medellín

Sitio web del programa de Ingeniería de Sistemas e Informática de la Facultad de Minas, Universidad Nacional de Colombia, Sede Medellín. Usa la paleta y el estilo de la web de la Semana de Sistemas.

## Módulos (páginas separadas)

| Página | Contenido |
| --- | --- |
| `index.html` | Información del programa (160 créditos, acreditación y renovación, descripción), perfil del egresado, grupos estudiantiles y semilleros |
| `malla.html` | Malla curricular interactiva (clic en una asignatura: prerrequisitos, créditos y componente) y catálogo de asignaturas por componente, con paginación |
| `intercampus.html` | Rutas intercampus (Robledo ➔ El Volador, El Volador ➔ Robledo, Río ➔ El Volador), cálculo de próxima salida en tiempo real, guía explicativa y láminas oficiales |
| `info.html` | Información general y guía estudiantil (P.A.P.A., bolsa de créditos, horas de corresponsabilidad, citas SIA, simulador interactivo y preguntas frecuentes) |
| `avance.html` | Mi avance: se pega la historia académica del SIA (Ctrl+A, Ctrl+C), se procesa solo en el navegador y muestra nivel/XP, graduación estimada según tu ritmo, avance por componente y logros (se agregan en `public/data/logros.json`) |
| `convenios.html` | Convenios de la UNAL (Coursera, MATLAB, Microsoft 365) y beneficios para estudiantes (Autodesk, GitHub, JetBrains, Spotify): lista desplegable con quién puede usarlos, qué incluyen y cómo activarlos paso a paso |
| `verificar.html` | Verificador de tarjetas del código de promoción (Math con Jean): se escribe el código y muestra el nombre, el correo (parcial) y el sello reales guardados en la base de datos |

Cada página carga solo los datos que necesita, y las secciones largas del inicio se cargan cuando la persona se acerca a ellas.

## Arquitectura de datos

Los datos viven en `data/` como JSON, separados del código y de la base de datos de la Semana de Sistemas:

```
data/
  programa.json          ficha del programa (160 créditos) y acreditación
  perfil.json            perfil del egresado
  grupos.json            grupos estudiantiles y semilleros
  intercampus.json       rutas, franjas horarias 2026-2S y conexiones intercampus
  convenios/
    indice.json          tipos y ficha corta de cada convenio (se pide al abrir la página)
    <id>.json            detalle y pasos de cada uno (se pide solo cuando se abre)
  info.json              guía estudiantil, PAPA, bolsa, corresponsabilidad, FAQs y glosario
  malla/
    componentes.json     componentes y agrupaciones (créditos exigidos)
    plan.json            qué va en cada semestre (códigos o casillas de optativa / libre elección)
    asignaturas.json     catálogo: créditos, agrupación y prerrequisitos (por código)
```

Cada asignatura se guarda una sola vez y las demás partes la referencian por código. Lo que depende de otras tablas (por ejemplo, «es prerrequisito de») se calcula en el navegador, así no hay datos duplicados que se desactualicen.

Fuente de la malla: *Programa Curricular – Ingeniería de Sistemas e Informática*, Vicedecanatura Académica, Facultad de Minas (2026-2).

## Verificación de la historia y código de promoción (Supabase)

- `js/avance-lector.js` verifica que la historia pegada sea del plan 3534: todo lo que figure como Fundamentación, Disciplinar o Trabajo de grado debe estar en `data/malla/asignaturas.json` (mismo nombre y créditos), el «Resumen de créditos» debe ser el del plan y cuadrar con las asignaturas, y el usuario del SIA debe ser el de tu correo UNAL. Equivalencias legítimas que no estén en la malla se agregan en `data/malla/verificacion.json`.
- `supabase/promocion.sql` (ejecutar una vez en Supabase → SQL Editor) repite esa verificación en el servidor y crea los códigos `SIS-XXXX-XXXX-XXXX`. Después ejecuta `supabase/catalogo-malla.sql`, que se genera con `npm run build:sql` y hay que volver a ejecutar cada vez que cambie la malla.
- Para desactivar un código: `update public.codigos_promocion set revocado = true where codigo = 'SIS-…';`

## Ver el sitio en local

El sitio está hecho con [Astro](https://astro.build) (Node 22.23 o superior):

```bash
npm install
npm run dev        # abre http://localhost:4321
npm run build      # genera dist/ (lo que publica Vercel)
```

`npm run dev` y `npm run build` generan `public/js/config.js` desde `.env` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`).

## Editar contenido (Keystatic)

En `https://sistemasunal.vercel.app/keystatic` se editan las portadas, el programa, el perfil, los grupos, la información general (con el calendario), las rutas intercampus, los convenios y la malla (asignaturas, plan por semestres y componentes). Entra quien tenga acceso de escritura al repositorio en GitHub; cada «Save» es un commit y Vercel publica en 1–2 minutos. En local (`npm run dev`) guarda directo en los archivos.

Los formularios salen de `src/keystatic/esquemas.ts`, que se genera con `python3 tools/generar-esquemas-keystatic.py`; vuélvelo a generar si agregas campos nuevos a esos JSON. El panel (`admin.html`) queda solo para strikes y faltas del grupo de WhatsApp y sus administradores. Cuando cambia la malla, la acción de GitHub «Catálogo de la malla en Supabase» actualiza el catálogo con el que el servidor verifica las historias (necesita el secreto `SUPABASE_DB_URL`).

## Estructura

```
src/layouts/Base.astro     cabecera común (metadatos, fuentes, scripts) de todas las páginas
src/components/Barra.astro barra de navegación (se dibuja al compilar)
src/components/Portada.astro portada de cada página (textos en src/content/portadas/)
keystatic.config.ts        editor de contenidos /keystatic
src/pages/*.astro          una por página; salen como index.html, malla.html… (mismas URL de siempre)
src/scripts/movimiento.js  scroll suave y apariciones (solo en páginas de lectura)
src/styles/mejoras.css     cambio de página suave, respuesta al presionar, tipografía
public/css · public/js     estilos y lógica de cada módulo (sin cambios de comportamiento)
public/data · public/img   datos JSON e imágenes
```

---

Estilo basado en la web de la Semana de Sistemas, hecha por Santiago Escobar Arias y Jerónimo Hoyos Botero.

## Licencia y Propiedad Intelectual

© 2026 Santiago Escobar Arias. Todos los derechos reservados.

Este proyecto cuenta con una licencia de autoría estricta contenida en el archivo [`LICENSE`](LICENSE). Queda expresamente prohibida la copia no autorizada, el plagio o la supresión de créditos de autor en el código fuente.

**Huella de autoría:** `SEA-SIS-UNAL-2026-AUTH-F45123`
**SHA-256:** `f45123e9c6328f942d84c447bcbfbc58f68513a98ed11862fca064413f831c2c`, calculado sobre la cadena `Santiago Escobar Arias|saescobara@unal.edu.co|sistemasunal|UNAL-MEDELLIN|2026`.

El proyecto lleva marcas de autoría en cabeceras de HTML, CSS y JS, metadatos, atributos `data-author`, un sello en la consola del navegador y una marca invisible en textos visibles. Para revisar una copia sospechosa: `node tools/verificar-huella.js <carpeta>`.
