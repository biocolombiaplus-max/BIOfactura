/** Contenido de redes: plan automático, prompts para inteligencia artificial y lectura de sus respuestas. */
import type { Actividad, AppPropia, Escena, Red } from './types'
import { marcaDe } from './catalogoApps'
import { sumarDias, fechaLarga, pesos } from './formato'
import { armar, EN_TURNO, ESTILOS, LLAMADO, temasDe, type Pieza } from './guiones'

export const FORMATOS: [string, string][] = [['reel', 'Reel'], ['imagen', 'Imagen'], ['carrusel', 'Carrusel'], ['historia', 'Historia'], ['video', 'Video largo'], ['en_vivo', 'En vivo']]
export const nombreFormato = (f?: string) => FORMATOS.find(([k]) => k === f)?.[1] ?? 'Publicación'
export const esVideo = (f?: string) => !['imagen', 'carrusel'].includes(f ?? '')
export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
/** 1 es lunes y 7, domingo. */
export const diaSemana = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1 }
export const lunesDe = (iso: string) => sumarDias(iso, 1 - diaSemana(iso))
/** Mientras el dueño no lo cambie, las marcas se turnan los días para no recargar ninguno. */
export const ritmo = (a: AppPropia, i = 0) => ({ dias: a.redes?.dias?.length ? a.redes.dias : i % 2 ? [2, 4, 6] : [1, 3, 5], hora: a.redes?.hora || ['18:00', '12:30', '19:30'][i % 3], redes: a.redes?.redes?.length ? a.redes.redes : ['facebook', 'instagram', 'tiktok'] as Red[] })
const deApp = (l: Actividad[], id: string) => l.filter((x) => x.clase === 'publicacion' && x.appId === id)
/** Lo que tiene cada marca en una semana frente a lo que debería publicar. */
export const cobertura = (a: AppPropia, l: Actividad[], lunes: string, i = 0) => ({ hay: deApp(l, a.id).filter((x) => x.fecha >= lunes && x.fecha <= sumarDias(lunes, 6)).length, meta: ritmo(a, i).dias.length })

/** Llena los días libres de cada marca. No toca lo que ya existe: volver a usarlo solo agrega lo que falta. */
export function planear(o: { apps: AppPropia[]; todas: AppPropia[]; actividades: Actividad[]; desde: string; semanas: number; empresaId: string; encargado?: string; ahora: string }): Actividad[] {
  return o.apps.flatMap((a) => {
    const r = ritmo(a, Math.max(0, o.todas.findIndex((x) => x.id === a.id))), suyas = deApp(o.actividades, a.id), dias = new Set(suyas.map((x) => x.fecha)), temas = temasDe(a), N = EN_TURNO.length
    let k = Math.max(-1, ...suyas.map((x) => x.orden ?? -1))
    return Array.from({ length: o.semanas * 7 }, (_, i) => sumarDias(o.desde, i)).filter((f) => r.dias.includes(diaSemana(f)) && !dias.has(f)).map((fecha): Actividad => {
      k++
      const e = EN_TURNO[k % N], tema = temas[(k + Math.floor(k / N)) % temas.length]
      return { id: crypto.randomUUID(), empresaId: o.empresaId, creado: o.ahora, actualizado: '', clase: 'publicacion', estado: 'idea', fecha, hora: r.hora, appId: a.id, orden: k, estilo: e.id, tema: tema.t, ...armar(e.id, tema, a), redes: e.formato === 'imagen' || e.formato === 'carrusel' || e.formato === 'historia' ? r.redes.filter((x) => x !== 'tiktok' || r.redes.length === 1) : r.redes, ...(o.encargado ? { encargado: o.encargado } : {}) }
    })
  }).sort((x, y) => x.fecha.localeCompare(y.fecha))
}

