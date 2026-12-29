/** Equipo por prestación de servicios: periodos, comisiones, informe y cuenta de cobro. */
import type { Actividad, AppPropia, ClienteApp, Documento, Empresa, Linea, PagoApp, Persona, Producto, Tercero } from './types'
import { r2 } from './calculo'
import { nuevoDocumento, numeracionInicial } from './documentos'
import { bonosPorCobrar } from './incentivos'
import { fechaCorta, fechaLarga, municipio, pesos, sumarDias, sumarMes } from './formato'

/** Comisión que definió el dueño: 10 %, y 12 % en el mes que pase de 6 millones en clientes nuevos. */
export const COMISION = { pctNuevo: 10, pctAlto: 12, metaAlta: 6000000 }
export const personaNueva = (empresaId: string, hoy: string): Persona => ({ id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', nombre: '', numeroId: '', cargo: 'Gestión comercial y redes sociales', serie: '', inicio: hoy, basico: 600000, diasEtapa: 30, ...COMISION, pctRecaudo: 5, gracia: 3 })
export const iniciales = (n: string) => { const p = n.trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] ?? '') + (p.length > 2 ? p[p.length - 2][0] : p[1]?.[0] ?? '')).normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase() }
export const finEtapa = (p: Persona) => sumarDias(p.inicio, p.diasEtapa - 1)

export interface Periodo { desde: string; hasta: string; inicial: boolean }
/** El primero es la etapa inicial; los demás van de mes en mes. Incluye el que está en curso en `hoy`. */
export function periodos(p: Persona, hoy: string): Periodo[] {
  const l: Periodo[] = [], base = sumarDias(p.inicio, p.diasEtapa)
  if (p.diasEtapa > 0) l.push({ desde: p.inicio, hasta: finEtapa(p), inicial: true })
  for (let i = 0; i < 240; i++) {
    const desde = sumarMes(base, i)
    if (l.length && desde > hoy) break
    if (p.fin && desde > p.fin) break
    l.push({ desde, hasta: sumarDias(sumarMes(base, i + 1), -1), inicial: false })
  }
  return l
}

/** Básico de un periodo: completo, o en proporción a los días si el contrato termina antes. */
export const basicoDe = (p: Persona, per: Periodo) => {
  const dias = (a: string, b: string) => diasPara(b, a) + 1
  return p.fin && p.fin < per.hasta ? Math.round(p.basico * dias(per.desde, p.fin) / dias(per.desde, per.hasta)) : p.basico
}

export interface Comision { pago: PagoApp; pct: number; valor: number; motivo: string }
/** Se calcula sobre el dinero realmente recibido. Un pago sin confirmar muestra lo que ganaría, pero no suma. */
export const pctVentas = (p: Pick<Persona, 'pctNuevo' | 'pctAlto' | 'metaAlta'>, ventas: number) => (p.pctAlto && p.metaAlta && ventas > p.metaAlta ? p.pctAlto : p.pctNuevo)
/** Dinero confirmado de clientes nuevos en el periodo de un pago. */
const ventasDelPeriodo = (x: PagoApp, p: Persona, pagos: PagoApp[]) => {
  const per = periodos(p, x.fecha).find((y) => dentro(x.fecha, y.desde, y.hasta))
  return per ? pagos.reduce((s, y) => (y.encargado === p.id && y.clase === 'nuevo' && y.confirmado && dentro(y.fecha, per.desde, per.hasta) ? s + y.valor : s), 0) : 0
}
export function comision(x: PagoApp, p: Persona, pagos: PagoApp[]): Comision {
  const nada = (motivo: string) => ({ pago: x, pct: 0, valor: 0, motivo })
  if (x.fecha < p.inicio || (p.fin && x.fecha > p.fin)) return nada('Fuera de la vigencia')
  if (x.fecha <= finEtapa(p)) return nada('Primer mes: solo básico')
  if (x.clase === 'nuevo') { const pct = pctVentas(p, ventasDelPeriodo(x, p, pagos)); return { pago: x, pct, valor: r2(x.valor * pct / 100), motivo: 'Cliente nuevo' } }
  if (x.fecha > sumarDias(x.corte, p.gracia)) return nada(`Pagó después de ${p.gracia} días del corte`)
  return { pago: x, pct: p.pctRecaudo, valor: r2(x.valor * p.pctRecaudo / 100), motivo: 'Recaudo a tiempo' }
}
const dentro = (f: string, a: string, b: string) => f >= a && f <= b
export function resumen(p: Persona, pagos: PagoApp[], desde: string, hasta: string) {
  const l = pagos.filter((x) => x.encargado === p.id && dentro(x.fecha, desde, hasta)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => comision(x, p, pagos))
  const suma = (f: (c: Comision) => boolean) => r2(l.filter(f).reduce((s, c) => s + c.valor, 0))
  return { lista: l, ganado: suma((c) => c.pago.confirmado), porConfirmar: suma((c) => !c.pago.confirmado), nuevos: suma((c) => c.pago.confirmado && c.pago.clase === 'nuevo'), recaudo: suma((c) => c.pago.confirmado && c.pago.clase === 'mensualidad') }
}

