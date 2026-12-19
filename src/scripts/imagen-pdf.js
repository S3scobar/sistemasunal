/* =============================================================
   IMAGEN ⇄ PDF · todo ocurre en este navegador: no hay fetch a servidores, no hay subida.
   Los archivos viven solo en memoria mientras la pestaña está abierta.
   localStorage guarda únicamente las preferencias (modo, tamaño de página, formato…),
   nunca los archivos: no caben (≈5 MB) y quedarían guardados en el equipo.

   Imagen → PDF (pdf-lib):
     · Acepta JPG, PNG y WebP reales: se revisa la firma del archivo, no el nombre ni el tipo.
     · Hasta 30 imágenes, 30 MB cada una, 150 MB en total y 50 megapíxeles por imagen.
     · Cada imagen se vuelve a dibujar en un canvas antes de meterla al PDF: respeta la rotación
       de la cámara y quita los metadatos EXIF (ubicación GPS, modelo del teléfono…).
   PDF → Imagen (pdf.js, se descarga solo la primera vez que se usa este modo):
     · Un PDF real de hasta 30 MB y 50 páginas, sin contraseña.
     · Cada página sale como PNG o JPG; si son varias, se ofrecen sueltas y en un .zip.
   ============================================================= */
import { PDFDocument } from 'pdf-lib';
import { crearEscenaPintor } from './pinguino-pintor.js';
import { crearZip } from './zip.js';

const MB = 1024 * 1024;
class Rechazo extends Error {}   // solo estos mensajes se muestran tal cual
const LIMITE = Object.freeze({ imagen: 30 * MB, imagenes: 30, total: 150 * MB, megapixeles: 50e6, pdf: 30 * MB, paginas: 50, lado: 4096 });
const HOJAS = { a4: [595.28, 841.89], carta: [612, 792] };
const MARGENES = { ninguno: 0, pequeno: 18, normal: 36 };
const MINIMO_MS = 2600;          // el pingüino alcanza a pintar aunque el trabajo sea rápido
const CLAVE = 'sistemasunal:imagen-pdf';
const OPCIONES = {
  modo: ['a-pdf', 'a-img'],
  hoja: ['a4', 'carta', 'imagen'],
  margen: ['ninguno', 'pequeno', 'normal'],
  formato: ['png', 'jpg'],
  ppp: ['150', '300'],
};

const $ = (s) => document.querySelector(s);
const raiz = $('#imagen-pdf');
const zona = $('#conv-zona');
const entrada = $('#conv-archivos');
const zonaTitulo = $('#conv-zona-titulo');
const zonaSub = $('#conv-zona-sub');
const lista = $('#conv-lista');
const vacio = $('#conv-vacio');
const registro = $('#conv-registro');
const boton = $('#conv-boton');
const botonTexto = $('#conv-boton-texto');
const progreso = $('#conv-progreso');
const descargar = $('#conv-descargar');
const descargarNombre = $('#conv-descargar-nombre');
const galeria = $('#conv-galeria');
const nombre = $('#conv-nombre');
const sufijo = $('#conv-sufijo');
const ventanaNombre = $('#conv-ventana-nombre');
const dialogo = $('#conv-dialogo');
const dialogoTitulo = $('#conv-dialogo-titulo');
const dialogoTexto = $('#conv-dialogo-texto');
const dialogoRelleno = $('#conv-dialogo-relleno');
const campos = { hoja: $('#conv-hoja'), margen: $('#conv-margen'), formato: $('#conv-formato'), ppp: $('#conv-ppp') };
const escena = crearEscenaPintor($('#conv-escena'));

/** @type {{id:number, nombre:string, archivo:File, tipo:'jpg'|'png'|'webp', ancho:number, alto:number, miniatura:string}[]} */
let imagenes = [];
/** @type {null | {nombre:string, tamano:number, paginas:number, doc:any}} */
let pdf = null;
let siguienteId = 1;
let ocupado = false;
let urls = [];                   // enlaces de descarga vivos (se liberan al limpiar)
let pdfjs = null;
const nombres = { 'a-pdf': 'imagenes', 'a-img': 'paginas' };   // cada modo recuerda su nombre

