/** BioFutbol visto desde BIOfactura: sus clubes y pagos pasan a clientes y pagos de aquí, para el resumen y las comisiones. */
import type { AppPropia, ClienteApp, PagoApp } from './types'
import { r2 } from './calculo'
import { modeloDe } from './catalogoApps'

export const FUTBOL = 'https://biocolombiaplus-max.github.io/biofutbol-landing/admin/'
export const esFutbol = (a?: AppPropia) => !!a && modeloDe(a)?.marca === 'biofutbol'

/** Las fechas llegan en milisegundos. */
export interface PagoClub { fecha?: number; valor?: number; moneda?: string; por?: string; corte?: number }
export interface Club {
  id: string; clubNombre?: string; clubPais?: string; clubNit?: string; repNombre?: string; repTelefono?: string; repEmail?: string; estado?: string; accesoSuspendido?: boolean; proximoPago?: number; pagos?: PagoClub[]
  plan?: string; numSocios?: number; precioClub?: number; mensualidadPlan?: number; planNegociadoActivo?: boolean; deportistasPautados?: number; valorPorDeportista?: number
  comercial?: string; comercialDesde?: number; vendidoPor?: string
}
export interface Prospecto { id: string; clienteId?: string; telefono?: string; telefonoNuevo?: string; tipo?: string; etapa?: string; paso?: number; noEscribir?: boolean; creado?: number; cambio?: number; cerradoEl?: number; bloqueadoHasta?: number; proximo?: number }
type Precios = Record<string, { cop?: number; usd?: number }> | undefined

/** Cambia las fechas de Firestore por milisegundos, en cualquier nivel. */
export function sinFechas(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(sinFechas)
  if (!x || typeof x !== 'object') return x
  if (typeof (x as { toMillis?: unknown }).toMillis === 'function') return (x as { toMillis: () => number }).toMillis()
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sinFechas(v)]))
}
const ms = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || 0 : 0)
const dia = (v: unknown) => { const t = ms(v); return t ? new Date(t).toLocaleDateString('sv') : undefined }
const pagosDe = (c: Club) => (Array.isArray(c.pagos) ? c.pagos.filter((p) => ms(p.fecha) && Number(p.valor) > 0) : []).sort((a, b) => ms(a.fecha) - ms(b.fecha))
export const paga = (c: Club) => Array.isArray(c.pagos) && c.pagos.length > 0 && c.estado !== 'inactivo'

// Mismas cuentas que hace BioFutbol en js/plans.js.
const PLANES: Record<string, { hasta: number; cop: number; usd: number }> = { basico: { hasta: 100, cop: 79000, usd: 25 }, esencial: { hasta: 200, cop: 139000, usd: 45 }, avanzado: { hasta: 400, cop: 240000, usd: 70 }, premium: { hasta: 800, cop: 450000, usd: 130 }, personalizado: { hasta: Infinity, cop: 0, usd: 0 } }
const VIEJOS: Record<string, string> = { hasta100: 'basico', '101-200': 'esencial', '201-500': 'avanzado', mas1000: 'premium', intl_hasta50: 'basico', intl_51_100: 'basico', intl_101_200: 'esencial', intl_201_500: 'avanzado', intl_mas500: 'premium' }
/** Paga por deportista, con un acuerdo propio. */
const porDeportista = (c: Club) => c.planNegociadoActivo !== false && Number(c.deportistasPautados) > 0 && Number(c.valorPorDeportista) > 0
const planDe = (c: Club) => { const n = Number(c.numSocios) || 0; return c.plan && PLANES[c.plan] ? c.plan : n > 0 ? Object.keys(PLANES).find((x) => n <= PLANES[x].hasta)! : VIEJOS[c.plan ?? ''] }
/** Los campos de BioFutbol que hay que cambiar para que ese club pague `valor` cada mes. */
export function ponerMensualidad(c: Club, valor: number): Partial<Club> {
  if (porDeportista(c)) throw new Error('Este club paga por deportista. Cambia su acuerdo en BioFutbol.')
  const k = planDe(c)
  return !k || k === 'personalizado' ? { plan: 'personalizado', mensualidadPlan: valor } : { precioClub: valor }
}
export function mensualidad(c: Club, precios?: Precios): { valor: number; moneda: string } {
  const min = Number(c.deportistasPautados), uni = Number(c.valorPorDeportista), n = Number(c.numSocios) || 0
  if (porDeportista(c)) return { valor: Math.max(min, n) * uni, moneda: 'COP' }
  const k = planDe(c), enCop = !c.clubPais || c.clubPais === 'Colombia', m = enCop ? 'cop' : 'usd'
  const valor = k === 'personalizado' ? Number(c.mensualidadPlan) || 0 : Number(c.precioClub) || (k ? Number(precios?.[k]?.[m]) || PLANES[k][m] : 0)
  return { valor, moneda: enCop ? 'COP' : 'USD' }
}