export const REDES: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok' }
export const HECHO = ['programada', 'publicada', 'realizada', 'listo']
/** Lo que hizo en el periodo, tomado de lo que registró en la app. */
export function informe(p: Persona, o: { actividades: Actividad[]; documentos: Documento[]; clientesApp: ClienteApp[]; pagos: PagoApp[] }, desde: string, hasta: string): { titulo: string; items: string[] }[] {
  const mias = o.actividades.filter((a) => a.encargado === p.id && HECHO.includes(a.estado) && dentro(a.fecha, desde, hasta)).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const de = (c: Actividad['clase']) => mias.filter((a) => a.clase === c)
  const cliente = (id?: string) => o.clientesApp.find((c) => c.id === id)?.nombre
  const docs = o.documentos.filter((d) => d.encargado === p.id && !d.emisor && d.numero && d.estado !== 'anulado' && dentro(d.fecha, desde, hasta))
  const cobros = o.pagos.filter((x) => x.encargado === p.id && x.confirmado && dentro(x.fecha, desde, hasta))
  return [
    { titulo: 'Publicaciones en redes sociales', items: de('publicacion').map((a) => `${fechaCorta(a.fecha)}: ${a.titulo} (${(a.redes ?? []).map((r) => REDES[r]).join(', ') || 'sin red'})${a.estado === 'programada' ? ', programada' : ''}`) },
    { titulo: 'Guiones elaborados', items: de('guion').map((a) => `${fechaCorta(a.fecha)}: ${a.titulo}`) },
    { titulo: 'Reuniones y capacitaciones', items: de('reunion').map((a) => `${fechaCorta(a.fecha)}: ${[a.titulo, cliente(a.clienteId)].filter(Boolean).join(', ')}`) },
    { titulo: 'Cotizaciones, contratos y recibos', items: docs.map((d) => `${fechaCorta(d.fecha)}: ${d.tipo === 'legal' ? d.titulo : d.tipo === 'recibo' ? 'Recibo de caja' : 'Cotización'} ${d.numero}, ${d.terceroSnap?.nombre ?? ''}`.replace(/, $/, '')) },
    { titulo: 'Clientes con pago recibido', items: cobros.map((x) => `${fechaCorta(x.fecha)}: ${x.cliente}, ${x.app}, ${pesos(x.valor)}`) },
  ].filter((s) => s.items.length)
}

/** La persona como emisora de su cuenta de cobro: sus datos, su cuenta y su firma, no los de la empresa. */
export const empresaDePersona = (p: Persona, e: Empresa): Empresa => ({
  id: e.id, creado: p.creado, actualizado: p.actualizado, nombre: p.nombre, tipoPersona: 'natural', tipoId: '13', numeroId: p.numeroId, municipio: p.municipio, direccion: p.direccion, correo: p.correo, telefono: p.telefono, whatsapp: p.telefono,
  responsableIva: 'no', responsabilidades: ['R-99-PN'], representante: p.nombre, cedulaRepresentante: p.numeroId, firma: p.firma, colorPrimario: '#2E2148', colorAcento: e.colorAcento,
  cuentas: p.banco?.numero ? [{ id: 'p', banco: p.banco.banco, tipo: p.banco.tipo, numero: p.banco.numero, titular: p.nombre, llave: p.banco.llave, color: '#2E2148' }] : [], condicionesCotizacion: '', notaFactura: '', numeracion: numeracionInicial(), dian: { ambiente: 'pruebas', softwareId: '', pin: '' },
})
const empresaComoTercero = (e: Empresa): Tercero => ({ id: '', empresaId: e.id, creado: '', actualizado: '', rol: 'cliente', nombre: e.nombre, nombreComercial: e.nombreComercial, tipoPersona: e.tipoPersona, tipoId: e.tipoId, numeroId: e.numeroId, municipio: e.municipio, direccion: e.direccion, correo: e.correo, telefono: e.whatsapp || e.telefono, responsableIva: e.responsableIva, responsabilidades: e.responsabilidades })

