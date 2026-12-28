/**
 * Datos en el navegador (IndexedDB), con copia en memoria para la interfaz.
 * Toda la app pasa por `guardar`, `borrar` y `useDatos`: al llegar el servidor solo cambia este archivo.
 */
import { useSyncExternalStore } from 'react'
import type { Documento, Empresa, Producto, Tercero } from '../domain/types'
import { bloqueado, siguienteNumero } from '../domain/documentos'
import { empresaLocal } from './empresa'
import { crearDemo } from './demo'

export interface Tablas { empresas: Empresa; terceros: Tercero; productos: Producto; documentos: Documento }
export type Tabla = keyof Tablas
const TABLAS: Tabla[] = ['empresas', 'terceros', 'productos', 'documentos']
type Mem = { [K in Tabla]: Tablas[K][] } & { empresaId: string; listo: boolean; error?: string }

let mem: Mem = { empresas: [], terceros: [], productos: [], documentos: [], empresaId: '', listo: false }
const oyentes = new Set<() => void>()
const publicar = (m: Partial<Mem>) => { mem = { ...mem, ...m }; oyentes.forEach((f) => f()) }
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('biofactura') : undefined
if (canal) canal.onmessage = () => void cargar()

const abierta = () => new Promise<IDBDatabase>((ok, mal) => {
  const r = indexedDB.open('biofactura', 1)
  r.onupgradeneeded = () => TABLAS.forEach((t) => r.result.createObjectStore(t, { keyPath: 'id' }))
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error)
})
let bd: Promise<IDBDatabase> | undefined
const db = () => (bd ??= abierta())
async function tx(op: (s: (t: Tabla) => IDBObjectStore) => void) {
  const x = (await db()).transaction(TABLAS, 'readwrite')
  op((t) => x.objectStore(t))
  await new Promise<void>((ok, mal) => { x.oncomplete = () => ok(); x.onerror = x.onabort = () => mal(x.error) })
}
const fallo = (e: unknown) => publicar({ error: `No se pudo guardar en este dispositivo: ${e instanceof Error ? e.message : e}. Descarga un respaldo ahora.` })

export async function cargar() {
  try {
    const x = (await db()).transaction(TABLAS)
    const [empresas, terceros, productos, documentos] = await Promise.all(TABLAS.map((t) => new Promise<unknown[]>((ok, mal) => { const r = x.objectStore(t).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error) }))) as [Empresa[], Tercero[], Producto[], Documento[]]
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
    publicar({ empresas, terceros, productos, documentos, listo: true, empresaId: empresas.find((e) => e.id === guardada)?.id ?? empresas[0]?.id ?? '' })
    void navigator.storage?.persist?.()
  } catch (e) { publicar({ listo: true, error: `Este navegador no permite guardar datos (${e instanceof Error ? e.message : e}). No uses el modo incógnito.` }) }
}

const poner = <T extends { id: string }>(l: T[], x: T) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x])
export function guardar<K extends Tabla>(t: K, reg: Tablas[K]) {
  const x = { ...reg, actualizado: new Date().toISOString() } as Tablas[K]
  publicar({ [t]: poner(mem[t] as { id: string }[], x) } as Partial<Mem>)
  tx((s) => s(t).put(x)).then(() => canal?.postMessage(1), fallo)
  return x
}
export function borrar(t: Exclude<Tabla, 'empresas'>, id: string) {
  if (t === 'documentos') { const d = mem.documentos.find((y) => y.id === id); if (d && bloqueado(d)) throw new Error('Un documento fiscal emitido no se puede borrar.') }
  publicar({ [t]: (mem[t] as { id: string }[]).filter((y) => y.id !== id) } as Partial<Mem>)
  tx((s) => s(t).delete(id)).then(() => canal?.postMessage(1), fallo)
}
/** Asigna número y congela los datos de emisor y tercero. Documento y consecutivo se guardan juntos. */
export async function emitir(d: Documento): Promise<Documento> {
  const e = mem.empresas.find((x) => x.id === d.empresaId)!
  const n = d.numero ? undefined : siguienteNumero(e, d.tipo), ahora = new Date()
  const doc: Documento = { ...d, estado: 'emitido', numero: d.numero ?? n!.numero, consecutivo: d.consecutivo ?? n?.consecutivo, hora: d.hora ?? ahora.toTimeString().slice(0, 8), actualizado: ahora.toISOString(), empresaSnap: e, terceroSnap: mem.terceros.find((t) => t.id === d.terceroId) }
  await tx((s) => { s('documentos').put(doc); if (n) s('empresas').put(n.empresa) })
  publicar({ documentos: poner(mem.documentos, doc), ...(n ? { empresas: poner(mem.empresas, n.empresa) } : {}) })
  canal?.postMessage(1)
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
  if (j?.app !== 'biofactura' || !TABLAS.every((t) => Array.isArray(j[t]) && j[t].every((r: { id?: unknown }) => typeof r?.id === 'string'))) throw new Error('El archivo no es un respaldo de BIOfactura.')
  await tx((s) => TABLAS.forEach((t) => j[t].forEach((r: unknown) => s(t).put(r))))
  await cargar()
}
export const cerrarError = () => publicar({ error: undefined })
export const leer = () => mem

export function useDatos() {
  const m = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => mem)
  const mio = <T extends { empresaId: string }>(l: T[]) => l.filter((x) => x.empresaId === m.empresaId)
  return { ...m, empresa: m.empresas.find((e) => e.id === m.empresaId), terceros: mio(m.terceros), productos: mio(m.productos), documentos: mio(m.documentos) }
}