/* ---------- Preferencias (localStorage) ---------- */
function leerPref() {
  const pref = { modo: 'a-pdf', hoja: 'a4', margen: 'pequeno', formato: 'png', ppp: '150' };
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    for (const k of Object.keys(pref)) if (OPCIONES[k].includes(guardado?.[k])) pref[k] = guardado[k];
  } catch { /* sin almacenamiento o dato dañado: valores por defecto */ }
  return pref;
}
const pref = leerPref();
function guardarPref() {
  try { localStorage.setItem(CLAVE, JSON.stringify(pref)); } catch { /* modo privado o lleno */ }
}

/* ---------- Utilidades ---------- */
const peso = (b) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const corto = (t, n = 28) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
const porDefecto = () => (pref.modo === 'a-pdf' ? 'imagenes' : 'paginas');
const limpiarNombre = (t) => (t.normalize('NFC').replace(/\.(pdf|png|jpe?g|webp|zip)$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || porDefecto());
const aBlob = (canvas, tipo, calidad) => new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('canvas'))), tipo, calidad));

function linea(texto, tipo = '') {
  const p = document.createElement('p');
  if (tipo) p.className = `unir__${tipo}`;
  p.textContent = texto;          // nunca innerHTML: el nombre del archivo lo escribe el usuario
  registro.append(p);
  while (registro.children.length > 40) registro.firstElementChild.remove();
  registro.scrollTop = registro.scrollHeight;
}

function buscar(bytes, texto, desde, hasta) {
  const t = [...texto].map((c) => c.charCodeAt(0));
  for (let i = Math.max(0, desde); i <= Math.min(bytes.length, hasta) - t.length; i++) {
    let j = 0;
    while (j < t.length && bytes[i + j] === t[j]) j++;
    if (j === t.length) return i;
  }
  return -1;
}

