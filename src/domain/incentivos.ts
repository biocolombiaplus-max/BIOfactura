/** Bonos en efectivo por meta. Se miden en dinero nuevo recibido: así el bono siempre es una parte pequeña de lo que ya entró. */
import type { AppPropia, ClienteApp, Documento, Incentivos, PagoApp, Persona } from './types'
import { r2 } from './calculo'
import { basicoDe, comision, periodos, resumen, type Periodo } from './equipo'
import { fechaLarga, pesos, sumarDias } from './formato'

/** Valores que definió el dueño. El bono por vender varias apps queda en cero: se activa poniéndole valor. */
export const recomendado = (desde: string): Incentivos => ({ desde, activo: true,
  niveles: [{ nombre: 'Bronce', ventas: 3000000, bono: 100000 }, { nombre: 'Plata', ventas: 4000000, bono: 200000 }, { nombre: 'Oro', ventas: 6000000, bono: 350000 }],
  cartera: { pct: 90, minimo: 10, bono: 100000 }, apps: { cuantas: 3, bono: 0 } })

/** Condiciones que rigen un periodo. En la etapa inicial solo se paga el básico. */
export function vigente(p: Persona, per: Periodo): Incentivos | undefined {
  const x = per.inicial ? undefined : [...(p.incentivos ?? [])].sort((a, b) => a.desde.localeCompare(b.desde)).findLast((i) => i.desde <= per.hasta)
  return x?.activo ? x : undefined
}
/** Un cambio rige desde el periodo dado; lo anterior queda como estaba. */
export const conIncentivos = (p: Persona, x: Incentivos): Incentivos[] => [...(p.incentivos ?? []).filter((i) => i.desde < x.desde), x]

export interface Bono { id: 'meta' | 'cartera' | 'apps'; nombre: string; valor: number; detalle: string }
export interface Avance { inc: Incentivos; ventas: number; espera: number; nivel: number; falta: number; cartera: { aTiempo: number; total: number; cumple: boolean }; apps: { lista: string[]; cumple: boolean }; bonos: Bono[]; total: number }
type Datos = { pagos: PagoApp[]; clientesApp: ClienteApp[] }
export function avance(p: Persona, per: Periodo, o: Datos, hoy: string): Avance | undefined {
  const inc = vigente(p, per)
  if (!inc) return undefined
  const en = (f: string) => f >= per.desde && f <= per.hasta, niveles = [...inc.niveles].sort((a, b) => a.ventas - b.ventas)
  const nuevos = o.pagos.filter((x) => x.encargado === p.id && x.clase === 'nuevo' && en(x.fecha) && comision(x, p).pct > 0), suma = (l: PagoApp[]) => r2(l.reduce((s, x) => s + x.valor, 0))
  const ventas = suma(nuevos.filter((x) => x.confirmado)), espera = suma(nuevos.filter((x) => !x.confirmado)), nivel = niveles.findLastIndex((n) => ventas >= n.ventas), sig = niveles[nivel + 1]
  // Cada mensualidad cuenta una vez, en el periodo donde termina su plazo. Un cliente que no pagó también cuenta, aunque se suspenda o se retire.
  const plazo = (corte: string) => sumarDias(corte, p.gracia)
  const cobros = o.pagos.filter((x) => x.encargado === p.id && x.clase === 'mensualidad' && en(plazo(x.corte))), aTiempo = cobros.filter((x) => x.confirmado && x.fecha <= plazo(x.corte)).length
  const sinPagar = o.clientesApp.filter((c) => c.encargado === p.id && c.corte && ['activo', 'suspendido', 'retirado'].includes(c.estado) && en(plazo(c.corte)) && plazo(c.corte) < hoy).length
  const total = cobros.length + sinPagar, bien = total >= inc.cartera.minimo && aTiempo * 100 >= total * inc.cartera.pct, lista = [...new Set(nuevos.filter((x) => x.confirmado).map((x) => x.app))], varias = nivel >= 0 && lista.length >= inc.apps.cuantas
  const bonos = ([
    nivel >= 0 && { id: 'meta', nombre: `Bono por meta ${niveles[nivel].nombre}`, valor: niveles[nivel].bono, detalle: `Clientes nuevos por ${pesos(ventas)}. Meta: ${pesos(niveles[nivel].ventas)}.` },
    bien && { id: 'cartera', nombre: 'Bono por cartera al día', valor: inc.cartera.bono, detalle: `${aTiempo} de ${total} mensualidades pagadas a tiempo.` },
    varias && { id: 'apps', nombre: 'Bono por vender varias apps', valor: inc.apps.bono, detalle: `Clientes nuevos de ${lista.join(', ')}.` },
  ] as (Bono | false)[]).filter((b): b is Bono => !!b && b.valor > 0)
  return { inc: { ...inc, niveles }, ventas, espera, nivel, falta: sig ? r2(sig.ventas - ventas) : 0, cartera: { aTiempo, total, cumple: bien }, apps: { lista, cumple: varias }, bonos, total: r2(bonos.reduce((s, b) => s + b.valor, 0)) }
}

