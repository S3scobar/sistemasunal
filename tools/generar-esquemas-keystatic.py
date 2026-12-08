#!/usr/bin/env python3
"""Genera src/keystatic/esquemas.ts: los formularios de Keystatic a partir de la forma actual de cada JSON de public/data.
Vuelve a ejecutarlo si agregas campos nuevos a esos archivos:  python3 tools/generar-esquemas-keystatic.py"""
import json, glob, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(RAIZ, 'public', 'data')

# Archivos editables (los logros y la verificación quedan fuera: son técnicos)
ARCHIVOS = [('programa', 'Inicio · Programa'), ('perfil', 'Inicio · Perfil del egresado'),
            ('grupos', 'Inicio · Grupos y semilleros'), ('info', 'Información general'),
            ('intercampus', 'Rutas Intercampus'), ('convenios/indice', 'Convenios · Lista y aliado destacado'),
            ('malla/asignaturas', 'Malla · Asignaturas'), ('malla/plan', 'Malla · Plan por semestres (dónde va cada obligatoria)'),
            ('malla/componentes', 'Malla · Componentes y agrupaciones')]
_NOMBRES_CONV = {c['id']: c['nombre'] for c in json.load(open(os.path.join(DATA, 'convenios', 'indice.json'), encoding='utf-8'))['convenios']}
ARCHIVOS += [(f'convenios/{os.path.basename(f)[:-5]}', _NOMBRES_CONV.get(os.path.basename(f)[:-5], os.path.basename(f)[:-5]))
             for f in sorted(glob.glob(os.path.join(DATA, 'convenios', '*.json'))) if not f.endswith('indice.json')]

# Partes que no se muestran en el formulario y se conservan tal cual
IGNORAR = {'_firmaDigital'}
LARGOS = {'descripcion', 'texto', 'respuesta', 'resumen', 'intro', 'queEs', 'nota', 'consejo', 'detalle',
          'definicion', 'lema', 'subtitulo', 'alianzasIntro', 'ayuda'}
IMAGENES = {'logo', 'imagen'}
ENVOLTURA = {'grupos': 'grupos', 'malla/asignaturas': 'asignaturas', 'malla/plan': 'semestres'}   # igual que en comun.js
NOMBRES = {
    'queEs': 'Qué es', 'quienes': 'Quién puede usarlo', 'incluye': 'Qué incluye', 'requisitos': 'Qué necesitas',
    'pasos': 'Pasos', 'enlaces': 'Botones y enlaces', 'soporte': 'Soporte', 'consejos': 'Consejos',
    'porConfirmar': 'Por confirmar', 'fuentes': 'Fuentes', 'texto': 'Texto', 'url': 'Enlace (URL)',
    'principal': 'Botón principal (resaltado)', 'titulo': 'Título', 'nombre': 'Nombre', 'descripcion': 'Descripción',
    'resumen': 'Resumen', 'icono': 'Icono', 'color': 'Color (hex)', 'tipo': 'Tipo', 'categoria': 'Categoría',
    'subtitulo': 'Subtítulo', 'etiqueta': 'Etiqueta', 'valor': 'Valor', 'cifras': 'Cifras', 'ficha': 'Ficha técnica',
    'lema': 'Lema', 'nota': 'Nota', 'correo': 'Correo', 'telefono': 'Teléfono', 'direccion': 'Dirección',
    'pregunta': 'Pregunta', 'respuesta': 'Respuesta', 'faq': 'Preguntas frecuentes', 'glosario': 'Glosario',
    'sigla': 'Sigla', 'definicion': 'Definición', 'guias': 'Guías', 'categorias': 'Categorías', 'asesoria': 'Asesoría',
    'rasgos': 'Rasgos', 'intro': 'Introducción', 'fuente': 'Fuente', 'logo': 'Logo', 'imagen': 'Imagen',
    'enlace': 'Enlace (URL)', 'rutas': 'Rutas', 'horarios': 'Horarios', 'franjas': 'Franjas', 'consejo': 'Consejo',
    'destacado': 'Aliado destacado', 'convenios': 'Convenios', 'tipos': 'Tipos', 'cursos': 'Cursos', 'materias': 'Materias',
    'boton': 'Botón', 'whatsapp': 'WhatsApp', 'datos': 'Datos', 'cinta': 'Cinta', 'descuento': 'Descuento',
    'acreditacion': 'Acreditación', 'hitos': 'Hitos', 'anio': 'Año', 'estado': 'Estado', 'grupos': 'Grupos',
    'universidad': 'Universidad', 'sede': 'Sede', 'facultad': 'Facultad', 'semestre': 'Semestre', 'vigencia': 'Vigencia',
    'origen': 'Origen', 'destino': 'Destino', 'estaciones': 'Estaciones', 'paradas': 'Paradas', 'linea': 'Línea',
    'numero': 'Número', 'metro': 'Metro', 'codigo': 'Código', 'creditos': 'Créditos', 'obligatoria': 'Obligatoria',
    'agrupacion': 'Agrupación', 'componente': 'Componente', 'porcentaje': 'Porcentaje', 'requisitosAvance': 'Requisitos de avance',
    'prerrequisitos': 'Prerrequisitos (códigos)', 'asignaturas': 'Asignaturas', 'semestres': 'Semestres', 'items': 'Casillas',
    'agrupaciones': 'Agrupaciones', 'componentes': 'Componentes', 'inicio': 'Inicio', 'fin': 'Fin', 'actividad': 'Actividad',
    'aplica': 'Aplica a', 'filas': 'Fechas', 'periodo': 'Periodo',
}
ETIQUETA_ITEM = ['titulo', 'nombre', 'pregunta', 'texto', 'etiqueta', 'sigla', 'area', 'valor', 'id', 'origen', 'ruta', 'franja']