/* ---------- Validación de imágenes ---------- */
// Tipo real según los primeros bytes
function tipoImagen(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'png';
  if (String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'webp';
  return null;
}
// Tamaño leído de la cabecera, antes de decodificar: así una imagen gigante no tumba la pestaña
function dimensiones(b, tipo) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (tipo === 'png') return b.length > 24 ? [v.getUint32(16), v.getUint32(20)] : null;
  if (tipo === 'webp') {
    const bloque = String.fromCharCode(...b.subarray(12, 16));
    if (bloque === 'VP8X' && b.length > 30) return [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    if (bloque === 'VP8 ' && b.length > 30) return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    if (bloque === 'VP8L' && b.length > 25) { const n = v.getUint32(21, true); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
    return null;
  }
  // JPEG: recorre los segmentos hasta el que trae el tamaño (SOFn)
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [v.getUint16(i + 7), v.getUint16(i + 5)];
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    i += 2 + v.getUint16(i + 2);
  }
  return null;
}

async function validarImagen(archivo) {
  if (!(archivo instanceof File)) throw new Rechazo('no es un archivo');
  if (archivo.size === 0) throw new Rechazo('está vacío');
  if (archivo.size > LIMITE.imagen) throw new Rechazo(`pesa ${peso(archivo.size)} (máximo 30 MB)`);
  if (imagenes.length >= LIMITE.imagenes) throw new Rechazo('ya hay 30 imágenes en la lista');
  if (imagenes.reduce((s, a) => s + a.archivo.size, 0) + archivo.size > LIMITE.total) throw new Rechazo('se pasaría de 150 MB en total');

  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = tipoImagen(bytes);
  if (!tipo) throw new Rechazo('no es una imagen JPG, PNG o WebP real');
  const dim = dimensiones(bytes, tipo);
  if (!dim || dim[0] < 1 || dim[1] < 1) throw new Rechazo('la imagen está dañada');
  if (dim[0] * dim[1] > LIMITE.megapixeles) throw new Rechazo(`es demasiado grande (${Math.round((dim[0] * dim[1]) / 1e6)} MP, máximo 50)`);
  // Debe poder decodificarse de verdad; el tamaño final ya trae la rotación de la cámara
  let bmp;
  try { bmp = await createImageBitmap(archivo); } catch { throw new Rechazo('no se pudo abrir la imagen'); }
  const { width: ancho, height: alto } = bmp;
  bmp.close();
  return { tipo, ancho, alto };
}

/* ---------- Validación del PDF ---------- */
async function cargarPdfjs() {
  if (!pdfjs) {
    const [lib, trabajador] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    lib.GlobalWorkerOptions.workerSrc = trabajador.default;
    pdfjs = lib;
  }
  return pdfjs;
}

async function validarPdf(archivo) {
  if (!(archivo instanceof File)) throw new Rechazo('no es un archivo');
  if (archivo.size === 0) throw new Rechazo('está vacío');
  if (archivo.size > LIMITE.pdf) throw new Rechazo(`pesa ${peso(archivo.size)} (máximo 30 MB)`);
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const inicio = buscar(bytes, '%PDF-', 0, 1024);
  const version = inicio >= 0 ? String.fromCharCode(bytes[inicio + 5], bytes[inicio + 6]) : '';
  if (inicio < 0 || !/^[12]\.$/.test(version)) throw new Rechazo('no es un PDF real (su contenido no empieza como PDF)');
  if (buscar(bytes, '%%EOF', bytes.length - 2048, bytes.length) < 0) throw new Rechazo('está incompleto o dañado (no tiene fin de PDF)');

  const lib = await cargarPdfjs();
  let doc;
  try {
    // XFA desactivado; los datos se pasan directo (sin URL) para que no haya ninguna petición de red
    doc = await lib.getDocument({ data: bytes, enableXfa: false, disableAutoFetch: true, disableStream: true }).promise;
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Rechazo('tiene contraseña: quítasela primero');
    throw new Rechazo('no se pudo leer como PDF');
  }
  if (doc.numPages < 1) { doc.destroy(); throw new Rechazo('no tiene páginas'); }
  if (doc.numPages > LIMITE.paginas) { doc.destroy(); throw new Rechazo(`tiene ${doc.numPages} páginas (máximo ${LIMITE.paginas})`); }
  return doc;
}

/* ---------- Entrada de archivos ---------- */
async function agregar(lote) {
  if (ocupado) return;
  const archivos = [...lote];
  if (!archivos.length) return;
  ocupado = true;
  pintarBoton();
  limpiarSalida();
  if (pref.modo === 'a-pdf') {
    for (const f of archivos) {
      const visible = f.name.slice(0, 120);
      try {
        const { tipo, ancho, alto } = await validarImagen(f);
        imagenes.push({ id: siguienteId++, nombre: visible, archivo: f, tipo, ancho, alto, miniatura: URL.createObjectURL(f) });
        linea(`✓ ${visible} · ${ancho}×${alto} · ${peso(f.size)}`, 'ok');
      } catch (e) {
        linea(`✗ ${visible}: ${e instanceof Rechazo ? e.message : 'no se pudo abrir la imagen'}`, 'mal');
      }
    }
  } else {
    const f = archivos[0];
    const visible = f.name.slice(0, 120);
    if (archivos.length > 1) linea('# este modo convierte un PDF a la vez: se toma el primero', 'dim');
    if (!pdfjs) linea('# cargando el lector de PDF (solo la primera vez)…', 'dim');
    try {
      const doc = await validarPdf(f);
      quitarPdf();
      pdf = { nombre: visible, tamano: f.size, paginas: doc.numPages, doc };
      nombres['a-img'] = nombre.value = limpiarNombre(visible);
      linea(`✓ ${visible} · ${doc.numPages} pág. · ${peso(f.size)}`, 'ok');
    } catch (e) {
      linea(`✗ ${visible}: ${e instanceof Rechazo ? e.message : 'no se pudo leer como PDF'}`, 'mal');
    }
  }
  ocupado = false;
  pintarLista();
}

function quitarPdf() {
  pdf?.doc.destroy();
  pdf = null;
}

entrada.addEventListener('change', () => { agregar(entrada.files); entrada.value = ''; });
['dragenter', 'dragover'].forEach((t) => zona.addEventListener(t, (e) => { e.preventDefault(); zona.classList.add('unir__zona--encima'); }));
['dragleave', 'drop'].forEach((t) => zona.addEventListener(t, (e) => { e.preventDefault(); zona.classList.remove('unir__zona--encima'); }));
zona.addEventListener('drop', (e) => agregar(e.dataTransfer?.files || []));
// Soltar un archivo fuera de la zona no debe abrirlo en la pestaña
['dragover', 'drop'].forEach((t) => addEventListener(t, (e) => { if (!zona.contains(e.target)) e.preventDefault(); }));

/* ---------- Lista ---------- */
function boton1(accion, simbolo, etiqueta, apagado) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.accion = accion; b.textContent = simbolo;
  b.setAttribute('aria-label', etiqueta);
  b.disabled = apagado;
  return b;
}
function fila(id, numero, titulo, detalle, miniatura, botones) {
  const li = document.createElement('li');
  li.className = 'unir__item conv__item';
  li.dataset.id = id;
  const num = document.createElement('span'); num.className = 'unir__num'; num.textContent = numero;
  const vista = document.createElement('span'); vista.className = 'conv__mini';
  if (miniatura) {
    const img = document.createElement('img');
    img.src = miniatura; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    vista.append(img);
  } else vista.textContent = 'PDF';
  const info = document.createElement('span'); info.className = 'unir__info';
  const n = document.createElement('span'); n.className = 'unir__archivo'; n.textContent = titulo; n.title = titulo;
  const d = document.createElement('span'); d.className = 'unir__detalle'; d.textContent = detalle;
  info.append(n, d);
  const btns = document.createElement('span'); btns.className = 'unir__mover';
  btns.append(...botones);
  li.append(num, vista, info, btns);
  return li;
}