/** Lo que la inteligencia artificial debe saber de la marca. */
export function fichaMarca(a?: AppPropia): string {
  if (!a) return ''
  const m = marcaDe(a), r = a.redes ?? {}
  return [`Marca: ${m.nombre}`, a.descripcion && `Qué es: ${a.descripcion}`, `Público: ${r.publico || a.publico || 'negocios en Colombia'}`, `Tono: ${r.tono || 'cercano, claro y profesional; trata de tú; español de Colombia'}`,
    a.planes.some((p) => p.mensual) && `Planes: ${a.planes.filter((p) => p.mensual).map((p) => `${p.nombre}, ${pesos(p.mensual)} al mes${p.porUnidad ? ` por cada unidad (${p.porUnidad})` : ''}`).join('; ')}`, `Colores: ${m.color} y ${m.color2}`, `Llamado a la acción: ${r.cta || LLAMADO}`, r.temas?.trim() && `Temas que interesan ahora: ${r.temas.trim().split('\n').filter(Boolean).join('; ')}`,
    `Evitar: ${r.evitar || 'promesas de resultados, cifras o testimonios inventados y comparaciones con otras marcas'}`].filter(Boolean).join('\n')
}
export const PROMPTS = {
  guion: `Actúa como director creativo y guionista principal de una agencia de publicidad de primer nivel, experto en videos cortos que venden.

{{marca}}

Trabajo: {{pedido}}

Quien graba y diseña no tiene experiencia: usa un celular, luz natural y ningún equipo. Dale instrucciones tan claras que no tenga que preguntar nada.

Reglas:
- El gancho atrapa en los primeros 2 segundos: una pregunta, una situación que duele o una frase inesperada. Nunca empieces con un saludo.
- En video, entre 5 y 7 escenas y de 25 a 40 segundos en total. En carrusel, de 6 a 8 imágenes. En imagen, un solo mensaje de máximo 8 palabras.
- Frases cortas, como se habla. Una idea por escena.
- En "toma" explica cómo poner el celular, qué tan cerca, qué hacer con las manos y la mirada.
- En "pantalla" escribe el texto que se ve encima, de máximo 6 palabras.
- Cierra con un solo llamado a la acción.
- No inventes cifras, clientes, premios ni testimonios. No muestres datos reales de pacientes, clientes ni menores de edad.
- El texto de la publicación abre con una frase que haga tocar "ver más" y termina con una pregunta o el llamado a la acción.`,
  imagen: `Crea una imagen publicitaria profesional para redes sociales.

{{marca}}

Tema: {{tema}}
Escena: {{escena}}
Texto dentro de la imagen, escrito exactamente así y sin errores: "{{texto}}"

Formato vertical 4:5 (1080 x 1350). Fotografía realista con personas latinoamericanas, luz natural suave y fondo limpio. Usa los colores de la marca en los detalles. Deja libre la esquina superior izquierda: ahí pondré el logo. No inventes logos, no agregues otros textos y evita manos o rostros deformes.`,
  video: `Genera un video vertical 9:16, realista, de 8 segundos.

{{marca}}

Tema: {{tema}}
Escena: {{escena}}

Cámara estable a la altura de los ojos, con un acercamiento lento. Luz natural y ambiente de trabajo real en Colombia. Una sola acción clara y continua. Sin textos, sin logos y sin marcas en pantalla. Voz en español de Colombia: "{{voz}}"`,
}
const RESPUESTA = `Responde solo con un bloque de código JSON válido, sin explicaciones. Es una lista con un objeto por publicación, en el mismo orden:
[{"n":1,"titulo":"","texto":"texto de la publicación","hashtags":"#a #b #c #d","escenas":[{"segundos":3,"visual":"qué se ve","toma":"cómo grabarlo o diseñarlo","voz":"qué se dice o se escribe","pantalla":"texto encima"}],"promptImagen":"instrucción en español para generar la imagen o portada con IA","promptVideo":"instrucción en español para generar una toma de apoyo de 8 segundos con IA"}]`
const poner = (t: string, v: Record<string, string>) => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => v[k] ?? '').replace(/\n{3,}/g, '\n\n').trim()
const pedido = (a: Actividad) => `${nombreFormato(a.formato)}${a.formato === 'reel' ? ' (video corto vertical)' : ''}. Tema: ${a.tema || a.titulo || 'el que mejor le sirva a la marca'}.${a.estilo ? ` Estilo: ${ESTILOS.find((e) => e.id === a.estilo)?.nombre}. Objetivo: ${ESTILOS.find((e) => e.id === a.estilo)?.objetivo}.` : ''}`
/** Pide el guion de una o de varias publicaciones de la misma marca. */
export function promptGuion(l: Actividad[], a?: AppPropia): string {
  const uno = l.length === 1 ? `crea el guion completo de esta publicación.\n${pedido(l[0])}` : `crea los guiones completos de estas ${l.length} publicaciones. Que ninguno repita el gancho ni la idea de otro.\n${l.map((x, i) => `${i + 1}. ${fechaLarga(x.fecha)}. ${pedido(x)}`).join('\n')}`
  return poner(a?.redes?.prompts?.guion || PROMPTS.guion, { marca: fichaMarca(a), pedido: uno }) + '\n\n' + RESPUESTA
}
export function promptVisual(tipo: 'imagen' | 'video', x: Actividad, a?: AppPropia): string {
  const e = x.escenas ?? [], s = tipo === 'video' ? e[1] ?? e[0] : e[0]
  return poner(a?.redes?.prompts?.[tipo] || PROMPTS[tipo], { marca: fichaMarca(a), tema: x.tema || x.titulo, escena: (tipo === 'imagen' ? x.promptImagen : x.promptVideo) || s?.visual || x.titulo, texto: s?.pantalla || x.tema || x.titulo, voz: s?.voz ?? '' })
}