/** Lo que falta para completar el porcentaje mayor sobre la parte que pasó de la meta. Cada pago ya lleva su porcentaje normal. */
function adicional(p: Persona, per: Periodo, pagos: PagoApp[]) {
  const v = porVentas(p, r2(resumen(p, pagos, per.desde, per.hasta).lista.filter((c) => c.pago.confirmado && c.pago.clase === 'nuevo' && c.valor > 0).reduce((s, c) => s + c.pago.valor, 0))), valor = r2(v.comExtra - v.exceso * p.pctNuevo / 100)
  return valor > 0 ? [{ id: 'extra', nombre: `Comisión adicional: ${p.pctAlto} % sobre lo que pasó de ${pesos(p.metaAlta!)}`, valor, detalle: `${pesos(v.exceso)} de ventas nuevas pasaron la meta. Se suma el ${r2(p.pctAlto! - p.pctNuevo)} % que falta para completar el ${p.pctAlto} %.` }] : []
}

export interface PorPagar { clave: string; nombre: string; detalle: string; valor: number }
/** Bonos que se cobran en un periodo ya terminado, y la diferencia de los anteriores cuando un pago se confirmó tarde. Ninguno se cobra dos veces. */
export function bonosPorCobrar(p: Persona, per: Periodo, o: Datos & { documentos: Documento[] }, hoy: string): PorPagar[] {
  const cuentas = o.documentos.filter((d) => d.emisor === p.id && d.estado !== 'anulado' && d.periodo !== per.desde)
  return periodos(p, per.desde).filter((x) => (x.desde === per.desde ? per.hasta < hoy : cuentas.some((d) => d.periodo === x.desde && d.numero))).flatMap((x) => [...adicional(p, x, o.pagos), ...(avance(p, x, o, hoy)?.bonos ?? [])].flatMap((b) => {
    const clave = `bono:${x.desde}:${b.id}`, ya = r2(cuentas.flatMap((d) => d.lineas).filter((l) => l.productoId === clave).reduce((s, l) => s + l.precio, 0)), valor = r2(b.valor - ya)
    return valor > 0 ? [{ clave, valor, nombre: ya ? `${b.nombre}, diferencia` : b.nombre, detalle: `${b.detalle} Periodo del ${fechaLarga(x.desde)} al ${fechaLarga(x.hasta)}.` }] : []
  }))
}