function pintarLista() {
  if (pref.modo === 'a-pdf') {
    lista.replaceChildren(...imagenes.map((a, i) => fila(a.id, String(i + 1).padStart(2, '0'), a.nombre, `${a.ancho}×${a.alto} · ${peso(a.archivo.size)}`, a.miniatura, [
      boton1('subir', '↑', `Subir: ${a.nombre}`, i === 0),
      boton1('bajar', '↓', `Bajar: ${a.nombre}`, i === imagenes.length - 1),
      boton1('quitar', '×', `Quitar: ${a.nombre}`, false),
    ])));
    vacio.textContent = 'Aún no hay imágenes. Cada imagen será una página, en el orden de la lista.';
    vacio.hidden = imagenes.length > 0;
  } else {
    lista.replaceChildren(...(pdf ? [fila('pdf', '01', pdf.nombre, `${pdf.paginas} pág. · ${peso(pdf.tamano)}`, null, [boton1('quitar', '×', `Quitar: ${pdf.nombre}`, false)])] : []));
    vacio.textContent = 'Aún no hay PDF. Cada página saldrá como una imagen.';
    vacio.hidden = Boolean(pdf);
  }
  pintarBoton();
}

function pintarBoton() {
  if (pref.modo === 'a-pdf') {
    boton.disabled = ocupado || imagenes.length < 1;
    botonTexto.textContent = imagenes.length ? `Crear PDF · ${imagenes.length} pág.` : 'Crear PDF';
  } else {
    boton.disabled = ocupado || !pdf;
    botonTexto.textContent = pdf ? `Sacar ${pdf.paginas} ${pdf.paginas === 1 ? 'imagen' : 'imágenes'} ${pref.formato.toUpperCase()}` : 'Convertir a imagen';
  }
}

