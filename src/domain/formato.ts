import type { Identidad } from './types'
import divipola from '../data/divipola.json'

const nf = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const numero = (n: number) => nf.format(n)
export const pesos = (n: number) => {
  const dec = Math.abs(n % 1) > 0.001
  return (n < 0 ? '-' : '') + '$ ' + new Intl.NumberFormat('es-CO', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: 2 }).format(Math.abs(n))
}

/** Dígito de verificación del NIT (módulo 11, DIAN). */
export function dv(nit: string): string {
  const n = nit.replace(/\D/g, '')
  if (!n || n.length > 15) return ''
  const p = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71]
  const r = [...n].reverse().reduce((s, c, i) => s + +c * p[i], 0) % 11
  return String(r > 1 ? 11 - r : r)
}
export const TIPOS_ID: Record<string, string> = { '31': 'NIT', '13': 'Cédula de ciudadanía', '22': 'Cédula de extranjería', '42': 'Documento extranjero', '41': 'Pasaporte', '50': 'NIT de otro país', '47': 'PEP', '48': 'PPT', '12': 'Tarjeta de identidad', '11': 'Registro civil' }
const ABREV: Record<string, string> = { '31': 'NIT', '13': 'C.C.', '22': 'C.E.', '41': 'Pasaporte', '50': 'NIT ext.', '47': 'PEP', '48': 'PPT', '12': 'T.I.', '11': 'R.C.', '42': 'Doc. ext.' }
const puntos = (s: string) => (/^\d+$/.test(s) ? s.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : s)
export const idTexto = (t: Pick<Identidad, 'tipoId' | 'numeroId'>, etiqueta = true) =>
  !t.numeroId ? '' : `${etiqueta ? ABREV[t.tipoId] + ' ' : ''}${puntos(t.numeroId)}${t.tipoId === '31' ? '-' + dv(t.numeroId) : ''}`
export const cedula = puntos
/** Una persona natural se presenta con su nombre comercial; una sociedad, con su razón social. */
export const nombreVisible = (i: Pick<Identidad, 'nombre' | 'nombreComercial' | 'tipoPersona'>) => (i.tipoPersona === 'natural' && i.nombreComercial) || i.nombre

type Divipola = Record<string, [string, [string, string][]]>
const D = divipola as unknown as Divipola
export const MUNICIPIOS = Object.entries(D).flatMap(([dep, [nd, ms]]) => ms.map(([m, nombre]) => {
  const corto = dep + m === '54001' ? 'Cúcuta' : nombre
  return { codigo: dep + m, nombre: corto, depto: nd, codDepto: dep, texto: nd === corto ? corto : `${corto}, ${nd}` }
}))
const porCodigo = new Map(MUNICIPIOS.map((m) => [m.codigo, m]))
export const municipio = (c?: string) => (c ? porCodigo.get(c) : undefined)

export const hoy = () => aISO(new Date())
export const aISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const sumarDias = (iso: string, dias: number) => { const [a, m, d] = iso.split('-').map(Number); return aISO(new Date(a, m - 1, d + dias)) }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const fechaLarga = (iso?: string) => { if (!iso) return ''; const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}` }
export const fechaCorta = (iso?: string) => { if (!iso) return ''; const [a, m, d] = iso.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)} ${a}` }

const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const DEC = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']
const cientos = (n: number): string => {
  if (n === 100) return 'cien'
  const c = Math.floor(n / 100), r = n % 100
  const rs = r < 30 ? U[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : '')
  return [CEN[c], rs].filter(Boolean).join(' ')
}
const apocope = (s: string) => s.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')
const miles = (n: number): string => {
  const m = Math.floor(n / 1000), r = n % 1000
  return [m ? (m === 1 ? 'mil' : apocope(cientos(m)) + ' mil') : '', cientos(r)].filter(Boolean).join(' ')
}
export function enLetras(n: number): string {
  const e = Math.floor(Math.abs(n) + 1e-9), c = Math.round((Math.abs(n) - e) * 100)
  const mill = Math.floor(e / 1e6), r = e % 1e6
  let s = [mill ? (mill === 1 ? 'un millón' : apocope(miles(mill)) + ' millones') : '', miles(r)].filter(Boolean).join(' ') || 'cero'
  s = apocope(s)
  if (mill && !r) s += ' de'
  s += e === 1 ? ' peso' : ' pesos'
  if (c) s += ` con ${apocope(cientos(c))} ${c === 1 ? 'centavo' : 'centavos'}`
  return s.charAt(0).toUpperCase() + s.slice(1) + ' M/CTE'
}

const CAMBIOS: Record<string, string> = { '≥': '>=', '≤': '<=', '≠': '!=', '→': '->', '←': '<-', 'Ω': 'ohm', 'μ': 'µ', '−': '-', '‑': '-', '‐': '-', '✓': '-', '✔': '-', '●': '•', '▪': '•' }
/** Deja solo caracteres que existen en las fuentes del PDF (SpO₂ → SpO2, ≥ → >=); lo demás se vería en blanco. */
export const paraPdf = (s: string): string => [...s.normalize('NFC')].map((c) => {
  if (c in CAMBIOS) return CAMBIOS[c]
  if (/[\n\x20-\x7E\xA0-\xFF–—‘’“”•…€™]/.test(c)) return c
  if (/\s/.test(c)) return ' '
  const k = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  return /^[\x20-\x7E]+$/.test(k) ? k : ''
}).join('')
export const limpiarPdf = <T,>(x: T): T => typeof x === 'string' ? (x.startsWith('data:') ? x : paraPdf(x).trim()) as T : Array.isArray(x) ? x.map(limpiarPdf) as T : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, limpiarPdf(v)])) as T : x

/** Separa un texto en párrafos: quita viñetas escritas a mano y une los renglones cortados a mitad de frase. */
export const enParrafos = (x = '') => x.split('\n').map((l) => l.trim()).filter(Boolean).reduce<string[]>((l, t) => {
  const previo = l.at(-1), marca = /^[-•*·–]\s*/
  if (previo && !marca.test(t) && /^\p{Ll}/u.test(t) && !/[.:;!?)]$/.test(previo)) l[l.length - 1] = `${previo} ${t}`
  else if (t.replace(marca, '')) l.push(t.replace(marca, ''))
  return l
}, [])

/** Mismo día del mes siguiente; si no existe (31), el último del mes. */
export const sumarMes = (iso: string, meses = 1) => { const [a, m, d] = iso.split('-').map(Number), fin = new Date(a, m - 1 + meses + 1, 0).getDate(); return aISO(new Date(a, m - 1 + meses, Math.min(d, fin))) }
