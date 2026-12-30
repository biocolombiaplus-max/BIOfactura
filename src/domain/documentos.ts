import type { Documento, Empresa, Numeracion, TipoComercial, TipoDocumento, Tercero } from './types'
import { hoy, sumarDias } from './formato'
import { raiz } from './remision'

export interface MetaDoc { nombre: string; plural: string; titulo: string; prefijo: string; color: string; tercero: 'cliente' | 'proveedor'; ayuda: string; femenino: boolean }
export const META: Record<TipoComercial, MetaDoc> = {
  cotizacion: { nombre: 'Cotización', plural: 'Cotizaciones', titulo: 'Cotización', prefijo: 'COT', color: '#6A4B8C', tercero: 'cliente', ayuda: 'Propuesta de precios para un cliente', femenino: true },
  factura: { nombre: 'Factura', plural: 'Facturas', titulo: 'Factura de venta', prefijo: 'FV', color: '#CC6E3C', tercero: 'cliente', ayuda: 'Venta de productos o servicios', femenino: true },
  orden_compra: { nombre: 'Orden de compra', plural: 'Órdenes de compra', titulo: 'Orden de compra', prefijo: 'OC', color: '#4F69A6', tercero: 'proveedor', ayuda: 'Pedido a un proveedor', femenino: true },
  remision: { nombre: 'Remisión', plural: 'Remisiones', titulo: 'Remisión', prefijo: 'REM', color: '#D3AE2E', tercero: 'cliente', ayuda: 'Entrega de productos, desde una cotización o en blanco', femenino: true },
  cuenta_cobro: { nombre: 'Cuenta de cobro', plural: 'Cuentas de cobro', titulo: 'Cuenta de cobro', prefijo: 'CC', color: '#5DA9D6', tercero: 'cliente', ayuda: 'Para quien no está obligado a facturar', femenino: true },
  recibo: { nombre: 'Recibo de caja', plural: 'Recibos de caja', titulo: 'Recibo de caja', prefijo: 'RC', color: '#78AD52', tercero: 'cliente', ayuda: 'Dinero que entra', femenino: false },
  egreso: { nombre: 'Comprobante de egreso', plural: 'Comprobantes de egreso', titulo: 'Comprobante de egreso', prefijo: 'CE', color: '#C43A38', tercero: 'proveedor', ayuda: 'Dinero que sale', femenino: false },
  nota_credito: { nombre: 'Nota crédito', plural: 'Notas crédito', titulo: 'Nota crédito', prefijo: 'NC', color: '#BE88B0', tercero: 'cliente', ayuda: 'Anula o rebaja una factura', femenino: true },
  nota_debito: { nombre: 'Nota débito', plural: 'Notas débito', titulo: 'Nota débito', prefijo: 'ND', color: '#8C6BAF', tercero: 'cliente', ayuda: 'Aumenta el valor de una factura', femenino: true },
}
export const TIPOS_COMERCIALES = Object.keys(META) as TipoComercial[]
export const colorDoc = (t: TipoDocumento) => (t === 'legal' ? '#3E3A73' : META[t].color)
export const nombreDoc = (d: Pick<Documento, 'tipo' | 'titulo'>) => (d.tipo === 'legal' ? d.titulo || 'Documento' : META[d.tipo].nombre)

/** Lo que el dueño puede eliminar: todo menos una factura o nota emitida y una cuenta de cobro ya pagada. */
export const borrable = (d: Documento) => !bloqueado(d) && !(d.emisor && d.firmado)
/** Una factura o nota emitida no se edita ni se borra: se corrige con una nota. */
export const bloqueado = (d: Documento) => d.estado !== 'borrador' && (d.tipo === 'factura' || d.tipo === 'nota_credito' || d.tipo === 'nota_debito')

export const numeracionInicial = (): Record<TipoDocumento, Numeracion> => ({
  ...(Object.fromEntries(TIPOS_COMERCIALES.map((t) => [t, { prefijo: META[t].prefijo, siguiente: 1 }])) as Record<TipoComercial, Numeracion>),
  legal: { prefijo: 'DOC', siguiente: 1 },
})

/** Reserva el siguiente número. La factura usa el prefijo y rango de la resolución DIAN si ya existe. */
export function siguienteNumero(e: Empresa, tipo: TipoDocumento): { numero: string; consecutivo: number; empresa: Empresa } {
  const n = e.numeracion[tipo], r = tipo === 'factura' && e.dian.resolucion?.numero ? e.dian.resolucion : undefined
  const consecutivo = r ? Math.max(n.siguiente, r.desde) : n.siguiente
  const fiscal = tipo === 'factura' || tipo === 'nota_credito' || tipo === 'nota_debito'
  const numero = fiscal ? `${r ? r.prefijo : n.prefijo}${consecutivo}` : `${n.prefijo}-${String(consecutivo).padStart(4, '0')}`
  return { numero, consecutivo, empresa: { ...e, numeracion: { ...e.numeracion, [tipo]: { ...n, siguiente: consecutivo + 1 } } } }
}