lista.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-accion]');
  if (!b || ocupado) return;
  const accion = b.dataset.accion;
  limpiarSalida();
  if (pref.modo === 'a-img') {
    quitarPdf();
    pintarLista();
    entrada.focus();
    return;
  }
  const id = Number(b.closest('li').dataset.id);
  const i = imagenes.findIndex((a) => a.id === id);
  if (i < 0) return;
  if (accion === 'quitar') URL.revokeObjectURL(imagenes.splice(i, 1)[0].miniatura);
  else {
    const j = accion === 'subir' ? i - 1 : i + 1;
    if (j < 0 || j >= imagenes.length) return;
    [imagenes[i], imagenes[j]] = [imagenes[j], imagenes[i]];
  }
  pintarLista();
  // El foco sigue a la imagen movida (o pasa a la vecina si se quitó)
  const destino = accion === 'quitar' ? lista.children[Math.min(i, imagenes.length - 1)] : lista.querySelector(`[data-id="${id}"]`);
  const foco = destino?.querySelector(`[data-accion="${accion}"]:not(:disabled)`) || destino?.querySelector('button:not(:disabled)') || entrada;
  foco.focus();
});

/* ---------- Modo y opciones ---------- */
function aplicarModo() {
  const aPdf = pref.modo === 'a-pdf';
  raiz.querySelectorAll('input[name="conv-modo"]').forEach((r) => { r.checked = r.value === pref.modo; });
  raiz.querySelectorAll('[data-para]').forEach((el) => { el.hidden = el.dataset.para !== pref.modo; });
  entrada.accept = aPdf ? 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp' : 'application/pdf,.pdf';
  entrada.multiple = aPdf;
  zonaTitulo.textContent = aPdf ? 'Arrastra tus imágenes aquí' : 'Arrastra tu PDF aquí';
  zonaSub.replaceChildren('o ', Object.assign(document.createElement('u'), { textContent: aPdf ? 'elige imágenes' : 'elige un PDF' }),
    aPdf ? ' · JPG, PNG o WebP · hasta 30, máx. 30 MB cada una' : ' · máx. 30 MB y 50 páginas');
  ventanaNombre.textContent = aPdf ? 'imagen_a_pdf.sh' : 'pdf_a_imagen.sh';
  sufijo.textContent = aPdf ? '.pdf' : `-01.${pref.formato}`;
  nombre.parentElement.classList.toggle('conv__nombre-campo--largo', !aPdf);
  nombre.value = nombres[pref.modo];
  pintarLista();
}

raiz.querySelectorAll('input[name="conv-modo"]').forEach((r) => r.addEventListener('change', () => {
  if (!r.checked || ocupado) return;
  pref.modo = r.value;
  guardarPref();
  limpiarSalida();
  aplicarModo();
  linea(`$ modo ${pref.modo === 'a-pdf' ? 'imagen → pdf' : 'pdf → imagen'}`, 'dim');
}));
for (const [clave, campo] of Object.entries(campos)) {
  campo.value = pref[clave];
  campo.addEventListener('change', () => {
    if (!OPCIONES[clave].includes(campo.value)) return;
    pref[clave] = campo.value;
    guardarPref();
    limpiarSalida();
    if (clave === 'formato') sufijo.textContent = `-01.${pref.formato}`;
    pintarBoton();
  });
}

/* ---------- Ventana del pingüino ---------- */
function avance(texto, pct) {
  dialogoTexto.textContent = texto;
  dialogoRelleno.style.transform = `scaleX(${pct / 100})`;
  progreso.value = pct;
  escena.avance(pct);
}
function abrirDialogo() {
  dialogoTitulo.textContent = pref.modo === 'a-pdf' ? 'Pintando tu PDF…' : 'Pintando tus imágenes…';
  escena.iniciar(pref.modo);
  avance('preparando', 2);
  dialogo.showModal();
}
async function cerrarDialogo() {
  dialogo.classList.add('unir__dialogo--saliendo');
  await esperar(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
  dialogo.close();
  dialogo.classList.remove('unir__dialogo--saliendo');
  escena.detener();
}
// Mientras trabaja no se puede cerrar con Esc: el resultado quedaría a medias
dialogo.addEventListener('cancel', (e) => { if (ocupado) e.preventDefault(); });

/* ---------- Salida ---------- */
function limpiarSalida() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  descargar.hidden = true;
  descargar.removeAttribute('href');
  galeria.replaceChildren();
  galeria.hidden = true;
}
function ofrecer(blob, archivo) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  descargar.href = url;
  descargar.download = archivo;
  descargarNombre.textContent = archivo;
  descargar.hidden = false;
}