/** Comisiones confirmadas que se cobran en un periodo: las suyas y las que se confirmaron después de cobrar un periodo anterior. Ninguna se cobra dos veces. */
export function porCobrar(p: Persona, per: Periodo, o: { documentos: Documento[]; pagos: PagoApp[] }): Comision[] {
  const cuentas = o.documentos.filter((d) => d.emisor === p.id && d.estado !== 'anulado' && d.periodo !== per.desde), cobrado = (id: string) => r2(cuentas.flatMap((d) => d.lineas).filter((l) => l.productoId === id).reduce((s, l) => s + l.precio, 0))
  const cerrados = periodos(p, per.hasta).filter((x) => cuentas.some((d) => d.periodo === x.desde && d.numero))
  return resumen(p, o.pagos, p.inicio, per.hasta).lista.filter((c) => c.pago.confirmado && c.valor > 0 && (c.pago.fecha >= per.desde || cerrados.some((x) => dentro(c.pago.fecha, x.desde, x.hasta)))).flatMap((c) => {
    const ya = cobrado(c.pago.id)
    if (!ya) return [c]
    // Se cobró con el porcentaje normal y un pago confirmado tarde hizo que el mes pasara al mayor: falta la diferencia.
    return p.pctAlto && c.pct === p.pctAlto && c.pago.clase === 'nuevo' && ya < c.valor && Math.abs(ya - c.pago.valor * p.pctNuevo / 100) < 1 ? [{ ...c, valor: r2(c.valor - ya), motivo: 'Cliente nuevo, diferencia' }] : []
  })
}
export function cuentaDeCobro(p: Persona, e: Empresa, per: Periodo, o: Parameters<typeof informe>[1], hoy: string): Documento {
  const linea = (nombre: string, detalle: string, precio: number, productoId?: string): Linea => ({ id: crypto.randomUUID(), productoId, nombre, detalle, unidad: 'Servicio', cantidad: 1, precio, descuento: 0, iva: 'EXC' })
  const base = nuevoDocumento(e, 'cuenta_cobro')
  return { ...base, fecha: hoy, encargado: p.id, emisor: p.id, periodo: per.desde, elaboradoPor: p.nombre, empresaSnap: empresaDePersona(p, e), terceroSnap: empresaComoTercero(e),
    asunto: `Servicios prestados del ${fechaLarga(per.desde)} al ${fechaLarga(per.hasta)}`,
    lineas: [...(p.basico ? [linea('Honorarios mensuales', p.cargo, basicoDe(p, per))] : []),
      ...porCobrar(p, per, o).map((c) => linea(`Comisión del ${c.pct} %: ${c.motivo.toLowerCase()}`, `${c.pago.cliente}, ${c.pago.app}. Pagó ${pesos(c.pago.valor)} el ${fechaCorta(c.pago.fecha)}${c.pago.clase === 'mensualidad' ? `, corte del ${fechaCorta(c.pago.corte)}` : ''}.`, c.valor, c.pago.id)),
      ...bonosPorCobrar(p, per, o, hoy).map((b) => linea(b.nombre, b.detalle, b.valor, b.clave))],
    informe: informe(p, o, per.desde, per.hasta),
    notas: 'Servicios prestados de forma autónoma e independiente, según el contrato de prestación de servicios. Este cobro no corresponde a salario ni a prestaciones sociales.' }
}

/** Lo único de la empresa y del catálogo que recibe el equipo. */
export const empresaPublica = (e: Empresa): Empresa => { const { dian: _d, firma: _f, numeracion: _n, ...x } = e; return { ...x, firma: null, numeracion: numeracionInicial(), dian: { ambiente: 'pruebas', softwareId: '', pin: '' } } }
export const productoPublico = (p: Producto): Producto => { const { costo: _, ...x } = p; return x }

/** Días que faltan para el corte; negativo si ya pasó. */
export const diasPara = (f: string, hoy: string) => Math.round((Date.parse(f) - Date.parse(hoy)) / 864e5)

const plan = (a: AppPropia | undefined, id?: string) => a?.planes.find((p) => p.id === id)
export const valorPlan = (a: AppPropia | undefined, planId?: string, unidades = 1) => { const p = plan(a, planId); return p ? { implementacion: p.implementacion, mensual: r2(p.mensual * (p.porUnidad ? unidades || 1 : 1)) } : undefined }
/** Datos del cliente y de la app para el contrato o el convenio. */
export const camposApp = (a: AppPropia, c?: ClienteApp): Record<string, string> => {
  const p = plan(a, c?.planId)
  return { app: a.nombre, descripcion: a.descripcion ?? '', plan: p ? p.nombre + (p.porUnidad && c?.unidades ? ` (${c.unidades} ${p.porUnidad} al firmar)` : '') : '', ...(c ? { valor: String(Math.round(c.implementacion)), mensual: String(Math.round(c.mensual)), corte: c.corte ? `el día ${Number(c.corte.slice(8))} de cada mes` : '', firmante: c.contacto ?? '' } : p ? { valor: String(p.implementacion), mensual: String(p.mensual) } : {}) }
}
export const lugarDe = (p: Persona) => municipio(p.municipio)?.nombre ?? ''