export function nuevoDocumento(e: Empresa, tipo: TipoDocumento): Documento {
  const f = hoy(), ahora = new Date().toISOString()
  return {
    id: crypto.randomUUID(), empresaId: e.id, creado: ahora, actualizado: ahora, tipo, estado: 'borrador', fecha: f, lineas: [], retenciones: [],
    ...(tipo === 'cotizacion' ? { vence: sumarDias(f, 15), condiciones: e.condicionesCotizacion, mostrarImagenes: true, ...(e.entregaBase?.venta ? { entrega: e.entregaBase.venta } : {}) } : {}),
    ...(tipo === 'orden_compra' ? { mostrarImagenes: true, ...(e.entregaBase?.compra ? { entrega: e.entregaBase.compra } : {}) } : {}),
    ...(tipo === 'factura' ? { vence: f, formaPago: 'contado' as const, medioPago: '47', notas: e.notaFactura } : {}),
    ...(tipo === 'remision' ? { mostrarImagenes: true } : {}),
    ...(tipo === 'recibo' || tipo === 'egreso' ? { medioPago: '47' } : {}),
    ...(tipo === 'nota_credito' ? { concepto: '2' } : tipo === 'nota_debito' ? { concepto: '3' } : {}),
  }
}

export const CONVERSIONES: Partial<Record<TipoDocumento, TipoComercial[]>> = {
  cotizacion: ['factura', 'orden_compra', 'remision', 'cuenta_cobro'],
  remision: ['factura'],
  factura: ['recibo', 'remision', 'nota_credito', 'nota_debito'],
  orden_compra: ['egreso'],
}
export function convertir(d: Documento, tipo: TipoComercial, e: Empresa, saldoActual = 0): Documento {
  const n = nuevoDocumento(e, tipo)
  const valor = tipo === 'recibo' || tipo === 'egreso'
  // La orden de compra va a un proveedor: no hereda el cliente ni el precio de venta.
  const compra = tipo === 'orden_compra'
  return { ...n, origenId: d.id, terceroId: compra ? undefined : d.terceroId,
    lineas: valor ? [] : d.lineas.map((l) => ({ ...l, id: crypto.randomUUID(), origenLinea: compra ? undefined : raiz(l), ...(compra ? { precio: 0, descuento: 0 } : {}) })),
    retenciones: tipo === 'factura' || tipo.startsWith('nota') ? d.retenciones : [],
    // Lo pactado con el cliente no obliga al proveedor: la orden de compra usa sus propias condiciones.
    ...(!compra && !valor && d.entrega ? { entrega: d.entrega } : {}),
    asunto: valor ? `Pago de ${nombreDoc(d).toLowerCase()} ${d.numero ?? ''}`.trim() : d.asunto,
    ...(valor ? { valor: saldoActual } : {}) }
}

export const pideCobro = (t: TipoDocumento) => ['cotizacion', 'factura', 'cuenta_cobro', 'nota_debito'].includes(t)
export const telefonoTexto = (s?: string) => { const n = (s ?? '').replace(/\D/g, ''); return n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : s ?? '' }
export const enlaceWhatsapp = (tel: string | undefined, texto: string) => { const n = (tel ?? '').replace(/\D/g, ''); return `https://wa.me/${n.length === 10 ? '57' + n : n}?text=${encodeURIComponent(texto)}` }
/** Datos de pago en texto, para pegar en un chat o correo. */
export const pagoTexto = (e: Empresa) => [
  ...(e.cuentas ?? []).map((c) => [`*${c.banco}* ${c.tipo.toLowerCase()} ${c.numero}`, c.titular && `A nombre de ${c.titular}`, c.llave && `Llave Bre-B: ${c.llave}`].filter(Boolean).join('\n')),
  e.notaPago, [e.whatsapp && `WhatsApp ${telefonoTexto(e.whatsapp)}`, e.correo].filter(Boolean).length ? `Envíe el soporte de pago a: ${[e.whatsapp && `WhatsApp ${telefonoTexto(e.whatsapp)}`, e.correo].filter(Boolean).join(' o ')}` : '',
].filter(Boolean).join('\n\n')

/** Aplica sobre la empresa vigente solo lo que se cambió en el formulario: ni la numeración ni lo editado en otro equipo retroceden. */
export function combinarEmpresa(inicio: Empresa, form: Empresa, vigente?: Empresa): Empresa {
  if (!vigente) return form
  const distintos = <T extends object>(a: T, b: T) => Object.fromEntries(Object.entries(b).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(a[k as keyof T]))) as Partial<T>
  const { numeracion: _, ...cambios } = distintos(inicio, form)
  return { ...vigente, ...cambios, numeracion: { ...vigente.numeracion, ...distintos(inicio.numeracion, form.numeracion) } }
}

/** En la orden de compra el proveedor es opcional y se puede ocultar a quien reciba el PDF. */
export const sinTercero = (d: Documento, t?: Tercero) => d.tipo === 'orden_compra' && (!!d.ocultarTercero || !t?.nombre)
