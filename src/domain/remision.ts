/** Remisiones que salen de una cotización o factura: qué se entregó, qué falta y cómo se arma cada entrega. */
import type { Documento, Linea, Tercero } from './types'
import { municipio } from './formato'
import { espacioDoc } from './espacios'

/** Renglón del documento donde nació. Se conserva al pasar de cotización a factura y a remisión. */
export const raiz = (l: Pick<Linea, 'id' | 'origenLinea'>) => l.origenLinea ?? l.id
const sirve = (d: Documento) => d.estado !== 'borrador' && d.estado !== 'anulado'

/** Cotizaciones y facturas de equipos de las que puede salir una remisión, de la más reciente a la más antigua. */
export const fuentes = (docs: Documento[]) => docs.filter((d) => (d.tipo === 'cotizacion' || d.tipo === 'factura') && sirve(d) && d.estado !== 'rechazado' && d.lineas.length > 0 && espacioDoc(d) === 'bio').sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))

/** Cantidad ya entregada de cada renglón (por id de renglón), sin contar la remisión que se está editando. */
export function entregado(origen: Documento, docs: Documento[], menos?: string): Record<string, number> {
  const r: Record<string, number> = Object.fromEntries(origen.lineas.map((l) => [l.id, 0]))
  for (const d of docs) {
    if (d.tipo !== 'remision' || !sirve(d) || d.id === menos) continue
    for (const x of d.lineas) {
      // Un producto agregado a mano también cuenta si está en el documento del que salió esta remisión.
      const l = origen.lineas.find((y) => raiz(y) === x.origenLinea) ?? (d.origenId === origen.id && !x.origenLinea ? origen.lineas.find((y) => (y.productoId ? y.productoId === x.productoId : y.nombre === x.nombre)) : undefined)
      if (l) r[l.id] = +(r[l.id] + x.cantidad).toFixed(2)
    }
  }
  return r
}
/** Remisiones numeradas que ya entregaron algo de este documento. */
export const remisionesDe = (origen: Documento, docs: Documento[], menos?: string) => docs.filter((d) => d.id !== menos && Object.values(entregado(origen, [d])).some((n) => n > 0)).sort((a, b) => b.creado.localeCompare(a.creado))
export const pendiente = (l: Linea, hecho: Record<string, number>) => Math.max(0, +(l.cantidad - (hecho[l.id] ?? 0)).toFixed(2))
export function avance(origen: Documento, docs: Documento[]) {
  const h = entregado(origen, docs), total = origen.lineas.reduce((s, l) => s + l.cantidad, 0), falta = origen.lineas.reduce((s, l) => s + pendiente(l, h), 0)
  return { total: +total.toFixed(2), falta: +falta.toFixed(2), entregado: +(total - falta).toFixed(2) }
}

export const direccionCliente = (t?: Tercero) => (t?.direccion?.trim() ? [t.direccion.trim(), municipio(t.municipio)?.texto].filter(Boolean).join(', ') : '')
/** Dónde se entrega. La dirección del cliente se lee de su ficha, para que siempre salga la vigente. */
export function destino(d: Pick<Documento, 'entrega' | 'envio'>, t?: Tercero): { otra: boolean; direccion: string } {
  const suya = direccionCliente(t), lugar = d.entrega?.lugar?.trim() ?? '', n = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '')
  // Sin elección: es otra solo si se escribió un lugar distinto al del cliente ("Calle 1, Cúcuta" es el mismo que "Calle 1, Cúcuta, Norte de Santander").
  const otra = d.envio?.destino ? d.envio.destino === 'otra' : !!lugar && !(suya && n(suya).startsWith(n(lugar)))
  return { otra, direccion: otra ? lugar : suya }
}

/** Con qué cantidades abre la selección: lo que ya tiene la remisión o, si es nueva, lo que falta por entregar. */
export function cantidadesIniciales(d: Documento, origen: Documento, docs: Documento[]): Record<string, number> {
  const h = entregado(origen, docs, d.id), ya = d.origenId === origen.id && d.lineas.some((l) => l.origenLinea)
  return Object.fromEntries(origen.lineas.map((l) => [l.id, ya ? d.lineas.find((x) => x.origenLinea === raiz(l))?.cantidad ?? 0 : pendiente(l, h)]))
}

/** Pone en la remisión los renglones elegidos. Respeta la serie y los productos que se hayan agregado a mano. */
export function conSeleccion(d: Documento, origen: Documento, cant: Record<string, number>, lugar?: string): Partial<Documento> {
  const lineas = origen.lineas.filter((l) => cant[l.id] > 0).map((l): Linea => {
    const ya = d.lineas.find((x) => x.origenLinea === raiz(l))
    return ya ? { ...ya, cantidad: cant[l.id] } : { ...l, id: crypto.randomUUID(), origenLinea: raiz(l), cantidad: cant[l.id] }
  })
  return { lineas: [...lineas, ...d.lineas.filter((x) => !x.origenLinea)], ...(d.origenId === origen.id && d.terceroId ? {} : { origenId: origen.id, terceroId: origen.terceroId, asunto: origen.asunto,
      // Cambia el cliente: el lugar vuelve a ser el pactado en el documento de origen o la dirección del cliente nuevo.
      entrega: { ...d.entrega, lugar: lugar?.trim() ?? '' }, envio: { ...d.envio, destino: undefined } }) }
}
