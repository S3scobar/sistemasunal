/* =============================================================
   UNIR PDF · todo ocurre en este navegador: no hay fetch, no hay servidor.
   Los archivos viven solo en memoria mientras la pestaña está abierta.

   Un archivo entra a la lista solo si pasa TODO esto (falla cerrado):
     1. Tamaño entre 1 byte y 30 MB, máximo 30 archivos y 100 MB en total.
     2. Firma real: "%PDF-1.x" o "%PDF-2.x" en los primeros 1024 bytes y "%%EOF" al final.
        No se confía en el nombre ni en el tipo que reporta el navegador (se pueden falsificar).
     3. pdf-lib lo puede leer como PDF, no está cifrado y tiene al menos una página.
   El PDF final se arma desde cero copiando solo las páginas: no hereda JavaScript de
   documento, adjuntos ni formularios, y a cada página se le quitan acciones automáticas,
   scripts, lanzadores y anotaciones con archivos o multimedia. Antes de ofrecerlo se vuelve
   a leer para confirmar que es un PDF válido con el número de páginas esperado.
   ============================================================= */
import { PDFDocument, PDFName, PDFDict, PDFArray } from 'pdf-lib';
import { crearEscena } from './pinguino-dev.js';

const MB = 1024 * 1024;
// Solo los mensajes de esta clase se muestran tal cual; cualquier otro error sale como uno genérico
class RechazoPdf extends Error {}
const LIMITE = Object.freeze({ porArchivo: 30 * MB, total: 100 * MB, archivos: 30 });
const ACCIONES_PELIGROSAS = new Set(['JavaScript', 'Launch', 'SubmitForm', 'ImportData', 'ResetForm', 'GoToE', 'GoToR', 'Rendition', 'Movie', 'Sound', 'RichMediaExecute']);
const ANOTACIONES_PELIGROSAS = new Set(['FileAttachment', 'Movie', 'Sound', 'Screen', 'RichMedia', '3D']);

const $ = (s) => document.querySelector(s);
const zona = $('#unir-zona');
const entrada = $('#unir-archivos');
const lista = $('#unir-lista');
const vacio = $('#unir-vacio');
const registro = $('#unir-registro');
const boton = $('#unir-boton');
const botonTexto = $('#unir-boton-texto');
const progreso = $('#unir-progreso');
const descargar = $('#unir-descargar');
const nombre = $('#unir-nombre');
const dialogo = $('#unir-dialogo');
const dialogoTexto = $('#unir-dialogo-texto');
const dialogoRelleno = $('#unir-dialogo-relleno');
const escena = crearEscena($('#unir-escena'));
const MINIMO_MS = 2200;   // aunque los archivos sean pequeños, el pingüino alcanza a trabajar un rato

/** @type {{id:number, nombre:string, bytes:Uint8Array, paginas:number, tamano:number}[]} */
let archivos = [];
let siguienteId = 1;
let ocupado = false;
let urlSalida = null;

/* ---------- Utilidades ---------- */
const peso = (b) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);
const totalBytes = () => archivos.reduce((s, a) => s + a.tamano, 0);
// Nombre seguro: solo letras, números, espacio, punto, guion y guion bajo
const limpiarNombre = (t) => (t.normalize('NFC').replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'unido');

function linea(texto, tipo = '') {
  const p = document.createElement('p');
  if (tipo) p.className = `unir__${tipo}`;
  p.textContent = texto;   // nunca innerHTML: el nombre del archivo lo escribe el usuario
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

/* ---------- Validación ---------- */
async function validar(archivo) {
  if (!(archivo instanceof File)) throw new RechazoPdf('no es un archivo');
  if (archivo.size === 0) throw new RechazoPdf('está vacío');
  if (archivo.size > LIMITE.porArchivo) throw new RechazoPdf(`pesa ${peso(archivo.size)} (máximo 30 MB)`);
  if (archivos.length >= LIMITE.archivos) throw new RechazoPdf('ya hay 30 archivos en la lista');
  if (totalBytes() + archivo.size > LIMITE.total) throw new RechazoPdf('se pasaría de 100 MB en total');

  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const inicio = buscar(bytes, '%PDF-', 0, 1024);
  const version = inicio >= 0 ? String.fromCharCode(bytes[inicio + 5], bytes[inicio + 6]) : '';
  if (inicio < 0 || !/^[12]\.$/.test(version)) throw new RechazoPdf('no es un PDF real (su contenido no empieza como PDF)');
  if (buscar(bytes, '%%EOF', bytes.length - 2048, bytes.length) < 0) throw new RechazoPdf('está incompleto o dañado (no tiene fin de PDF)');

  let doc;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    if (/encrypt/i.test(String(e?.message))) throw new RechazoPdf('tiene contraseña o está cifrado');
    throw new RechazoPdf('no se pudo leer como PDF');
  }
  if (doc.isEncrypted) throw new RechazoPdf('tiene contraseña o está cifrado');
  let paginas = 0;
  try { paginas = doc.getPageCount(); } catch { throw new RechazoPdf('no se pudo leer como PDF'); }   // sin estructura de páginas
  if (paginas < 1) throw new RechazoPdf('no tiene páginas');
  return { bytes, paginas };
}