def nombre(k):
    return NOMBRES.get(k, re.sub(r'([a-z])([A-Z])', r'\1 \2', str(k)).capitalize())

ARCHIVO = ''
_COMP = json.load(open(os.path.join(DATA, 'malla', 'componentes.json'), encoding='utf-8'))
OPCIONES = {   # listas cerradas (se muestran como selector)
    ('malla/asignaturas', 'agrupacion'): [(g['id'], g['nombre']) for g in _COMP['agrupaciones']],
    ('malla/asignaturas', 'componente'): [(c['id'], c['nombre']) for c in _COMP['componentes']],
    ('malla/plan', 'tipo'): [('asignatura', 'Asignatura'), ('bolsa', 'Casilla de optativa o libre elección')],
}
AYUDA = {'prerrequisitos': 'Código de cada materia que hay que aprobar antes (p. ej. 1000004-M)',
         'whatsapp': 'Enlace de invitación del grupo: https://chat.whatsapp.com/…',
         'semestre': 'Solo para obligatorias; vacío si es optativa'}

def campo(clave, muestras, sangria):
    s = '  ' * sangria
    m = [x for x in muestras if x is not None]
    lab = json.dumps(nombre(clave), ensure_ascii=False)
    if clave == 'id' and sangria == 3:   # id del documento (une el convenio con su archivo)
        return 'fields.ignored()'
    if clave == 'id':
        return f'fields.text({{ label: "Identificador", description: "Interno: no lo cambies si ya existe" }})'
    if clave in ('inicio', 'fin') and all(isinstance(x, str) for x in m):
        return f'fields.date({{ label: {lab} }})'
    if clave in IGNORAR or not m:
        return 'fields.ignored()'
    tipos = {type(x) for x in m}
    if (ARCHIVO, clave) in OPCIONES:
        ops = OPCIONES[(ARCHIVO, clave)]
        lista = ', '.join(f'{{ label: {json.dumps(n, ensure_ascii=False)}, value: {json.dumps(v)} }}' for v, n in ops)
        return f'fields.select({{ label: {lab}, options: [{lista}], defaultValue: {json.dumps(ops[0][0])} }})'
    if clave in AYUDA and tipos <= {str, int}:
        tipo = 'integer' if tipos == {int} else 'text'
        return f'fields.{tipo}({{ label: {lab}, description: {json.dumps(AYUDA[clave], ensure_ascii=False)} }})'
    if tipos == {bool}:
        return f'fields.checkbox({{ label: {lab} }})'
    if tipos <= {int}:
        return f'fields.integer({{ label: {lab} }})'
    if tipos <= {int, float}:
        return f'fields.number({{ label: {lab} }})'
    if tipos == {str}:
        if clave in IMAGENES:   # ruta del archivo en public/ (el campo de imagen de Keystatic borra archivos al guardar)
            return f'fields.text({{ label: {lab}, description: "Ruta dentro de public/, p. ej. img/archivo.jpg" }})'
        largo = clave not in ('url', 'enlace') and (clave in LARGOS or any(len(x) > 80 or '\n' in x for x in m))
        return f'fields.text({{ label: {lab}{", multiline: true" if largo else ""} }})'
    if tipos == {list}:
        items = [y for x in m for y in x]
        if not items:
            return 'fields.ignored()'
        tipos_i = {type(y) for y in items}
        if len(tipos_i) > 1 or list in tipos_i:
            return 'fields.ignored()'
        interno = campo(clave if dict not in tipos_i else '_item', items, sangria + 1)
        if interno == 'fields.ignored()':
            return interno
        extra = ''
        if dict in tipos_i:
            claves = [k for y in items for k in y]
            k = next((c for c in ETIQUETA_ITEM if c in claves), None)
            if 'semestre' in claves and 'items' in claves:
                extra = ', itemLabel: (p) => `Semestre ${p.fields["semestre"].value ?? ""}`'
            elif 'tipo' in claves and 'codigo' in claves:
                extra = ', itemLabel: (p) => String(p.fields["codigo"].value || `${p.fields["nombre"].value} (${p.fields["creditos"].value} cr.)`)'
            elif 'codigo' in claves and 'nombre' in claves:
                extra = ', itemLabel: (p) => `${p.fields["nombre"].value || "(sin nombre)"} · ${p.fields["codigo"].value}`'
            elif k:
                extra = f', itemLabel: (p) => String(p.fields[{json.dumps(k)}].value ?? "") || "(sin {nombre(k).lower()})"'
        else:
            extra = ', itemLabel: (p) => String(p.value ?? "")'
        return f'fields.array({interno}, {{ label: {lab}{extra} }})'
    if tipos == {dict}:
        orden = []
        for x in m:
            for k in x:
                if k not in orden:
                    orden.append(k)
        cuerpo = ''.join(f'{s}  {json.dumps(k, ensure_ascii=False)}: {campo(k, [x.get(k) for x in m], sangria + 1)},\n' for k in orden)
        lbl = '' if clave in ('_item', '_raiz') else f', {{ label: {lab} }}'
        return f'fields.object({{\n{cuerpo}{s}}}{lbl})'
    return 'fields.ignored()'

salida = ['// Generado por tools/generar-esquemas-keystatic.py · no editar a mano',
          "import { fields, singleton } from '@keystatic/core';", '', 'export const singletons = {']
for ruta, titulo in ARCHIVOS:
    datos = json.load(open(os.path.join(DATA, ruta + '.json'), encoding='utf-8'))
    if isinstance(datos, list):            # Keystatic necesita un objeto en la raíz
        datos = {ENVOLTURA[ruta]: datos}
        json.dump(datos, open(os.path.join(DATA, ruta + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    ARCHIVO = ruta
    esquema = campo('_raiz', [datos], 2)
    clave = ruta.replace('/', '_').replace('-', '_')
    salida.append(f'  {clave}: singleton({{\n    label: {json.dumps(titulo, ensure_ascii=False)},\n'
                  f'    path: "public/data/{ruta}",\n    format: {{ data: "json" }},\n    schema: {esquema[len("fields.object("):-1]},\n  }}),')
salida.append('};\n')
open(os.path.join(RAIZ, 'src', 'keystatic', 'esquemas.ts'), 'w', encoding='utf-8').write('\n'.join(salida))
print('✔', len(ARCHIVOS), 'archivos')
