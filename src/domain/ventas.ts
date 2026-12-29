/** Proceso de venta y de cobro: pasos, próximos contactos y mensajes listos para cada momento. */
import type { AppPropia, ClienteApp, Etapa, PagoApp, Persona } from './types'
import { r2 } from './calculo'
import { diasPara } from './equipo'
import { fechaLarga, pesos, sumarDias } from './formato'

export interface Paso { id: Etapa; nombre: string; corto: string; hacer: string; dias: number }
export const PASOS: Paso[] = [
  { id: 'nuevo', nombre: 'Interesado', corto: 'Interesado', hacer: 'Escríbele y ofrécele una demostración', dias: 2 },
  { id: 'contactado', nombre: 'Contactado', corto: 'Contacto', hacer: 'Agenda la demostración', dias: 2 },
  { id: 'demo', nombre: 'Demostración', corto: 'Demo', hacer: 'Haz la demostración y envía la cotización', dias: 1 },
  { id: 'propuesta', nombre: 'Cotización enviada', corto: 'Cotización', hacer: 'Pregunta qué dudas tiene', dias: 2 },
  { id: 'cierre', nombre: 'Por cerrar', corto: 'Cierre', hacer: 'Firma el contrato y registra el primer pago', dias: 1 },
]
export const MOTIVOS = ['El precio', 'No es el momento', 'Eligió otra opción', 'No respondió más', 'No era para su negocio']
export const etapaDe = (c: ClienteApp): Etapa => c.etapa ?? 'nuevo'
export const pasoDe = (c: ClienteApp) => PASOS.find((p) => p.id === etapaDe(c))!
export const siguiente = (e: Etapa): Paso | undefined => PASOS[PASOS.findIndex((p) => p.id === e) + 1]
const anotar = (c: ClienteApp, t: string, hoy: string) => [...(c.historial ?? []), { f: hoy, t }].slice(-40)
/** Lleva al cliente a un paso y programa el próximo contacto. */
export const mover = (c: ClienteApp, etapa: Etapa, hoy: string, nota?: string): ClienteApp => {
  const p = PASOS.find((x) => x.id === etapa)!
  return { ...c, estado: 'prospecto', etapa, seguimiento: sumarDias(hoy, p.dias), historial: anotar(c, nota ?? `Pasó a ${p.nombre.toLowerCase()}`, hoy) }
}
/** Solo avanza: hacer una cotización a quien ya está por cerrar no lo devuelve. */
export const avanzarA = (c: ClienteApp, etapa: Etapa, hoy: string, nota: string): ClienteApp => {
  const i = (e: Etapa) => PASOS.findIndex((p) => p.id === e)
  return c.estado !== 'prospecto' ? { ...c, historial: anotar(c, nota, hoy) } : mover(c, i(etapaDe(c)) > i(etapa) ? etapaDe(c) : etapa, hoy, nota)
}
/** Tras escribirle: queda anotado y se programa el próximo contacto. */
export const contactado = (c: ClienteApp, hoy: string): ClienteApp => mover(c, etapaDe(c) === 'nuevo' ? 'contactado' : etapaDe(c), hoy, 'Mensaje por WhatsApp')

interface Quien { yo?: string; empresa: string }
const minus = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
export function mensajeVenta(c: ClienteApp, a: AppPropia | undefined, q: Quien): string {
  const hola = `Hola${c.contacto ? ' ' + c.contacto.split(' ')[0] : ''}`, app = a?.nombre ?? 'nuestra app', web = a?.web ? `\nMira cómo es: ${a.web}` : ''
  const precio = c.mensual || c.implementacion ? [c.implementacion && `implementación de ${pesos(c.implementacion)}${c.mensual ? ' por una sola vez' : ''}`, c.mensual && `${pesos(c.mensual)} al mes`].filter(Boolean).join(' y ') : ''
  return {
    nuevo: `${hola}. Te escribe ${q.yo ? `${q.yo}, de ${q.empresa}` : q.empresa}. Quiero presentarte ${app}${a?.descripcion ? `, ${minus(a.descripcion)}` : ''}.${web}\n\n¿Te muestro en 15 minutos cómo funcionaría en ${c.nombre}? Dime qué día te queda mejor.`,
    contactado: `${hola}. ¿Pudiste ver la información de ${app}? Te propongo una demostración corta por videollamada, con el caso de ${c.nombre}.\n\n¿Te sirve mañana en la mañana o en la tarde?`,
    demo: `${hola}. Gracias por tu tiempo en la demostración de ${app}. Te preparo la cotización para ${c.nombre}${precio ? `: ${precio}` : ''}.\n\n¿Quieres que incluya algo más?`,
    propuesta: `${hola}. ¿Cómo te pareció la cotización de ${app}? Si tienes una duda sobre el plan o la forma de pago, la resolvemos ahora mismo por aquí.`,
    cierre: `${hola}. Está todo listo para activar ${app} en ${c.nombre}. Solo falta el contrato y el primer pago${precio ? ` (${precio})` : ''}. Apenas lo recibamos agendamos la capacitación.\n\n¿Lo dejamos listo hoy?`,
  }[etapaDe(c)]
}

