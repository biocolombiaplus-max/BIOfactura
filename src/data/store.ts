/**
 * Datos de la app, con copia en memoria para la interfaz.
 * Con Firebase configurado viven en la nube (`nube.ts`); sin él, en este navegador (IndexedDB).
 */
import { ordenar } from '../domain/catalogoApps'
import { useSyncExternalStore } from 'react'
import type { Actividad, AppPropia, ClienteApp, Documento, Empresa, PagoApp, Persona, Producto, Tercero } from '../domain/types'
import { bloqueado, numeracionInicial, siguienteNumero } from '../domain/documentos'
import { empresaPublica, productoPublico } from '../domain/equipo'
import { empresaLocal } from './empresa'
import { crearDemo } from './demo'
import { configNube } from './nube.config'

export interface Tablas { empresas: Empresa; terceros: Tercero; productos: Producto; documentos: Documento; personas: Persona; apps: AppPropia; clientesApp: ClienteApp; pagos: PagoApp; actividades: Actividad }
export type Tabla = keyof Tablas
const BASICAS: Tabla[] = ['empresas', 'terceros', 'productos', 'documentos'], TABLAS: Tabla[] = [...BASICAS, 'personas', 'apps', 'clientesApp', 'pagos', 'actividades']
export type Respaldo = { [K in Tabla]: Tablas[K][] }
const vacio = (): Respaldo => Object.fromEntries(TABLAS.map((t) => [t, []])) as unknown as Respaldo
/** `miembro`: persona del equipo que ingresó. `vista`: el dueño mira el módulo de esa persona. `usuario`: sin definir mientras se consulta, `null` si nadie ha ingresado. `enEquipo`: datos de este navegador que aún no están en la cuenta. */
type Mem = Respaldo & { empresaId: string; listo: boolean; error?: string; usuario?: string | null; pendiente: boolean; enEquipo?: Respaldo; miembro?: string; vista?: string; sinAcceso?: boolean; reglasViejas?: boolean }

export const hayNube = !!configNube
// La condición sobre MODE deja a Firebase fuera del archivo portable.
const cargarNube = () => (import.meta.env.MODE === 'portable' ? Promise.reject<typeof import('./nube')>(new Error('Versión sin nube')) : import('./nube'))
let modulo: ReturnType<typeof cargarNube> | undefined
export const nube = () => (modulo ??= cargarNube())

let mem: Mem = { ...vacio(), empresaId: '', listo: false, pendiente: false }
const oyentes = new Set<() => void>()
const publicar = (m: Partial<Mem>) => { mem = { ...mem, ...m }; oyentes.forEach((f) => f()) }
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('biofactura') : undefined
if (canal && !hayNube) canal.onmessage = () => void cargar()

const abierta = () => new Promise<IDBDatabase>((ok, mal) => {
  const r = indexedDB.open('biofactura', 2)
  r.onupgradeneeded = () => TABLAS.filter((t) => !r.result.objectStoreNames.contains(t)).forEach((t) => r.result.createObjectStore(t, { keyPath: 'id' }))
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); bd = undefined }; ok(r.result) }; r.onerror = () => mal(r.error)
})
let bd: Promise<IDBDatabase> | undefined
const db = () => (bd ??= abierta())
async function tx(op: (s: (t: Tabla) => IDBObjectStore) => void) {
  const x = (await db()).transaction(TABLAS, 'readwrite')
  op((t) => x.objectStore(t))
  await new Promise<void>((ok, mal) => { x.oncomplete = () => ok(); x.onerror = x.onabort = () => mal(x.error) })
}
const fallo = (e: unknown) => publicar({ error: `No se pudo guardar en este dispositivo: ${e instanceof Error ? e.message : e}. Descarga un respaldo ahora.` })

const falloNube = (e: unknown) => publicar({ error: e instanceof Error ? e.message : String(e) })

async function leerEquipo(): Promise<Respaldo> {
  const x = (await db()).transaction(TABLAS)
  const l = await Promise.all(TABLAS.map((t) => new Promise<unknown[]>((ok, mal) => { const r = x.objectStore(t).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error) })))
  return Object.fromEntries(TABLAS.map((t, i) => [t, l[i]])) as unknown as Respaldo
}