export type Respuesta = Partial<Pieza> & { n?: number; promptImagen?: string; promptVideo?: string; escenas: Escena[] }
const txt = (v: unknown, max = 2200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(' ').slice(0, max) : '')
/** Lee lo que respondió la inteligencia artificial, aunque venga con texto alrededor o comillas curvas. */
export function leerRespuesta(t: string): Respuesta[] {
  const i = t.search(/[[{]/), j = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'))
  if (i < 0 || j < i) throw new Error('Esa respuesta no trae el guion. Copia el bloque completo que te dio la inteligencia artificial.')
  const c = t.slice(i, j + 1), sinComas = (s: string) => s.replace(/,(\s*[}\]])/g, '$1')
  let x: unknown
  for (const f of [(s: string) => s, sinComas, (s: string) => sinComas(s.replace(/[“”]/g, '"'))]) { try { x = JSON.parse(f(c)); break } catch { /* se prueba con la siguiente limpieza */ } }
  if (x === undefined) throw new Error('La respuesta llegó cortada o incompleta. Pídele: “repite el JSON completo”, y pégala de nuevo.')
  const o = x as Record<string, unknown>, l = Array.isArray(x) ? x : Array.isArray(o.publicaciones) ? o.publicaciones : [o]
  const r = (l as Record<string, unknown>[]).filter((p) => p && typeof p === 'object').map((p): Respuesta => ({ n: Number(p.n) || undefined, titulo: txt(p.titulo, 160), texto: txt(p.texto), hashtags: txt(p.hashtags, 300), promptImagen: txt(p.promptImagen), promptVideo: txt(p.promptVideo),
    escenas: (Array.isArray(p.escenas) ? p.escenas as Record<string, unknown>[] : []).filter((e) => e && typeof e === 'object').slice(0, 15).map((e) => ({ id: crypto.randomUUID(), visual: txt(e.visual, 600), voz: txt(e.voz, 900), toma: txt(e.toma, 600), pantalla: txt(e.pantalla, 160), ...(Number(e.segundos) > 0 ? { segundos: Math.min(120, Math.round(Number(e.segundos))) } : {}) })) })).filter((p) => p.escenas.length || p.texto)
  if (!r.length) throw new Error('Esa respuesta no trae guiones. Usa el prompt completo, con la parte final sobre JSON.')
  return r
}
/** Pone la respuesta en la publicación, sin borrar lo que la respuesta no trae. */
export const conRespuesta = (a: Actividad, r: Respuesta): Actividad => ({ ...a, ia: true, titulo: r.titulo || a.titulo, texto: r.texto || a.texto, hashtags: r.hashtags || a.hashtags, escenas: r.escenas.length ? r.escenas : a.escenas, promptImagen: r.promptImagen || a.promptImagen, promptVideo: r.promptVideo || a.promptVideo, hechos: [] })
/** Cada respuesta con su publicación: por número si vienen numeradas bien; si no, por orden. */
export function emparejar(l: Actividad[], r: Respuesta[]): Actividad[] {
  const ns = r.map((x) => x.n), bien = ns.every((n) => n && n <= l.length) && new Set(ns).size === r.length
  return r.slice(0, l.length).map((x, i) => conRespuesta(l[bien ? x.n! - 1 : i], x))
}

/** Lo que revisa un equipo profesional en cada etapa, en palabras sencillas. */
export const PASOS_VIDEO: [string, string[]][] = [
  ['Antes de grabar', ['Lee el guion dos veces en voz alta', 'Limpia el lente del celular con un paño', 'Pon el celular vertical y apoyado, sin sostenerlo en la mano', 'Ubícate frente a una ventana, con la luz en la cara', 'Busca un lugar sin ruido y con el fondo ordenado', 'Pon el celular en modo avión para que no suene']],
  ['Mientras grabas', ['Graba cada escena por separado y al menos dos veces', 'Espera un segundo en silencio antes y después de hablar', 'Habla con más energía de la normal: el video la baja', 'Usa datos de ejemplo, nunca de clientes o pacientes']],
  ['Al editar', ['Une las escenas en CapCut y corta los silencios', 'Agrega subtítulos automáticos y corrige la ortografía', 'Pon los textos en pantalla sin tapar la cara', 'Usa música de la biblioteca de cada red, a volumen bajo', 'Cierra con el logo y revisa que dure menos de 45 segundos', 'Mira el video completo sin sonido: se debe entender']],
]
export const PASOS_DISENO: [string, string[]][] = [
  ['Antes de diseñar', ['Lee el guion y ubica el mensaje principal', 'Descarga el logo y copia los colores de la marca', 'Crea la imagen con el prompt o busca una foto propia']],
  ['Al diseñar', ['Usa el tamaño 1080 por 1350', 'Pon una sola idea por imagen, con letra grande', 'Usa máximo dos tipos de letra y los colores de la marca', 'Deja aire en los bordes']],
  ['Antes de enviar', ['Revisa la ortografía dos veces', 'Míralo en el celular: se debe leer sin acercarlo', 'Confirma que no aparezcan datos de clientes o pacientes']],
]