async function agregar(lote) {
  if (ocupado) return;
  const pdfs = [...lote];
  if (!pdfs.length) return;
  ocupado = true;
  pintarBoton();
  limpiarSalida();
  for (const f of pdfs) {
    const visible = f.name.slice(0, 120);
    try {
      const { bytes, paginas } = await validar(f);
      archivos.push({ id: siguienteId++, nombre: visible, bytes, paginas, tamano: f.size });
      linea(`✓ ${visible} · ${paginas} pág. · ${peso(f.size)}`, 'ok');
    } catch (e) {
      linea(`✗ ${visible}: ${e instanceof RechazoPdf ? e.message : 'no se pudo leer como PDF'}`, 'mal');
    }
  }
  ocupado = false;
  pintarLista();
}

/* ---------- Lista ---------- */
function pintarLista() {
  lista.replaceChildren(...archivos.map((a, i) => {
    const li = document.createElement('li');
    li.className = 'unir__item';
    li.dataset.id = a.id;
    const num = document.createElement('span'); num.className = 'unir__num'; num.textContent = String(i + 1).padStart(2, '0');
    const info = document.createElement('span'); info.className = 'unir__info';
    const n = document.createElement('span'); n.className = 'unir__archivo'; n.textContent = a.nombre; n.title = a.nombre;
    const d = document.createElement('span'); d.className = 'unir__detalle'; d.textContent = `${a.paginas} pág. · ${peso(a.tamano)}`;
    info.append(n, d);
    const btns = document.createElement('span'); btns.className = 'unir__mover';
    const crear = (accion, simbolo, etiqueta, apagado) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.accion = accion; b.textContent = simbolo;
      b.setAttribute('aria-label', `${etiqueta}: ${a.nombre}`);
      b.disabled = apagado;
      return b;
    };
    btns.append(crear('subir', '↑', 'Subir', i === 0), crear('bajar', '↓', 'Bajar', i === archivos.length - 1), crear('quitar', '×', 'Quitar', false));
    li.append(num, info, btns);
    return li;
  }));
  vacio.hidden = archivos.length > 0;
  pintarBoton();
}

function pintarBoton() {
  const paginas = archivos.reduce((s, a) => s + a.paginas, 0);
  boton.disabled = ocupado || archivos.length < 2;
  botonTexto.textContent = archivos.length < 2
    ? (archivos.length ? 'Agrega otro PDF' : 'Unir PDF')
    : `Unir ${archivos.length} PDF · ${paginas} pág.`;
}

lista.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-accion]');
  if (!b || ocupado) return;
  const i = archivos.findIndex((a) => a.id === Number(b.closest('li').dataset.id));
  if (i < 0) return;
  const accion = b.dataset.accion;
  if (accion === 'quitar') archivos.splice(i, 1);
  else {
    const j = accion === 'subir' ? i - 1 : i + 1;
    if (j < 0 || j >= archivos.length) return;
    [archivos[i], archivos[j]] = [archivos[j], archivos[i]];
  }
  limpiarSalida();
  pintarLista();
  // El foco sigue al archivo movido (o pasa al vecino si se quitó)
  const destino = accion === 'quitar' ? lista.children[Math.min(i, archivos.length - 1)] : lista.querySelector(`[data-id="${b.closest('li').dataset.id}"]`);
  const foco = destino?.querySelector(`[data-accion="${accion}"]:not(:disabled)`) || destino?.querySelector('button:not(:disabled)') || entrada;
  foco.focus();
});

/* ---------- Entrada de archivos ---------- */
entrada.addEventListener('change', () => { agregar(entrada.files); entrada.value = ''; });
['dragenter', 'dragover'].forEach((t) => zona.addEventListener(t, (e) => { e.preventDefault(); zona.classList.add('unir__zona--encima'); }));
['dragleave', 'drop'].forEach((t) => zona.addEventListener(t, (e) => { e.preventDefault(); zona.classList.remove('unir__zona--encima'); }));
zona.addEventListener('drop', (e) => agregar(e.dataTransfer?.files || []));
// Soltar un archivo fuera de la zona no debe abrirlo en la pestaña
['dragover', 'drop'].forEach((t) => addEventListener(t, (e) => { if (!zona.contains(e.target)) e.preventDefault(); }));

/* ---------- Saneamiento de cada página copiada ---------- */
function nombreDe(valor) { return valor instanceof PDFName ? valor.decodeText() : ''; }

