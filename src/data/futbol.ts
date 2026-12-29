/** Enlace con BioFutbol: la sesión, el resumen que se ve aquí y la copia de clubes y pagos para las comisiones. */
import { useEffect, useSyncExternalStore } from 'react'
import { conciliar, embudo, esFutbol, FUTBOL, paga, type Club } from '../domain/futbol'
import { hoy } from '../domain/formato'
import { hayNube, leer as leerDatos, nube, useDatos } from './store'

export interface Resumen { clubes: number; vencidos: number; porEscribir: number; abiertos: number }
/** `estado`: sin definir mientras se consulta. */
interface Futbol { estado?: 'conectado' | 'sin'; correo?: string; propietario?: boolean; resumen?: Resumen; error?: string; ocupado?: boolean; leido?: string; equipo?: { id: string; correo?: string; activo?: boolean }[] }
let mem: Futbol = {}, uid = '', ultima = 0
const oyentes = new Set<() => void>(), publicar = (x: Partial<Futbol>) => { mem = { ...mem, ...x }; oyentes.forEach((f) => f()) }
const sdk = () => (import.meta.env.MODE === 'portable' ? Promise.reject<typeof import('./futbolNube')>(new Error('Versión sin nube')) : import('./futbolNube'))
let listo: Awaited<ReturnType<typeof sdk>> | undefined
/** Lo que la persona acaba de escribir para entrar: si en BioFutbol usa lo mismo, queda conectada sin repetirlo. No se guarda en ninguna parte. */
let ingreso: [string, string] | undefined
export const recordarIngreso = (correo: string, clave: string) => { ingreso = [correo, clave] }

export const appFutbol = () => { const m = leerDatos(); return m.apps.find((a) => a.empresaId === m.empresaId && esFutbol(a)) ?? m.apps.find(esFutbol) }
let iniciada = false
async function iniciar() {
  if (iniciada) return
  iniciada = true
  try {
    listo = await sdk()
    let c = await listo.reanudar().catch((e) => { publicar({ error: (e as Error).message }); return undefined })
    if (!c) c = await conPase()
    if (!c && ingreso) c = await listo.entrar(...ingreso).catch(() => undefined)
    ingreso = undefined
    if (!c) return publicar({ estado: 'sin' })
    await aceptar(c)
  } catch (e) { iniciada = false; publicar({ estado: 'sin', error: (e as Error).message }) }
}
/** Una persona del equipo entra sola, con el pase que le dejó el dueño. */
const conPase = async () => {
  if (!leerDatos().miembro) return undefined
  const p = await (await nube()).leerPase().catch(() => undefined)
  return p && listo!.entrar(p.correo, p.clave).catch(() => undefined)
}
let probado = 0
/** Ya estaba adentro cuando le dieron el acceso: al volver a la pestaña queda conectada. */
async function reintentar() {
  if (!listo || mem.estado !== 'sin' || !navigator.onLine || Date.now() - probado < 15000) return
  probado = Date.now()
  try { const c = await conPase(); if (c) await aceptar(c) } catch (e) { publicar({ error: (e as Error).message }) }
}
async function aceptar(c: { uid: string; correo: string; propietario: boolean }) {
  // La empresa se conecta con la cuenta del propietario: es la que puede dar accesos y confirmar pagos.
  if (!leerDatos().miembro && !c.propietario) { await listo!.cerrar(); throw new Error('Esa cuenta es de ventas. Conecta la tuya, la del superadministrador de BioFutbol.') }
  uid = c.uid; publicar({ estado: 'conectado', correo: c.correo, propietario: c.propietario, error: undefined })
  await actualizar(true)
}
export async function conectar(correo: string, clave: string) { listo ??= await sdk(); await aceptar(await listo.entrar(correo, clave)) }
export async function desconectar() { await listo?.cerrar(); uid = ''; publicar({ estado: 'sin', correo: undefined, propietario: undefined, resumen: undefined, equipo: undefined, error: undefined }) }