let iniciada = false
async function cargarDeNube() {
  if (iniciada) return
  iniciada = true
  try {
    (await nube()).iniciar({
      usuario: (usuario, miembro) => publicar({ usuario, miembro }),
      sinAcceso: () => publicar({ sinAcceso: true }),
      reglasViejas: () => { if (!mem.reglasViejas) publicar({ reglasViejas: true }) },
      cambios: (t, ponen, quitan) => {
        const nuevos = new Map(ponen.map((x) => [x.id, x])), lista = mem[t] as { id: string }[], ya = new Set(lista.map((x) => x.id))
        publicar({ [t]: [...lista.filter((x) => !quitan.includes(x.id)).map((x) => nuevos.get(x.id) ?? x), ...ponen.filter((x) => !ya.has(x.id))] } as Partial<Mem>)
        if (t === 'empresas' && !mem.empresas.some((e) => e.id === mem.empresaId)) publicar({ empresaId: mem.empresas.find((e) => e.id === localStorage.getItem('empresaId'))?.id ?? mem.empresas[0]?.id ?? '' })
        if (t === 'empresas' || t === 'productos' || t === 'personas') vitrina()
      },
      listo: () => { if (!mem.listo) { publicar({ listo: true }); if (!mem.miembro) void buscarEnEquipo(); vitrina() } },
      pendiente: (pendiente) => { if (pendiente !== mem.pendiente) publicar({ pendiente }) },
      error: (error) => publicar({ error }),
    })
  } catch (e) { iniciada = false; modulo = undefined; publicar({ error: `No se pudo abrir la nube: ${e instanceof Error ? e.message : e}` }) }
}
let espera: ReturnType<typeof setTimeout> | undefined
/** El equipo recibe una copia de la empresa y del catálogo, sin costos ni datos reservados. */
function vitrina() {
  if (!hayNube) return
  clearTimeout(espera)
  espera = setTimeout(() => {
    const con = new Set(mem.personas.filter((p) => p.uid).map((p) => p.empresaId))
    if (!mem.listo || mem.miembro || mem.reglasViejas || !con.size) return
    nube().then((n) => n.publicarVitrina([...mem.empresas.filter((e) => con.has(e.id)).map((e) => ({ id: 'e-' + e.id, clase: 'e' as const, dato: empresaPublica(e) })), ...mem.productos.filter((p) => con.has(p.empresaId)).map((p) => ({ id: 'p-' + p.id, clase: 'p' as const, dato: productoPublico(p) }))])).catch(falloNube)
  }, 1200)
}
/** Datos creados en este navegador antes de tener cuenta. Se ofrecen una sola vez. */
async function buscarEnEquipo() {
  if (localStorage.getItem('enLaNube')) return
  const r = await leerEquipo().catch(() => undefined)
  const real = r && sinEjemplo(r)
  if (real?.empresas.length) publicar({ enEquipo: real })
}
const sinEjemplo = (r: Respaldo): Respaldo => Object.fromEntries(TABLAS.map((t) => [t, ((r[t] ?? []) as { id: string; empresaId?: string }[]).filter((x) => (t === 'empresas' ? x.id : x.empresaId) !== 'demo')])) as unknown as Respaldo
export async function subirEquipo() {
  if (!mem.enEquipo) return
  // Lo que ya está en la cuenta es más reciente: solo se agrega lo que falta.
  const falta = Object.fromEntries(TABLAS.map((t) => [t, (mem.enEquipo![t] as { id: string }[]).filter((x) => !(mem[t] as { id: string }[]).some((y) => y.id === x.id))])) as unknown as Respaldo
  await subirRespaldo(falta)
  descartarEquipo()
}
export const descartarEquipo = () => { localStorage.setItem('enLaNube', '1'); publicar({ enEquipo: undefined }) }
const subirRespaldo = async (r: Respaldo) => (await nube()).subir(TABLAS.flatMap((t) => (r[t] as { id: string }[]).map((x): [Tabla, { id: string }] => [t, x])))

export async function cargar() {
  if (hayNube) return cargarDeNube()
  try {
    const leido = await leerEquipo(), { empresas } = leido
    const local = empresaLocal()
    if (!empresas.length && local) { empresas.push(local); await tx((s) => s('empresas').put(local)) }
    // Una empresa ya guardada recibe del archivo local solo lo que nunca ha configurado. `null` = lo quitó el usuario.
    const vieja = local && empresas.find((e) => e.id === local.id)
    if (vieja) {
      const nuevo: Partial<Empresa> = {}
      if (local.cuentas && vieja.cuentas === undefined) { nuevo.cuentas = local.cuentas; nuevo.notaPago = local.notaPago }
      if (local.firma && vieja.firma === undefined) nuevo.firma = local.firma
      if (Object.keys(nuevo).length) { Object.assign(vieja, nuevo); await tx((s) => s('empresas').put(vieja)) }
    }
    const guardada = mem.empresaId || localStorage.getItem('empresaId')
    publicar({ ...leido, listo: true, empresaId: empresas.find((e) => e.id === guardada)?.id ?? empresas[0]?.id ?? '' })
    void navigator.storage?.persist?.()
  } catch (e) { publicar({ listo: true, error: `Este navegador no permite guardar datos (${e instanceof Error ? e.message : e}). No uses el modo incógnito.` }) }
}