type Tarifa = Pick<Persona, 'pctNuevo' | 'pctAlto' | 'metaAlta'>
/** Comisión por ventas nuevas: el porcentaje normal hasta la meta y el mayor solo sobre lo que pase. */
export function porVentas(p: Tarifa, ventas: number) {
  const tope = p.pctAlto && p.metaAlta && p.pctAlto > p.pctNuevo ? p.metaAlta : Infinity, base = Math.min(ventas, tope), exceso = r2(ventas - base)
  return { base, exceso, comBase: r2(base * p.pctNuevo / 100), comExtra: exceso ? r2(exceso * p.pctAlto! / 100) : 0 }
}
/** Mensualidades cobradas: en la fecha o antes, y después dentro del plazo. */
export interface Cobros { puntual: number; tarde: number }
export interface Ganancia { inicial?: boolean; basico: number; base: number; exceso: number; comBase: number; comExtra: number; cobros: Cobros; comRecaudo: number; bonos: number; bonoMeta: number; detalleBono: string; nombreMeta?: string; total: number; potencial: number }
/** La misma cuenta para lo real y para lo simulado. */
export function calcular(p: Persona, inc: Incentivos | undefined, ventas: number, cobros: Cobros = { puntual: 0, tarde: 0 }, basico = p.basico, otros = 0, detalle = ''): Ganancia {
  const v = porVentas(p, ventas), comRecaudo = r2(cobros.puntual * p.pctRecaudo / 100 + cobros.tarde * (p.pctTarde ?? 0) / 100), n = [...(inc?.niveles ?? [])].sort((a, b) => a.ventas - b.ventas).findLast((x) => ventas >= x.ventas), bonoMeta = n?.bono ?? 0, bonos = r2(bonoMeta + otros), total = r2(basico + v.comBase + v.comExtra + comRecaudo + bonos)
  return { basico, ...v, cobros, comRecaudo, bonos, bonoMeta, detalleBono: [n && `Meta ${n.nombre}`, detalle].filter(Boolean).join(', '), nombreMeta: n?.nombre, total, potencial: total }
}
/** Lo ganado en un periodo con los pagos confirmados, y a cuánto llegaría con los que faltan por confirmar. */
export function ganancias(p: Persona, per: Periodo, o: Datos, hoy: string): Ganancia {
  const basico = basicoDe(p, per)
  if (per.inicial) return { ...calcular({ ...p }, undefined, 0, undefined, basico), inicial: true }
  const l = resumen(p, o.pagos, per.desde, per.hasta).lista.filter((c) => c.valor > 0), suma = (clase: PagoApp['clase'], todos: boolean, tarde = false) => r2(l.filter((c) => c.pago.clase === clase && !!c.tarde === tarde && (todos || c.pago.confirmado)).reduce((s, c) => s + c.pago.valor, 0))
  const x = avance(p, per, o, hoy), extra = x?.bonos.filter((b) => b.id !== 'meta') ?? [], otros = extra.reduce((s, b) => s + b.valor, 0), det = extra.map((b) => b.nombre.replace('Bono por ', '')).join(', ')
  return { ...calcular(p, x?.inc, suma('nuevo', false), { puntual: suma('mensualidad', false), tarde: suma('mensualidad', false, true) }, basico, otros, det), potencial: calcular(p, x?.inc, suma('nuevo', true), { puntual: suma('mensualidad', true), tarde: suma('mensualidad', true, true) }, basico, otros).total }
}
/** Lo que cuesta cada nivel frente a lo que entra ese mes. */
export const simular = (p: Persona, inc: Incentivos) => [...inc.niveles, ...(p.pctAlto && p.metaAlta ? [{ nombre: `Más de ${pesos(p.metaAlta)}`, ventas: p.metaAlta + 1000000 }] : [])].map(({ nombre, ventas }) => {
  const g = calcular(p, inc, ventas)
  return { nombre, ventas, bono: g.bonos, comision: r2(g.comBase + g.comExtra), exceso: g.exceso, gana: g.total, queda: r2(ventas - g.total), pct: ventas ? Math.round(g.bonos / ventas * 1000) / 10 : 0 }
})
const USUAL: Record<string, number> = { socios: 80, ambulancias: 2, asesores: 5 }
/** Primer pago usual de una app: implementación y primer mes de un plan corriente. */
export function primerPago(a: AppPropia): number {
  const pl = a.planes[0]?.porUnidad ? a.planes[0] : a.planes[1] ?? a.planes[0]
  return pl ? pl.implementacion + pl.mensual * (pl.porUnidad ? USUAL[pl.porUnidad] ?? 1 : 1) : 0
}
/** Cuántos clientes de una app completan lo que falta. */
export const equivale = (falta: number, apps: AppPropia[]) => apps.map((app) => ({ app, valor: primerPago(app) })).filter((x) => x.valor > 0).map((x) => ({ app: x.app, n: Math.ceil(falta / x.valor) }))

/** Frase del contrato para la comisión del mes de más ventas. */
export const clausulaAlta = (p: Persona, letras: (n: number) => string) => (p.pctAlto && p.metaAlta ? `si los primeros pagos de clientes nuevos recibidos en un mismo periodo superan ${pesos(p.metaAlta)}, la parte que pase de esa suma paga una comisión del ${letras(p.pctAlto)} por ciento (${p.pctAlto}%). Hasta esa suma se mantiene la comisión por cliente nuevo.` : 'no se pacta un porcentaje mayor.')
const pct = (n: number) => `${n}%`
/** Texto de la cláusula de bonos del contrato. */
export const clausula = (inc: Incentivos | undefined, gracia = 8): string => !inc ? 'No se pactan bonos adicionales.' : [
  'Terminada la etapa inicial, EL CONTRATISTA recibe además estos bonos en dinero por los resultados de cada periodo:',
  ...inc.niveles.filter((n) => n.bono).map((n) => `- **Meta ${n.nombre}:** ${pesos(n.bono)} si los primeros pagos de clientes nuevos suman ${pesos(n.ventas)} o más.`),
  ...(inc.cartera.bono ? [`- **Cartera al día:** ${pesos(inc.cartera.bono)} si al menos el ${pct(inc.cartera.pct)} de las mensualidades del periodo se paga a más tardar ${gracia} días calendario después de su fecha de corte, con un mínimo de ${inc.cartera.minimo} mensualidades.`] : []),
  ...(inc.apps.bono ? [`- **Varias aplicaciones:** ${pesos(inc.apps.bono)} si, además de cumplir la primera meta, consigue clientes de ${inc.apps.cuantas} o más aplicaciones distintas.`] : []),
  `- De las metas se paga solo la más alta alcanzada.${inc.cartera.bono || inc.apps.bono ? ' Los demás bonos se suman a ella.' : ''}`,
  '- Cuentan únicamente los pagos recibidos y confirmados. Si un pago se devuelve al cliente, el bono se recalcula.',
  '- EL CONTRATANTE puede ajustar metas y bonos para periodos futuros con aviso previo. Los periodos terminados no cambian.'].join('\n')