/** Interesados abiertos y a cuántos toca escribirles ya. Sigue el mismo orden que el embudo de BioFutbol (js/embudo.js). */
const MENSAJES = { nuevo: 10, registrado: 7, volver: 6 }
export function embudo(docs: Prospecto[], clubes: Club[], ahora: number, deVentas = false): { abiertos: number; porEscribir: number } {
  const num = (t?: string) => String(t ?? '').replace(/\D/g, ''), porId = new Map(clubes.map((c) => [c.id, c])), porTel = new Map<string, Club>(), grupos = new Map<string, { club?: Club; docs: Prospecto[] }>()
  clubes.forEach((c) => { const t = num(c.repTelefono); if (t && (!porTel.has(t) || paga(c))) porTel.set(t, c) })
  const esCli = (d: Prospecto) => d.id.startsWith('cli_')
  docs.forEach((d) => {
    const suyo = esCli(d) ? d.id.slice(4) : d.clienteId, tel = num(d.telefono), c = suyo ? porId.get(suyo) : porTel.get(tel)
    if (suyo && !c && (deVentas || esCli(d))) return // de un club borrado, o que solo ve el propietario
    const k = c ? 'c' + c.id : tel ? 't' + tel : 'd' + d.id, g = grupos.get(k) ?? { club: c, docs: [] }
    g.docs.push(d); grupos.set(k, g)
  })
  clubes.forEach((c) => { if (!paga(c) && !grupos.has('c' + c.id)) grupos.set('c' + c.id, { club: c, docs: [] }) })
  let abiertos = 0, porEscribir = 0
  grupos.forEach(({ club: c, docs: l }) => {
    if (c && paga(c)) return
    const pide = l.filter((d) => !esCli(d)).sort((a, b) => ms(a.creado) - ms(b.creado))
    const d: Partial<Prospecto> = l.find(esCli) ?? l.filter((x) => x.etapa).sort((a, b) => ms(b.cambio) - ms(a.cambio))[0] ?? pide[0] ?? {}
    const tipo = !c ? 'nuevo' : c.pagos?.length ? 'volver' : 'registrado', otro = (d.tipo || 'nuevo') !== tipo
    let etapa = d.etapa || (c?.estado === 'inactivo' && tipo === 'registrado' ? 'perdido' : 'nuevo'), paso = otro ? 0 : Number(d.paso) || 0, no = !!d.noEscribir
    if (etapa === 'ganado') etapa = c ? 'nuevo' : 'perdido'
    if (otro && d.etapa === 'perdido') etapa = 'nuevo'
    const volvio = etapa === 'perdido' && ms(d.cerradoEl) > 0 && ms(pide.at(-1)?.creado) > ms(d.cerradoEl)
    if (volvio) { etapa = 'nuevo'; no = false; paso = 0 }
    if (etapa === 'perdido') return
    abiertos++
    if (!no && num(d.telefonoNuevo || c?.repTelefono || d.telefono) && paso < MENSAJES[tipo] && Math.max(ms(d.bloqueadoHasta), volvio ? 0 : ms(d.proximo)) <= ahora) porEscribir++
  })
  return { abiertos, porEscribir }
}

