/** Equipo por prestación de servicios: periodos, comisiones, informe y cuenta de cobro. */
import type { Actividad, AppPropia, ClienteApp, Documento, Empresa, Linea, PagoApp, Persona, Producto, Tercero } from './types'
import { r2 } from './calculo'
import { nuevoDocumento, numeracionInicial } from './documentos'
import { fechaCorta, fechaLarga, municipio, pesos, sumarDias, sumarMes } from './formato'

export const personaNueva = (empresaId: string, hoy: string): Persona => ({ id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', nombre: '', numeroId: '', cargo: 'Gestión comercial y redes sociales', serie: '', inicio: hoy, basico: 600000, diasEtapa: 30, pctNuevo: 15, pctRecaudo: 5, gracia: 3 })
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

export interface Comision { pago: PagoApp; pct: number; valor: number; motivo: string }
/** Se calcula sobre el dinero realmente recibido. Un pago sin confirmar muestra lo que ganaría, pero no suma. */
export function comision(x: PagoApp, p: Persona): Comision {
  const nada = (motivo: string) => ({ pago: x, pct: 0, valor: 0, motivo })
  if (x.fecha < p.inicio || (p.fin && x.fecha > p.fin)) return nada('Fuera de la vigencia')
  if (x.fecha <= finEtapa(p)) return nada('Etapa inicial: honorario fijo')
  if (x.clase === 'nuevo') return { pago: x, pct: p.pctNuevo, valor: r2(x.valor * p.pctNuevo / 100), motivo: 'Cliente nuevo' }
  if (x.fecha > sumarDias(x.corte, p.gracia)) return nada(`Pagó después de ${p.gracia} días del corte`)
  return { pago: x, pct: p.pctRecaudo, valor: r2(x.valor * p.pctRecaudo / 100), motivo: 'Recaudo a tiempo' }
}
const dentro = (f: string, a: string, b: string) => f >= a && f <= b
export function resumen(p: Persona, pagos: PagoApp[], desde: string, hasta: string) {
  const l = pagos.filter((x) => x.encargado === p.id && dentro(x.fecha, desde, hasta)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => comision(x, p))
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
  const cuentas = o.documentos.filter((d) => d.emisor === p.id && d.estado !== 'anulado' && d.periodo !== per.desde), cobrados = new Set(cuentas.flatMap((d) => d.lineas.map((l) => l.productoId)))
  const cerrados = periodos(p, per.hasta).filter((x) => cuentas.some((d) => d.periodo === x.desde && d.numero))
  return resumen(p, o.pagos, p.inicio, per.hasta).lista.filter((c) => c.pago.confirmado && c.valor > 0 && !cobrados.has(c.pago.id) && (c.pago.fecha >= per.desde || cerrados.some((x) => dentro(c.pago.fecha, x.desde, x.hasta))))
}
export function cuentaDeCobro(p: Persona, e: Empresa, per: Periodo, o: Parameters<typeof informe>[1], hoy: string): Documento {
  const linea = (nombre: string, detalle: string, precio: number, productoId?: string): Linea => ({ id: crypto.randomUUID(), productoId, nombre, detalle, unidad: 'Servicio', cantidad: 1, precio, descuento: 0, iva: 'EXC' })
  const base = nuevoDocumento(e, 'cuenta_cobro')
  return { ...base, fecha: hoy, encargado: p.id, emisor: p.id, periodo: per.desde, elaboradoPor: p.nombre, empresaSnap: empresaDePersona(p, e), terceroSnap: empresaComoTercero(e),
    asunto: `Servicios prestados del ${fechaLarga(per.desde)} al ${fechaLarga(per.hasta)}`,
    lineas: [...(per.inicial && p.basico ? [linea('Honorarios de la etapa inicial', p.cargo, p.basico)] : []),
      ...porCobrar(p, per, o).map((c) => linea(`Comisión del ${c.pct} %: ${c.motivo.toLowerCase()}`, `${c.pago.cliente}, ${c.pago.app}. Pagó ${pesos(c.pago.valor)} el ${fechaCorta(c.pago.fecha)}${c.pago.clase === 'mensualidad' ? `, corte del ${fechaCorta(c.pago.corte)}` : ''}.`, c.valor, c.pago.id))],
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

/** BioFutbol, con los planes publicados en su página. */
export const biofutbol = (empresaId: string): AppPropia => {
  const b = 'https://biocolombiaplus-max.github.io/biofutbol-landing/', plan = (id: string, nombre: string, implementacion: number, mensual: number) => ({ id, nombre, implementacion, mensual, porUnidad: 'socios' })
  return { id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', nombre: 'BioFutbol', descripcion: 'Plataforma para clubes y escuelas de fútbol: deportistas, pagos, asistencia, torneos, carnet digital y portal para las familias', web: b,
    enlaces: [{ t: 'Panel de administración', url: b + 'admin/login.html' }, { t: 'Clientes nuevos', url: b + 'admin/cliente.html?new=1' }, { t: 'Cobros', url: b + 'admin/crm-cobros.html' }, { t: 'Registro de clubes', url: b + 'admin/registro.html' }, { t: 'Demostración', url: b + 'admin/demo.html' }, { t: 'Manual del club', url: b + 'admin/manual-club.html' }],
    planes: [plan('hasta100', 'Hasta 100 socios', 350000, 2500), plan('101-200', '101 a 200 socios', 450000, 2000), plan('201-500', '201 a 500 socios', 490000, 1500), plan('mas1000', 'Más de 500 socios', 750000, 1000)] }
}