export interface Cartera { recuperado: number; pendiente: number; pct: number; tramos: { id: 'tiempo' | 'tarde' | 'fuera'; clientes: number; valor: number; gana: number }[]; gana: number }
/** Cartera de las mensualidades: lo recuperado desde una fecha y lo que falta, con la comisión que todavía se puede ganar. */
export function cartera(clientes: ClienteApp[], pagos: PagoApp[], desde: string, hoy: string, p?: Pick<Persona, 'pctRecaudo' | 'pctTarde' | 'gracia'>): Cartera {
  const act = clientes.filter((c) => c.estado === 'activo' && c.corte && c.mensual), g = p?.gracia ?? 3, tarde = p ? p.pctTarde ?? p.pctRecaudo : 0
  const tramo = (id: 'tiempo' | 'tarde' | 'fuera', pct: number, si: (d: number) => boolean) => { const l = act.filter((c) => si(diasPara(c.corte!, hoy))), valor = r2(l.reduce((s, c) => s + c.mensual, 0)); return { id, clientes: l.length, valor, gana: r2(valor * pct / 100) } }
  const tramos = [tramo('tiempo', p?.pctRecaudo ?? 0, (d) => d >= 0), tramo('tarde', tarde, (d) => d < 0 && d >= -g), tramo('fuera', 0, (d) => d < -g)]
  const recuperado = r2(pagos.filter((x) => x.clase === 'mensualidad' && x.fecha >= desde && x.fecha <= hoy).reduce((s, x) => s + x.valor, 0)), pendiente = r2(tramos[1].valor + tramos[2].valor)
  return { recuperado, pendiente, pct: recuperado + pendiente ? Math.floor(recuperado / (recuperado + pendiente) * 100) : 100, tramos, gana: r2(tramos.reduce((s, t) => s + t.gana, 0)) }
}

export type NivelCobro = 'vencido' | 'gracia' | 'hoy' | 'pronto' | 'dia'
export const NIVELES: Record<NivelCobro, { nombre: string; ayuda: string }> = {
  vencido: { nombre: 'Vencidos', ayuda: 'Ya pasó el plazo. Llámalos y acuerda una fecha.' },
  gracia: { nombre: 'Vencieron hace pocos días', ayuda: 'Escríbeles hoy. Todavía hay comisión, y cada día cuenta.' },
  hoy: { nombre: 'Pagan hoy', ayuda: 'Un mensaje corto con los datos de pago.' },
  pronto: { nombre: 'Pagan en los próximos 5 días', ayuda: 'Avísales antes: es lo que más evita la mora.' },
  dia: { nombre: 'Al día', ayuda: '' },
}
export function nivelCobro(c: ClienteApp, hoy: string, gracia: number): NivelCobro | undefined {
  if (c.estado !== 'activo' || !c.corte || !c.mensual) return undefined
  const d = diasPara(c.corte, hoy)
  return d < -gracia ? 'vencido' : d < 0 ? 'gracia' : d === 0 ? 'hoy' : d <= 5 ? 'pronto' : 'dia'
}
export function mensajeCobro(c: ClienteApp, app: string, n: NivelCobro, hoy: string, pagoTexto: string): string {
  const hola = `Hola${c.contacto ? ' ' + c.contacto.split(' ')[0] : ''}`, valor = pesos(c.mensual), f = fechaLarga(c.corte), d = c.corte ? -diasPara(c.corte, hoy) : 0
  const t = {
    vencido: `${hola}. La mensualidad de ${app} de ${c.nombre} por ${valor} venció el ${f}, hace ${d} días. Para que el servicio siga activo necesitamos recibir el pago.\n\n¿Qué día puedes hacerlo? Si tienes algún inconveniente, cuéntame y buscamos una solución.`,
    gracia: `${hola}. La mensualidad de ${app} por ${valor} venció el ${f}. Si ya pagaste, envíame el soporte, por favor. Si no, ¿puedes hacerlo hoy?`,
    hoy: `${hola}. Hoy es la fecha de pago de ${app}: ${valor}.`,
    pronto: `${hola}. Te recordamos que el ${f} es el pago de ${app}: ${valor}.`,
    dia: `${hola}. Tu próximo pago de ${app} es el ${f}, por ${valor}.`,
  }[n]
  return [t, pagoTexto, 'Gracias por confiar en nosotros.'].filter(Boolean).join('\n\n')
}
export const recordado = (c: ClienteApp, hoy: string): ClienteApp => ({ ...c, historial: anotar(c, 'Recordatorio de pago', hoy) })
export const ultimo = (c: ClienteApp, t: string) => c.historial?.findLast((h) => h.t === t)?.f

export interface Metricas { activos: number; interesados: number; mensual: number; nuevos: number; ventas: number; recaudado: number; vencido: number; bajas: number; aTiempo?: number }
/** Cifras de una app (o de todas) en un rango de fechas. */
export function metricas(clientes: ClienteApp[], pagos: PagoApp[], desde: string, hasta: string, hoy: string, gracia = 3): Metricas {
  const act = clientes.filter((c) => c.estado === 'activo'), l = pagos.filter((p) => p.confirmado && p.fecha >= desde && p.fecha <= hasta), n = l.filter((p) => p.clase === 'nuevo'), m = l.filter((p) => p.clase === 'mensualidad'), suma = (x: number[]) => r2(x.reduce((s, y) => s + y, 0))
  return { activos: act.length, interesados: clientes.filter((c) => c.estado === 'prospecto').length, mensual: suma(act.map((c) => c.mensual)), nuevos: n.length, ventas: suma(n.map((p) => p.valor)), recaudado: suma(l.map((p) => p.valor)),
    vencido: suma(act.filter((c) => c.corte && c.corte < hoy).map((c) => c.mensual)), bajas: clientes.filter((c) => c.estado === 'retirado').length, ...(m.length ? { aTiempo: Math.round(m.filter((p) => p.fecha <= sumarDias(p.corte, gracia)).length / m.length * 100) } : {}) }
}
