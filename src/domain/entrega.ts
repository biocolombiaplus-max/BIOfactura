import type { Documento, Empresa, Entrega, Tercero } from './types'
import type { Bloque } from './plantillas'
import { plantilla } from './plantillas'
import { municipio } from './formato'

export const CAMPOS_ENTREGA: { k: keyof Entrega; label: string; largo?: boolean }[] = [
  { k: 'lugar', label: 'Lugar de entrega' }, { k: 'plazo', label: 'Plazo de entrega' },
  { k: 'transporte', label: 'Transporte y seguro', largo: true }, { k: 'instalacion', label: 'Instalación y puesta en marcha', largo: true },
  { k: 'requisitos', label: 'Requisitos del sitio', largo: true }, { k: 'capacitacion', label: 'Capacitación', largo: true },
  { k: 'recepcion', label: 'Recibo a satisfacción', largo: true }, { k: 'otras', label: 'Otras condiciones', largo: true },
]

/** En una venta se obliga la empresa; en una orden de compra, el proveedor. */
export const ladoEntrega = (d: Pick<Documento, 'tipo'>) => (d.tipo === 'orden_compra' ? 'compra' : 'venta') as 'venta' | 'compra'
export const SUGERIDA: Record<'venta' | 'compra', Entrega> = {
  venta: {
    transporte: 'Incluido hasta el lugar de entrega. Al recibir, el cliente verifica el estado del empaque y deja constancia de cualquier novedad.',
    instalacion: 'Incluida. La realiza personal técnico capacitado, en la fecha acordada con el cliente.',
    requisitos: 'Antes de la visita, el cliente dispone el espacio, la toma eléctrica con polo a tierra y las conexiones de red o agua que el equipo requiera.',
    capacitacion: 'Incluida para el personal que operará el equipo, el día de la instalación.',
    recepcion: 'Se firma un acta de entrega con marca, modelo, serie, accesorios y prueba de funcionamiento.',
  },
  compra: {
    transporte: 'A cargo del proveedor, con la mercancía asegurada hasta el lugar de entrega.',
    instalacion: 'A cargo del proveedor, con personal técnico capacitado y en la fecha acordada.',
    requisitos: 'El proveedor informa antes de la entrega las condiciones eléctricas, de espacio y de conexión del equipo.',
    capacitacion: 'A cargo del proveedor, para el personal que operará el equipo.',
    recepcion: 'Equipo nuevo, en su empaque original, con factura, manuales en español, certificado de garantía y copia del registro sanitario o permiso de comercialización del INVIMA cuando aplique. Se recibe a satisfacción después de la prueba de funcionamiento.',
  },
}

export const admiteEntrega = (d: Pick<Documento, 'tipo' | 'plantilla'>) => (d.tipo === 'legal' ? plantilla(d.plantilla)?.grupo !== 'Certificados y cartas' : ['cotizacion', 'factura', 'orden_compra', 'remision', 'cuenta_cobro'].includes(d.tipo))
/** Algunos contratos ya preguntan el lugar o el plazo: no se piden ni se escriben dos veces. */
const yaEsta = (d: Pick<Documento, 'tipo' | 'plantilla'>, k: keyof Entrega) => d.tipo === 'legal' && !!plantilla(d.plantilla)?.campos.some((c) => (k === 'lugar' && c.k === 'lugar') || (k === 'plazo' && c.k === 'entrega'))
export const camposEntrega = (d: Pick<Documento, 'tipo' | 'plantilla'>) => CAMPOS_ENTREGA.filter((c) => !yaEsta(d, c.k))
export const filasEntrega = (d: Pick<Documento, 'tipo' | 'plantilla' | 'entrega'>) => (admiteEntrega(d) ? camposEntrega(d).map((c) => ({ label: c.label, texto: d.entrega?.[c.k]?.trim() ?? '' })).filter((f) => f.texto) : [])

/** Condiciones guardadas por el usuario o, si no hay, las sugeridas. El lugar sale de la dirección de quien recibe. */
export function entregaInicial(d: Pick<Documento, 'tipo'> & Partial<Pick<Documento, 'lineas'>>, e: Empresa, t?: Tercero): Entrega {
  const lado = ladoEntrega(d), recibe = lado === 'compra' ? e : t
  const lugar = recibe?.direccion ? [recibe.direccion, municipio(recibe.municipio)?.nombre].filter(Boolean).join(', ') : ''
  const base = { ...(e.entregaBase?.[lado] ?? SUGERIDA[lado]), lugar }
  return d.lineas?.some((l) => l.condicion === 'usado') ? { ...base, recepcion: base.recepcion?.replace('Equipo nuevo, en su empaque original', 'Equipo en el estado acordado') } : base
}

/** Agrega las condiciones como cláusula, antes de la última, para no mover la numeración de las demás. */
export function conEntrega(bloques: Bloque[], d: Documento): Bloque[] {
  const filas = filasEntrega(d)
  if (!filas.length) return bloques
  const propia = camposEntrega(d).length < CAMPOS_ENTREGA.length
  const nueva: Bloque[] = [{ tipo: 'titulo', texto: propia ? 'Condiciones adicionales de entrega e instalación' : 'Condiciones de entrega e instalación' }, ...filas.map((f): Bloque => ({ tipo: 'vineta', texto: `**${f.label}:** ${f.texto.replace(/\s*\n\s*/g, ' ')}` }))]
  const i = bloques.findLastIndex((b) => b.tipo === 'titulo')
  return i < 0 ? [...bloques, ...nueva] : [...bloques.slice(0, i), ...nueva, ...bloques.slice(i)]
}
