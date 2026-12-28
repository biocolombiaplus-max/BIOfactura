import type { Documento, Linea, Retencion, TarifaIva } from './types'

export const r2 = (n: number) => { const s = Math.sign(n); return (s * Math.round((Math.abs(n) + Number.EPSILON) * 100 + 1e-7)) / 100 }

export interface TotalLinea { bruto: number; descuento: number; base: number; iva: number; total: number }
export function totalLinea(l: Linea): TotalLinea {
  const bruto = r2((l.cantidad || 0) * (l.precio || 0))
  const descuento = r2(bruto * (Math.min(Math.max(l.descuento || 0, 0), 100) / 100))
  const base = r2(bruto - descuento)
  const iva = l.iva === 'EXC' ? 0 : r2(base * l.iva / 100)
  return { bruto, descuento, base, iva, total: r2(base + iva) }
}

export interface Totales {
  bruto: number; descuento: number; subtotal: number; iva: number; total: number
  porTarifa: { tarifa: TarifaIva; base: number; iva: number }[]
  retenciones: { tipo: Retencion['tipo']; tarifa: number; base: number; valor: number }[]
  retenido: number; neto: number
}
export function totales(lineas: Linea[], ret: Retencion[] = []): Totales {
  const t = { bruto: 0, descuento: 0, subtotal: 0, iva: 0 }
  const g = new Map<TarifaIva, { base: number; iva: number }>()
  for (const l of lineas) {
    const x = totalLinea(l)
    t.bruto = r2(t.bruto + x.bruto); t.descuento = r2(t.descuento + x.descuento)
    t.subtotal = r2(t.subtotal + x.base); t.iva = r2(t.iva + x.iva)
    const a = g.get(l.iva) ?? { base: 0, iva: 0 }
    g.set(l.iva, { base: r2(a.base + x.base), iva: r2(a.iva + x.iva) })
  }
  const total = r2(t.subtotal + t.iva)
  // ReteIVA se calcula sobre el IVA; ReteICA se expresa por mil.
  const retenciones = ret.filter((r) => r.tarifa > 0).map((r) => {
    const base = r.tipo === 'iva' ? t.iva : t.subtotal
    return { ...r, base, valor: r2(base * r.tarifa / (r.tipo === 'ica' ? 1000 : 100)) }
  })
  const retenido = r2(retenciones.reduce((s, r) => s + r.valor, 0))
  const orden = (x: TarifaIva) => (x === 'EXC' ? -1 : x)
  return { ...t, total, retenciones, retenido, neto: r2(total - retenido),
    porTarifa: [...g].map(([tarifa, v]) => ({ tarifa, ...v })).sort((a, b) => orden(b.tarifa) - orden(a.tarifa)) }
}

export const usaValor = (d: Pick<Documento, 'tipo'>) => d.tipo === 'recibo' || d.tipo === 'egreso'
export const valorDoc = (d: Documento) => (usaValor(d) ? d.valor ?? 0 : totales(d.lineas, d.retenciones).total)

/** Saldo por cobrar: neto − recibos − notas crédito + notas débito (solo documentos emitidos). */
export function saldo(f: Documento, todos: Documento[]): number {
  if (f.estado === 'borrador' || f.estado === 'anulado') return 0
  let s = totales(f.lineas, f.retenciones).neto
  for (const d of todos) {
    if (d.origenId !== f.id || d.estado === 'borrador' || d.estado === 'anulado') continue
    if (d.tipo === 'recibo') s -= d.valor ?? 0
    if (d.tipo === 'nota_credito') s -= totales(d.lineas, d.retenciones).neto
    if (d.tipo === 'nota_debito') s += totales(d.lineas, d.retenciones).neto
  }
  return r2(s)
}