/** Dólar oficial del día (datos.gov.co), para los clubes que pagan en dólares. */
async function dolar(): Promise<number> {
  const k = 'trm:' + hoy(), ya = Number(localStorage.getItem(k)); if (ya) return ya
  try {
    const [x] = await (await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC', { signal: AbortSignal.timeout(8000) })).json() as { valor: string }[], v = Number(x.valor)
    if (v > 0) { Object.keys(localStorage).filter((y) => y.startsWith('trm:')).forEach((y) => localStorage.removeItem(y)); localStorage.setItem(k, String(v)); return v }
  } catch { /* sin conexión: el valor en pesos se escribe al confirmar */ }
  return 0
}

let trabajando = false
/** Lee BioFutbol y pone al día la copia de aquí. Al volver a la pestaña se repite si pasó más de medio minuto. */
export async function actualizar(ya = false) {
  if (!listo || mem.estado !== 'conectado' || trabajando || !navigator.onLine || (!ya && Date.now() - ultima < 30000)) return
  trabajando = true; publicar({ ocupado: true })
  try {
    const d = await listo.leer(!!mem.propietario), m = leerDatos(), pagan = d.clubes.filter(paga), h = new Date().setHours(0, 0, 0, 0)
    publicar({ resumen: { clubes: pagan.length, vencidos: pagan.filter((c) => c.proximoPago && c.proximoPago < h).length, ...embudo(d.prospectos, d.clubes, Date.now(), !mem.propietario) }, equipo: d.equipo, leido: new Date().toTimeString().slice(0, 5), error: undefined })
    ultima = Date.now()
    await copiar(d, m)
  } catch (e) { publicar({ error: (e as Error).message }) } finally { trabajando = false; publicar({ ocupado: false }) }
}
async function copiar(d: { clubes: Club[]; precios?: Record<string, { cop?: number; usd?: number }>; equipo: { id: string; correo?: string }[] }, m: ReturnType<typeof leerDatos>) {
  const app = appFutbol()
  if (!app || !hayNube) return
  const igual = (a?: string, b?: string) => !!a && a.trim().toLowerCase() === b?.trim().toLowerCase()
  const persona = (u: string) => (m.miembro ? (u === uid ? m.miembro : undefined) : (m.personas.find((p) => p.futbolUid === u) ?? m.personas.find((p) => igual(p.correoAcceso || p.correo, d.equipo.find((x) => x.id === u)?.correo)))?.id)
  const usd = d.clubes.some((c) => (c.clubPais && c.clubPais !== 'Colombia') || c.pagos?.some((p) => p.moneda === 'USD')) ? await dolar() : 0
  const r = conciliar(d.clubes, m.clientesApp, m.pagos, { app, uid, propietario: !!mem.propietario, persona, precios: d.precios, cambio: (x) => (x === 'USD' ? usd : 0) }, new Date().toISOString()), n = await nube()
  const de = <T extends { id: string }>(l: T[], x: T) => l.find((y) => y.id === x.id)
  // Primero los clientes: cada pago apunta al suyo. Si algo no pasa, se reintenta en la próxima lectura.
  await Promise.allSettled(r.clientes.map((x) => n.enlazar('clientesApp', x, de(m.clientesApp, x))))
  await Promise.allSettled([...r.pagos.map((x) => n.enlazar('pagos', x, de(m.pagos, x))), ...r.sobran.map((x) => n.eliminar('pagos', x.id))])
}

/** Abre BioFutbol en la página pedida, con la sesión ya puesta. */
export function abrirFutbol(ir = 'index.html') {
  const u = mem.estado === 'conectado' && listo ? listo.enlace(ir) : FUTBOL + 'login.html'
  ultima = 0
  const w = window.open(u, 'biofutbol')
  if (w) w.opener = null; else location.href = u
}
/**
 * Le da a una persona su entrada a BioFutbol sin otra clave que recordar. El pase se guarda antes de crear la cuenta:
 * si algo falla a mitad de camino, repetir usa la misma clave. `suya` es la que ya usa allá, si tenía cuenta.
 */
export async function crearAccesoFutbol(p: { uid: string; nombre: string; correo: string; telefono: string }, suya?: string) {
  if (!listo) throw new Error('Conecta primero BioFutbol.')
  const n = await nube(), correo = p.correo.trim().toLowerCase(), antes = suya ? undefined : await n.leerPase(p.uid)
  const clave = suya || (antes?.correo === correo ? antes.clave : crypto.randomUUID())
  if (!suya) await n.guardarPase(p.uid, { correo, clave })
  const u = await listo.crearComercial({ nombre: p.nombre, correo, clave, telefono: p.telefono })
  if (suya) await n.guardarPase(p.uid, { correo, clave })
  await actualizar(true)
  return u
}
export async function cambiarAccesoFutbol(u: string, activo: boolean) { if (listo && mem.propietario) await listo.cambiarComercial(u, activo) }

/** Corrige lo que paga un club y cuándo. Queda en BioFutbol y aquí. */
export async function ajustarClub(id: string, x: { valor?: number; corte?: string }) {
  if (!listo || !mem.propietario) throw new Error('Conecta primero BioFutbol.')
  await listo.ajustarClub(id, x); await actualizar(true)
}

export const useFutbol = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => mem)
/** Se monta una vez, con la app abierta. */
export function useEnlaceFutbol() {
  const m = useDatos(), hay = hayNube && m.listo && !!m.usuario && m.apps.some(esFutbol)
  useEffect(() => {
    if (!hay) return
    void iniciar()
    const f = () => { if (document.visibilityState === 'visible') { void actualizar(); void reintentar() } }
    document.addEventListener('visibilitychange', f); addEventListener('focus', f)
    return () => { document.removeEventListener('visibilitychange', f); removeEventListener('focus', f) }
  }, [hay])
}