const poner = <T extends { id: string }>(l: T[], x: T) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x])
/** Persona cuyo módulo está abierto: la que ingresó, o la que el dueño está mirando. */
const yoId = () => mem.miembro ?? mem.vista
export const mirarComo = (vista?: string) => publicar({ vista })
export function guardar<K extends Tabla>(t: K, reg: Tablas[K]) {
  const yo = mem.personas.find((p) => p.id === yoId())
  const sello = yo && ['terceros', 'documentos', 'clientesApp', 'pagos', 'actividades'].includes(t) && !(reg as Documento).encargado ? { encargado: yo.id, ...(t === 'documentos' ? { elaboradoPor: yo.nombre } : {}) } : {}
  const x = { ...reg, ...sello, actualizado: new Date().toISOString() } as Tablas[K], antes = (mem[t] as Tablas[K][]).find((y) => y.id === x.id)
  publicar({ [t]: poner(mem[t] as { id: string }[], x) } as Partial<Mem>)
  if (hayNube) nube().then((n) => n.escribir(t, x, antes)).then(() => { if (t === 'empresas' || t === 'productos' || t === 'personas') vitrina() }).catch(falloNube)
  else tx((s) => s(t).put(x)).then(() => canal?.postMessage(1), fallo)
  return x
}
export function borrar(t: Exclude<Tabla, 'empresas'>, id: string) {
  if (t === 'documentos') { const d = mem.documentos.find((y) => y.id === id); if (d && bloqueado(d)) throw new Error('Un documento fiscal emitido no se puede borrar.') }
  publicar({ [t]: (mem[t] as { id: string }[]).filter((y) => y.id !== id) } as Partial<Mem>)
  if (hayNube) nube().then((n) => n.eliminar(t, id)).catch(falloNube)
  else tx((s) => s(t).delete(id)).then(() => canal?.postMessage(1), fallo)
}
/** Asigna número y congela los datos de emisor y tercero. Documento y consecutivo se guardan juntos. */
export async function emitir(d: Documento): Promise<Documento> {
  const de = mem.personas.find((p) => p.id === (d.encargado ?? yoId()))
  if (de) return emitirDe({ ...d, encargado: de.id, elaboradoPor: d.elaboradoPor ?? de.nombre }, de)
  const ahora = new Date(), terceroSnap = mem.terceros.find((t) => t.id === d.terceroId), propia = mem.empresas.find((x) => x.id === d.empresaId)!
  const armar = (e: Empresa) => {
    const n = d.numero ? undefined : siguienteNumero(e, d.tipo), r = d.tipo === 'factura' && n ? e.dian.resolucion : undefined
    if (r?.numero && n!.consecutivo > r.hasta) throw new Error('Se agotó el rango de numeración de la resolución DIAN.')
    const doc: Documento = { ...d, estado: 'emitido', numero: d.numero ?? n!.numero, consecutivo: d.consecutivo ?? n?.consecutivo, hora: d.hora ?? ahora.toTimeString().slice(0, 8), actualizado: ahora.toISOString(), empresaSnap: e, terceroSnap }
    return { doc, numerado: n }
  }
  if (hayNube) {
    const doc = await (await nube()).emitir(d, (servidor) => armar({ ...propia, numeracion: servidor.numeracion, dian: servidor.dian }))
    publicar({ documentos: poner(mem.documentos, doc) })
    return doc
  }
  const { doc, numerado: n } = armar(propia)
  await tx((s) => { s('documentos').put(doc); if (n) s('empresas').put(n.empresa) })
  publicar({ documentos: poner(mem.documentos, doc), ...(n ? { empresas: poner(mem.empresas, n.empresa) } : {}) })
  canal?.postMessage(1)
  return doc
}
/** Documentos del equipo: consecutivo propio (COT-XX-0001) y solo los datos públicos de la empresa. */
async function emitirDe(d: Documento, de: Persona): Promise<Documento> {
  const ahora = new Date()
  const armar = (n: number): Documento => ({ ...d, estado: 'emitido', numero: d.numero ?? `${numeracionInicial()[d.tipo].prefijo}-${de.serie}-${String(n).padStart(4, '0')}`, consecutivo: d.consecutivo ?? n, hora: d.hora ?? ahora.toTimeString().slice(0, 8), actualizado: ahora.toISOString(),
    ...(d.emisor || d.firmado ? {} : { empresaSnap: empresaPublica(mem.empresas.find((x) => x.id === d.empresaId)!), terceroSnap: mem.terceros.find((t) => t.id === d.terceroId) }) })
  const doc = hayNube ? await (await nube()).emitirSerie(d, de.id, armar) : armar(Math.max(0, ...mem.documentos.filter((x) => x.encargado === de.id && x.tipo === d.tipo).map((x) => x.consecutivo ?? 0)) + 1)
  if (!hayNube) { await tx((s) => { s('documentos').put(doc) }); canal?.postMessage(1) }
  publicar({ documentos: poner(mem.documentos, doc) })
  return doc
}
export const elegirEmpresa = (id: string) => { localStorage.setItem('empresaId', id); publicar({ empresaId: id }) }
export async function abrirDemo() {
  if (!mem.empresas.some((e) => e.id === 'demo')) {
    const d = crearDemo()
    await tx((s) => { s('empresas').put(d.empresa); d.terceros.forEach((x) => s('terceros').put(x)); d.productos.forEach((x) => s('productos').put(x)); d.documentos.forEach((x) => s('documentos').put(x)) })
    await cargar()
  }
  elegirEmpresa('demo')
}