function sanear(pagina, salida) {
  const nodo = pagina.node;
  nodo.delete(PDFName.of('AA'));                       // acciones al abrir o cerrar la página
  const anots = nodo.lookupMaybe(PDFName.of('Annots'), PDFArray);
  if (!anots) return;
  const quedan = [];
  for (let i = 0; i < anots.size(); i++) {
    const ref = anots.get(i);
    const anot = salida.context.lookupMaybe(ref, PDFDict);
    if (!anot) continue;
    if (ANOTACIONES_PELIGROSAS.has(nombreDe(anot.get(PDFName.of('Subtype'))))) continue;
    anot.delete(PDFName.of('AA'));
    const accion = anot.lookupMaybe(PDFName.of('A'), PDFDict);
    if (accion && ACCIONES_PELIGROSAS.has(nombreDe(accion.get(PDFName.of('S'))))) anot.delete(PDFName.of('A'));
    if (accion?.has(PDFName.of('Next'))) accion.delete(PDFName.of('Next'));   // cadenas de acciones
    quedan.push(ref);
  }
  nodo.set(PDFName.of('Annots'), salida.context.obj(quedan));
}

/* ---------- Ventana del pingüino ---------- */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
function avance(texto, pct) {
  dialogoTexto.textContent = texto;
  dialogoRelleno.style.transform = `scaleX(${pct / 100})`;
  progreso.value = pct;
}
function abrirDialogo() {
  avance('preparando', 2);
  escena.iniciar();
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

/* ---------- Unir ---------- */
function limpiarSalida() {
  if (urlSalida) URL.revokeObjectURL(urlSalida);
  urlSalida = null;
  descargar.hidden = true;
  descargar.removeAttribute('href');
}

boton.addEventListener('click', async () => {
  if (ocupado || archivos.length < 2) return;
  ocupado = true;
  pintarBoton();
  limpiarSalida();
  progreso.hidden = false;
  progreso.value = 0;
  linea(`$ unir ${archivos.length} archivos`, 'dim');
  const inicio = performance.now();
  abrirDialogo();
  await esperar(350);
  let listo = false;
  try {
    const salida = await PDFDocument.create();
    let esperadas = 0;
    for (const [i, a] of archivos.entries()) {
      avance(`cat ${a.nombre.length > 28 ? a.nombre.slice(0, 27) + '…' : a.nombre}  (${i + 1}/${archivos.length})`, 5 + Math.round((i / archivos.length) * 70));
      const origen = await PDFDocument.load(a.bytes, { updateMetadata: false, throwOnInvalidObject: false });
      const paginas = await salida.copyPages(origen, origen.getPageIndices());
      paginas.forEach((p) => { sanear(p, salida); salida.addPage(p); });
      esperadas += paginas.length;
      await new Promise(requestAnimationFrame);        // deja respirar la interfaz entre archivos
      await esperar(Math.max(0, MINIMO_MS * 0.55 / archivos.length - 60));
    }
    const titulo = limpiarNombre(nombre.value);
    salida.setTitle(titulo);
    salida.setProducer('Sistemas UNAL · Unir PDF');
    salida.setCreator('sistemasunal.vercel.app/herramientas');
    avance('limpiando scripts y adjuntos', 80);
    await esperar(250);
    const bytes = await salida.save({ useObjectStreams: true });
    avance('verificando el resultado', 90);

    // Verificación final: lo que se descarga es un PDF que se puede leer y tiene las páginas esperadas
    const firma = String.fromCharCode(...bytes.subarray(0, 5));
    const control = await PDFDocument.load(bytes, { updateMetadata: false });
    if (firma !== '%PDF-' || control.getPageCount() !== esperadas) throw new Error('el resultado no pasó la verificación');

    const falta = MINIMO_MS - (performance.now() - inicio);
    if (falta > 0) await esperar(falta);
    avance(`listo ✓ ${esperadas} páginas`, 100);
    await esperar(550);
    listo = true;
    urlSalida = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    descargar.href = urlSalida;
    descargar.download = `${titulo}.pdf`;
    $('#unir-descargar-nombre').textContent = `${titulo}.pdf`;
    descargar.hidden = false;
    linea(`✓ listo: ${titulo}.pdf · ${esperadas} pág. · ${peso(bytes.length)}`, 'ok');
  } catch (e) {
    linea('✗ no se pudo unir los archivos. Revisa que sigan siendo PDF válidos e inténtalo de nuevo.', 'mal');
  } finally {
    ocupado = false;
    if (dialogo.open) await cerrarDialogo();
    if (listo) descargar.focus();
    setTimeout(() => { progreso.hidden = true; }, 600);
    pintarBoton();
  }
});

nombre.addEventListener('input', limpiarSalida);
nombre.addEventListener('blur', () => { nombre.value = limpiarNombre(nombre.value); });

pintarLista();
linea('# listo. Los archivos no salen de este dispositivo.', 'dim');