/* ---------- Imagen → PDF ---------- */
async function imagenesAPdf(titulo) {
  const salida = await PDFDocument.create();
  const margen = MARGENES[pref.margen];
  for (const [i, img] of imagenes.entries()) {
    avance(`pintando ${corto(img.nombre)}  (${i + 1}/${imagenes.length})`, 5 + Math.round((i / imagenes.length) * 75));
    // Se vuelve a dibujar: corrige la rotación de la cámara, quita EXIF y limita el tamaño
    const bmp = await createImageBitmap(img.archivo);
    const escala = Math.min(1, LIMITE.lado / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * escala)), h = Math.max(1, Math.round(bmp.height * escala));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const conAlfa = img.tipo === 'png';
    if (!conAlfa) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await aBlob(canvas, conAlfa ? 'image/png' : 'image/jpeg', 0.92);
    canvas.width = canvas.height = 0;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const incrustada = conAlfa ? await salida.embedPng(bytes) : await salida.embedJpg(bytes);

    let pw, ph, ancho, alto;
    if (pref.hoja === 'imagen') {
      ancho = w * 0.75; alto = h * 0.75;          // 96 px por pulgada → puntos de PDF
      pw = ancho + margen * 2; ph = alto + margen * 2;
    } else {
      [pw, ph] = HOJAS[pref.hoja];
      if (w > h) [pw, ph] = [ph, pw];              // foto horizontal → hoja horizontal
      const s = Math.min((pw - margen * 2) / w, (ph - margen * 2) / h);
      ancho = w * s; alto = h * s;
    }
    const pagina = salida.addPage([pw, ph]);
    pagina.drawImage(incrustada, { x: (pw - ancho) / 2, y: (ph - alto) / 2, width: ancho, height: alto });
    await new Promise(requestAnimationFrame);    // deja respirar la interfaz entre imágenes
    await esperar(Math.max(0, (MINIMO_MS * 0.5) / imagenes.length - 60));
  }
  salida.setTitle(titulo);
  salida.setProducer('Sistemas UNAL · Imagen a PDF');
  salida.setCreator('sistemasunal.vercel.app/herramientas');
  avance('barnizando el PDF', 84);
  const bytes = await salida.save({ useObjectStreams: true });
  avance('verificando el resultado', 92);
  const control = await PDFDocument.load(bytes, { updateMetadata: false });
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-' || control.getPageCount() !== imagenes.length) throw new Error('verificación');
  return { blob: new Blob([bytes], { type: 'application/pdf' }), resumen: `${imagenes.length} pág. · ${peso(bytes.length)}` };
}

/* ---------- PDF → Imagen ---------- */
async function pdfAImagenes(titulo) {
  const { AnnotationMode } = pdfjs;
  const jpg = pref.formato === 'jpg';
  const tipo = jpg ? 'image/jpeg' : 'image/png';
  const salidas = [];
  for (let n = 1; n <= pdf.paginas; n++) {
    avance(`pintando página ${n} de ${pdf.paginas}`, 5 + Math.round(((n - 1) / pdf.paginas) * 75));
    const pagina = await pdf.doc.getPage(n);
    let escala = Number(pref.ppp) / 72;
    const base = pagina.getViewport({ scale: 1 });
    const lado = Math.max(base.width, base.height) * escala;
    if (lado > LIMITE.lado) escala *= LIMITE.lado / lado;
    const vista = pagina.getViewport({ scale: escala });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vista.width));
    canvas.height = Math.max(1, Math.floor(vista.height));
    await pagina.render({ canvas, viewport: vista, annotationMode: AnnotationMode.ENABLE, background: '#ffffff' }).promise;
    const blob = await aBlob(canvas, tipo, 0.9);
    canvas.width = canvas.height = 0;
    pagina.cleanup();
    salidas.push({ nombre: `${titulo}-${String(n).padStart(2, '0')}.${pref.formato}`, blob });
    await esperar(Math.max(0, (MINIMO_MS * 0.5) / pdf.paginas - 60));
  }
  const total = salidas.reduce((s, a) => s + a.blob.size, 0);
  return { salidas, resumen: `${salidas.length} ${salidas.length === 1 ? 'imagen' : 'imágenes'} · ${peso(total)}` };
}