export const exportar = () => JSON.stringify({ app: 'biofactura', version: 1, fecha: new Date().toISOString(), ...Object.fromEntries(TABLAS.map((t) => [t, mem[t]])) })
/** Restaura un respaldo: agrega o actualiza registros, sin borrar los que ya existen. */
export async function importar(texto: string) {
  const j = JSON.parse(texto)
  if (j?.app === 'biofactura') TABLAS.forEach((t) => { if (!BASICAS.includes(t)) j[t] ??= [] })
  if (j?.app !== 'biofactura' || !TABLAS.every((t) => Array.isArray(j[t]) && j[t].every((r: { id?: unknown }) => typeof r?.id === 'string'))) throw new Error('El archivo no es un respaldo de BIOfactura.')
  const r = conciliar(hayNube ? sinEjemplo(j) : j, mem)
  if (hayNube) return subirRespaldo(r)
  await tx((s) => TABLAS.forEach((t) => r[t].forEach((x) => s(t).put(x))))
  await cargar()
}
/** Un respaldo viejo no retrocede la numeración ni toca facturas o números ya emitidos. */
export function conciliar(r: Respaldo, hoy: Respaldo): Respaldo {
  return { ...r,
    empresas: r.empresas.map((e) => {
      const v = hoy.empresas.find((x) => x.id === e.id)
      return v ? { ...e, numeracion: Object.fromEntries(Object.entries(e.numeracion).map(([k, n]) => [k, { ...n, siguiente: Math.max(n.siguiente, v.numeracion[k as Documento['tipo']]?.siguiente ?? 1) }])) as Empresa['numeracion'] } : e
    }),
    documentos: r.documentos.filter((d) => { const v = hoy.documentos.find((x) => x.id === d.id); return !v || (!bloqueado(v) && (!v.numero || v.numero === d.numero)) }),
  }
}
export const cerrarError = () => publicar({ error: undefined })
export const leer = () => mem

export function useDatos() {
  const m = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => mem)
  const id = m.miembro ?? m.vista, yo = id ? m.personas.find((p) => p.id === id) : undefined, empresa = m.empresas.find((e) => e.id === m.empresaId)
  const mio = <T extends { empresaId: string }>(l: T[]) => l.filter((x) => x.empresaId === m.empresaId)
  // En el módulo de una persona solo aparece lo que tiene a su cargo, también cuando el dueño lo está mirando.
  const suyo = <T extends { empresaId: string; encargado?: string }>(l: T[]) => (id ? mio(l).filter((x) => x.encargado === id) : mio(l))
  return { ...m, yo, empresa: id && empresa ? empresaPublica(empresa) : empresa, terceros: suyo(m.terceros), productos: id ? mio(m.productos).map(productoPublico) : mio(m.productos), documentos: suyo(m.documentos), personas: mio(m.personas), apps: ordenar(mio(m.apps)), clientesApp: suyo(m.clientesApp), pagos: suyo(m.pagos), actividades: suyo(m.actividades) }
}