export interface Origen {
  app: AppPropia
  /** Cuenta de BioFutbol con la que se lee. Una persona de ventas solo trae los clubes que atiende. */
  uid: string; propietario: boolean
  /** Persona de aquí que corresponde a una cuenta de BioFutbol. */
  persona: (uid: string) => string | undefined
  precios?: Precios
  /** Pesos por una unidad de esa moneda; 0 si no se conoce. */
  cambio: (moneda: string) => number
}
export interface Cambios { clientes: ClienteApp[]; pagos: PagoApp[]; sobran: PagoApp[] }
const ultimos = (t?: string) => { const d = String(t ?? '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : '' }
const CLI = 'bf-', igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const distinto = <T extends object>(antes: T | undefined, x: T) => !antes || Object.keys(x).some((k) => !igual(x[k as keyof T], antes[k as keyof T]))

/** Lo que falta por crear, corregir o quitar aquí para quedar igual que BioFutbol. No toca lo confirmado ni a quién se le contó. */
export function conciliar(clubes: Club[], yaClientes: ClienteApp[], yaPagos: PagoApp[], o: Origen, ahora: string): Cambios {
  const r: Cambios = { clientes: [], pagos: [], sobran: [] }, vivos = new Set<string>(), leidos = new Set<string>()
  const enPesos = (v: number, m: string, antes?: { original?: { valor: number; moneda: string } }, previo?: number) => (m === 'COP' ? { valor: v, original: undefined } : { valor: antes?.original?.valor === v && antes.original.moneda === m && previo ? previo : r2(Math.round(v * o.cambio(m))), original: { valor: v, moneda: m } })
  for (const c of clubes) {
    if (!o.propietario && c.comercial !== o.uid) continue
    leidos.add(c.id)
    const l = pagosDe(c), tel = ultimos(c.repTelefono)
    // Si ya lo habían registrado a mano aquí, se enlaza ese mismo en vez de repetirlo.
    const antes = yaClientes.find((x) => x.enlazado === c.id) ?? (tel ? yaClientes.find((x) => !x.enlazado && x.appId === o.app.id && ultimos(x.telefono) === tel) : undefined), id = antes?.id ?? CLI + c.id
    if (!l.length && !antes) continue
    const quien = c.comercial ? o.persona(c.comercial) : undefined, m = mensualidad(c, o.precios), eq = enPesos(m.valor, m.moneda, antes, antes?.mensual)
    const cli: ClienteApp = { ...(antes ?? { id, creado: ahora, actualizado: ahora }), empresaId: o.app.empresaId, appId: o.app.id, enlazado: c.id, encargado: quien ?? (c.comercial || !antes?.enlazado ? antes?.encargado : undefined), nombre: c.clubNombre || 'Club sin nombre', contacto: c.repNombre || undefined, telefono: c.repTelefono || undefined, correo: c.repEmail || undefined,
      implementacion: 0, mensual: eq.valor, original: eq.original, corte: dia(c.proximoPago), estado: !l.length || c.estado === 'inactivo' ? 'retirado' : c.accesoSuspendido ? 'suspendido' : 'activo', captado: !!c.vendidoPor && c.vendidoPor === c.comercial }
    if (distinto(antes, cli)) r.clientes.push({ ...cli, actualizado: ahora })
    l.forEach((p, i) => {
      // Ningún plan vale menos de mil pesos: un pago así son dólares guardados sin su moneda.
      const dicha = p.moneda || 'COP', mon = dicha === 'COP' && Number(p.valor) < 1000 ? 'USD' : dicha, fecha = dia(p.fecha)!, pid = `${CLI}${c.id}-${ms(p.fecha)}-${dicha}${Number(p.valor)}`
      const y = yaPagos.find((x) => x.id === pid) ?? yaPagos.find((x) => !x.enlazado && x.clienteId === id && x.fecha === fecha && mon === 'COP' && x.valor === Number(p.valor))
      vivos.add(y?.id ?? pid)
      const nuevo = i === 0 && cli.captado, deVentas = !!c.comercial && (nuevo || (!!c.comercialDesde && fecha >= dia(c.comercialDesde)!)), suyo = deVentas ? quien : undefined, porDueno = !!p.por && p.por !== c.comercial && o.propietario && !o.persona(p.por)
      const errado = !!y && mon !== dicha && !y.original && y.valor === Number(p.valor) // se copió como pesos
      // Confirmado o ya contado a alguien: queda como está.
      if (y?.confirmado && !errado && (y.encargado || !suyo)) return
      if (!o.propietario && !suyo) return
      const e = enPesos(Number(p.valor), mon, y, errado ? undefined : y?.valor)
      const x: PagoApp = { ...(y ?? { id: pid, creado: ahora, actualizado: ahora }), empresaId: o.app.empresaId, enlazado: c.id, encargado: y?.encargado || suyo, clienteId: id, cliente: cli.nombre, app: o.app.nombre, clase: nuevo ? 'nuevo' : 'mensualidad', valor: e.valor, original: e.original, fecha, corte: dia(p.corte) ?? fecha,
        confirmado: (!!y?.confirmado && !errado) || (mon === 'COP' && o.propietario && (porDueno || !deVentas)) }
      if (distinto(y, x)) r.pagos.push({ ...x, actualizado: ahora })
    })
  }
  // Un pago que borraron en BioFutbol se quita aquí solo si nadie lo había confirmado.
  r.sobran = yaPagos.filter((p) => p.enlazado && !p.confirmado && leidos.has(p.enlazado) && !vivos.has(p.id))
  return r
}