function pintarGaleria(salidas) {
  galeria.replaceChildren(...salidas.map((s, i) => {
    const url = URL.createObjectURL(s.blob);
    urls.push(url);
    const a = document.createElement('a');
    a.className = 'conv__pagina';
    a.href = url; a.download = s.nombre;
    a.setAttribute('aria-label', `Descargar página ${i + 1}: ${s.nombre}`);
    const img = document.createElement('img');
    img.src = url; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    const pie = document.createElement('span'); pie.textContent = `pág. ${i + 1}`;
    a.append(img, pie);
    return a;
  }));
  galeria.hidden = false;
}

/* ---------- Convertir ---------- */
boton.addEventListener('click', async () => {
  if (ocupado || (pref.modo === 'a-pdf' ? !imagenes.length : !pdf)) return;
  ocupado = true;
  pintarBoton();
  limpiarSalida();
  progreso.hidden = false;
  progreso.value = 0;
  const titulo = limpiarNombre(nombre.value);
  nombres[pref.modo] = nombre.value = titulo;
  const aPdf = pref.modo === 'a-pdf';
  linea(aPdf ? `$ pintar ${imagenes.length} ${imagenes.length === 1 ? 'imagen' : 'imágenes'} en un PDF` : `$ pintar ${pdf.paginas} pág. como ${pref.formato.toUpperCase()} a ${pref.ppp} ppp`, 'dim');
  const inicio = performance.now();
  abrirDialogo();
  await esperar(350);
  let listo = false;
  try {
    let resumen, archivo;
    if (aPdf) {
      const r = await imagenesAPdf(titulo);
      archivo = `${titulo}.pdf`;
      ofrecer(r.blob, archivo);
      resumen = r.resumen;
    } else {
      const r = await pdfAImagenes(titulo);
      if (r.salidas.length === 1) {
        archivo = r.salidas[0].nombre;
        ofrecer(r.salidas[0].blob, archivo);
      } else {
        avance('empacando el .zip', 88);
        archivo = `${titulo}.zip`;
        ofrecer(await crearZip(r.salidas), archivo);
      }
      pintarGaleria(r.salidas);
      resumen = r.resumen;
    }
    const falta = MINIMO_MS - (performance.now() - inicio);
    if (falta > 0) await esperar(falta);
    avance('listo ✓ obra terminada', 100);
    await esperar(650);
    listo = true;
    linea(`✓ listo: ${archivo} · ${resumen}`, 'ok');
  } catch {
    limpiarSalida();
    linea(aPdf
      ? '✗ no se pudo crear el PDF. Prueba con menos imágenes o más pequeñas.'
      : '✗ no se pudo convertir el PDF. Prueba con menos resolución o revisa que el archivo no esté dañado.', 'mal');
  } finally {
    ocupado = false;
    if (dialogo.open) await cerrarDialogo();
    if (listo) descargar.focus();
    setTimeout(() => { progreso.hidden = true; }, 600);
    pintarBoton();
  }
});

nombre.addEventListener('input', () => { nombres[pref.modo] = nombre.value; limpiarSalida(); });
nombre.addEventListener('blur', () => { nombres[pref.modo] = nombre.value = limpiarNombre(nombre.value); });

aplicarModo();
linea('# listo. Los archivos no salen de este dispositivo.', 'dim');
