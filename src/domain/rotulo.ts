/** Rótulos para las cajas de un envío: salen de una remisión o una factura ya numerada. */
import type { Documento, Rotulo, Tercero } from './types'
import { destino, remisionesDe } from './remision'

export const MARCAS_CAJA = [['arriba', 'Este lado arriba'], ['delicado', 'Delicado'], ['seco', 'Mantener seco'], ['apilar', 'No apilar']] as const
export const TAMANOS: Record<NonNullable<Rotulo['tamano']>, { nombre: string; ayuda: string; ancho: number; alto: number }> = {
  media: { nombre: 'Media carta', ayuda: 'Dos rótulos por hoja', ancho: 396, alto: 612 },
  carta: { nombre: 'Carta', ayuda: 'Uno grande por hoja', ancho: 612, alto: 792 },
  etiqueta: { nombre: '10 × 15 cm', ayuda: 'Impresora de etiquetas', ancho: 283.46, alto: 425.2 },
}
export const MAX_CAJAS = 60
export const admiteRotulo = (d: Documento) => (d.tipo === 'remision' || d.tipo === 'factura') && d.estado !== 'borrador' && d.estado !== 'anulado'

export interface DatosRotulo { cajas: number; tamano: NonNullable<Rotulo['tamano']>; marcas: string[]; contenido: boolean; peso: string; nombre: string; direccion: string; recibe: string; telefono: string; nota: string; transporta: string; guia: string; de?: string }

/** Reúne los datos del envío. Una factura con remisión usa el destino de la remisión, para que la caja y el papel digan lo mismo. */
export function datosRotulo(d: Documento, t: Tercero | undefined, docs: Documento[]): DatosRotulo {
  const r = d.rotulo ?? {}, rem = d.tipo === 'factura' ? remisionesDe(d, docs)[0] : undefined, x = rem ?? d, v = x.envio ?? {}, cliente = x.terceroSnap ?? t
  const base = destino(x, cliente).direccion, propia = d.tipo === 'factura' && !(rem && base) ? r : {}
  return {
    cajas: Math.min(MAX_CAJAS, Math.max(1, Math.round(r.cajas ?? (Number(v.cajas?.match(/\d+/)?.[0]) || 1)))), tamano: r.tamano ?? 'media', marcas: r.marcas ?? ['arriba', 'delicado'], contenido: !!r.contenido, peso: r.peso ?? '',
    nombre: cliente?.nombre ?? '', direccion: propia.direccion ?? base, recibe: propia.recibe ?? (v.recibe?.trim() || cliente?.contacto || ''), telefono: propia.telefono ?? (v.telefono?.trim() || cliente?.telefono || ''),
    nota: v.indicaciones?.trim() ?? '', transporta: v.transporta?.trim() ?? '', guia: v.guia?.trim() ?? '', de: rem?.numero,
  }
}
