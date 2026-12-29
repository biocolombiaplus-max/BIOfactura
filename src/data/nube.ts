/**
 * Nube: cuentas y datos en Firebase. Cada cuenta tiene su espacio privado `/espacios/{uid}`; lo exige `firestore.rules`.
 * Una persona del equipo entra al espacio de su empresa por `/accesos/{uid}` y solo recibe lo que tiene a su cargo.
 */
import { deleteApp, initializeApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, inMemoryPersistence, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, FieldPath, getDoc, getDocFromCache, getDocs, initializeFirestore, limit, onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, setDoc, terminate, updateDoc, waitForPendingWrites, where, writeBatch, type DocumentReference, type Query } from 'firebase/firestore'
import type { Documento, Empresa } from '../domain/types'
import { siguienteNumero } from '../domain/documentos'
import { ponerImagenes, refsDe, sacarImagenes } from './archivos'
import { configNube } from './nube.config'
import type { Tabla, Tablas } from './store'
import { cerrar as cerrarFutbol } from './futbolNube'

const app = initializeApp(configNube!)
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
auth.languageCode = 'es'
const fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
if (import.meta.env.VITE_NUBE_EMULADOR) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, '127.0.0.1', 8080) }

let uid = ''
/** Espacio donde se trabaja: el propio o, para una persona del equipo, el de su empresa. */
let espacio = '', persona = ''
const ref = (t: Tabla | 'archivos' | 'series' | 'vitrina', id: string) => doc(fs, 'espacios', espacio, t, id)
const codigo = (e: unknown) => String((e as { code?: string })?.code ?? '')
const espera = <T>(ms: number, v: T) => new Promise<T>((ok) => setTimeout(() => ok(v), ms))

const MENSAJES: Record<string, string> = {
  'auth/invalid-credential': 'El correo o la clave no son correctos.', 'auth/wrong-password': 'El correo o la clave no son correctos.', 'auth/user-not-found': 'El correo o la clave no son correctos.',
  'auth/invalid-email': 'Revisa el correo: no parece válido.', 'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Ingresa o recupera la clave.',
  'auth/weak-password': 'Usa una clave más larga.', 'auth/password-does-not-meet-requirements': 'La clave no cumple los requisitos de seguridad.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos o recupera la clave.',
  'auth/network-request-failed': 'No hay conexión a internet.', 'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/operation-not-allowed': 'El registro de cuentas está cerrado. Pide acceso al administrador.', 'auth/admin-restricted-operation': 'El registro de cuentas está cerrado. Pide acceso al administrador.',
  'auth/configuration-not-found': 'Falta activar el ingreso con correo y clave en Firebase.',
  'permission-denied': 'La nube rechazó el cambio. Puede que el documento ya esté emitido o haya cambiado en otro equipo.',
  unavailable: 'No hay conexión con la nube.', 'resource-exhausted': 'Se alcanzó el límite de uso de la nube por hoy.',
}
export const explicar = (e: unknown) => MENSAJES[codigo(e)] ?? (e instanceof Error ? e.message : String(e))
const claro = async <T>(p: Promise<T>) => { try { return await p } catch (e) { throw new Error(explicar(e)) } }

// Cuentas
export const entrar = (correo: string, clave: string) => claro(signInWithEmailAndPassword(auth, correo.trim(), clave))
export const crearCuenta = (correo: string, clave: string) => claro(createUserWithEmailAndPassword(auth, correo.trim(), clave))
export const recuperar = (correo: string) => claro(sendPasswordResetEmail(auth, correo.trim()))

// Imágenes: se suben una sola vez y nunca cambian.
const PARTE = 700_000
const porRef = new Map<string, string>(), porDato = new Map<string, string>(), bajando = new Map<string, Promise<void>>()
type Subida = { ref: DocumentReference; d: string }
function preparar<T>(x: T) {
  const subidas: Subida[] = [], refs: string[] = []
  const y = sacarImagenes(x, (dato) => {
    const ya = porDato.get(dato); if (ya) return ya
    const id = crypto.randomUUID(), n = Math.ceil(dato.length / PARTE), r = `archivo:${id}:${n}`
    for (let i = 0; i < n; i++) subidas.push({ ref: ref('archivos', `${id}-${i}`), d: dato.slice(i * PARTE, (i + 1) * PARTE) })
    porRef.set(r, dato); porDato.set(dato, r); refs.push(r)
    return r
  })
  return { y, subidas, olvidar: () => refs.forEach((r) => { porDato.delete(porRef.get(r)!); porRef.delete(r) }) }
}
function traer(r: string) {
  const [, id, n] = r.split(':')
  const p = bajando.get(r) ?? Promise.all(Array.from({ length: +n }, async (_, i) => {
    const q = ref('archivos', `${id}-${i}`), s = await getDocFromCache(q).catch(() => getDoc(q))
    if (!s.exists()) throw new Error('Falta una imagen')
    return s.data().d as string
  })).then((l) => { const dato = l.join(''); porRef.set(r, dato); porDato.set(dato, r) }).finally(() => bajando.delete(r))
  bajando.set(r, p)
  return p
}

// Lectura en vivo
const BASICAS: Tabla[] = ['empresas', 'terceros', 'productos', 'documentos'], EQUIPO: Tabla[] = ['personas', 'apps', 'clientesApp', 'pagos', 'actividades']
export interface Oyente {
  usuario: (correo: string | null, persona?: string) => void
  cambios: (t: Tabla, ponen: Tablas[Tabla][], quitan: string[]) => void
  listo: () => void
  pendiente: (si: boolean) => void
  error: (m: string) => void
  /** Las reglas publicadas en Firebase son anteriores al módulo de equipo. */
  reglasViejas: () => void
  sinAcceso: () => void
}
let parar: (() => void)[] = []
/** Quien tiene empresa propia es dueño, aunque alguien le haya creado un acceso. */
async function buscarAcceso() {
  if (localStorage.getItem('rol:' + uid) === 'dueno') return undefined
  const q = doc(fs, 'accesos', uid)
  const [propias, a] = await Promise.all([getDocs(query(collection(fs, 'espacios', uid, 'empresas'), limit(1))).catch(() => undefined), getDoc(q).catch(() => getDocFromCache(q)).catch(() => undefined)])
  if (propias?.size) { localStorage.setItem('rol:' + uid, 'dueno'); return undefined }
  return a?.data() as { espacio: string; persona: string; activo: boolean } | undefined
}
export function iniciar(o: Oyente) {
  let habia = false
  onAuthStateChanged(auth, async (u) => {
    if (habia && u?.uid !== uid) return location.reload() // Se cerró o cambió la sesión, quizá en otra pestaña.
    if (!u) return o.usuario(null)
    if (habia) return
    habia = true; uid = espacio = u.uid
    const acceso = await buscarAcceso()
    if (acceso && !acceso.activo) { o.usuario(u.email); return o.sinAcceso() }
    if (acceso) { espacio = acceso.espacio; persona = acceso.persona }
    o.usuario(u.email, persona || undefined)
    const listas = new Set<string>(), pend = new Set<string>(), version = new Map<string, number>()
    const en = (t: string) => collection(fs, 'espacios', espacio, t)
    const fuentes: [string, Query][] = persona
      ? [['vitrina', en('vitrina')], ['apps', en('apps')], ...['terceros', 'documentos', 'clientesApp', 'pagos', 'actividades'].map((t): [string, Query] => [t, query(en(t), where('encargado', '==', persona))])]
      : [...BASICAS, ...EQUIPO].map((t): [string, Query] => [t, en(t)])
    const total = fuentes.length + (persona ? 1 : 0)
    const lista = (t: string) => { listas.add(t); if (listas.size === total) o.listo() }
    const recibir = async (t: string, cambios: { id: string; quita: boolean; dato: object }[]) => {
      const quitan: string[] = [], ponen: [string, number, object][] = []
      cambios.forEach((c) => {
        const k = t + c.id, v = (version.get(k) ?? 0) + 1; version.set(k, v)
        if (c.quita) quitan.push(c.id); else ponen.push([k, v, c.dato])
      })
      const faltan = refsDe(ponen.map((p) => p[2])).filter((r) => !porRef.has(r))
      if (faltan.length && (await Promise.allSettled(faltan.map(traer))).some((r) => r.status === 'rejected')) o.error('Algunas fotos no se pudieron cargar. Revisa la conexión y recarga la página.')
      // Mientras bajaban las fotos pudo llegar una versión más nueva: esa manda.
      const vigentes = ponen.filter(([k, v]) => version.get(k) === v).map((p) => ponerImagenes(p[2], (r) => porRef.get(r)))
      if (t !== 'vitrina') { if (vigentes.length || quitan.length) o.cambios(t as Tabla, vigentes as Tablas[Tabla][], quitan); return }
      // La vitrina trae la empresa (e-…) y el catálogo (p-…) sin los datos reservados.
      const v = vigentes as { clase: string; dato: Tablas[Tabla] }[]
      for (const [c, tabla] of [['e', 'empresas'], ['p', 'productos']] as const) {
        const l = v.filter((x) => x.clase === c).map((x) => x.dato), q = quitan.filter((x) => x.startsWith(c + '-')).map((x) => x.slice(2))
        if (l.length || q.length) o.cambios(tabla, l, q)
      }
    }
    const fallo = (t: string) => (e: unknown) => {
      const negado = codigo(e) === 'permission-denied'
      if (persona) return negado ? o.sinAcceso() : o.error(explicar(e))
      if (negado && EQUIPO.includes(t as Tabla)) { o.reglasViejas(); return lista(t) }
      o.error(negado ? 'La nube no permitió leer tus datos. Falta publicar las reglas de seguridad en Firebase.' : explicar(e))
    }
    parar = fuentes.map(([t, q]) => onSnapshot(q, { includeMetadataChanges: true }, async (s) => {
      if (s.metadata.hasPendingWrites) pend.add(t); else pend.delete(t)
      o.pendiente(pend.size > 0)
      if (!persona && t === 'empresas' && !s.empty) localStorage.setItem('rol:' + uid, 'dueno')
      await recibir(t, s.docChanges().map((c) => ({ id: c.doc.id, quita: c.type === 'removed', dato: c.doc.data() })))
      // Vacío y sin haber hablado con el servidor no significa "cuenta nueva".
      if (!['empresas', 'vitrina'].includes(t) || !s.empty || !s.metadata.fromCache) lista(t)
    }, fallo(t)))
    if (persona) parar.push(onSnapshot(ref('personas', persona), async (s) => { if (s.exists()) await recibir('personas', [{ id: s.id, quita: false, dato: s.data() }]); lista('personas') }, fallo('personas')))
  })
}

// Equipo
/** Crea la cuenta de la persona sin cerrar la sesión del dueño, y le da acceso a su módulo. */
export async function crearAcceso(personaId: string, correo: string, clave: string): Promise<string> {
  const otra = initializeApp(configNube!, 'alta-' + Date.now()), a = initializeAuth(otra, { persistence: inMemoryPersistence })
  if (import.meta.env.VITE_NUBE_EMULADOR) connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true })
  try {
    const { user } = await claro(createUserWithEmailAndPassword(a, correo.trim(), clave))
    try { await setDoc(doc(fs, 'accesos', user.uid), { espacio: uid, persona: personaId, activo: true, correo: correo.trim(), creado: new Date().toISOString() }) }
    catch (e) { await deleteUser(user).catch(() => {}); throw new Error(codigo(e) === 'permission-denied' ? 'Falta publicar las reglas nuevas en Firebase. La cuenta no se creó.' : explicar(e)) }
    return user.uid
  } finally { await deleteApp(otra).catch(() => {}) }
}
/** Entrada a BioFutbol de una persona: una clave al azar que solo sirve allá. Va en su acceso, que solo leen ella y el dueño. */
export interface Pase { correo: string; clave: string }
export const leerPase = async (uidPersona = uid) => { const p = (await claro(getDoc(doc(fs, 'accesos', uidPersona)))).data()?.futbol as Pase | undefined; return p?.clave ? p : undefined }
export const guardarPase = (uidPersona: string, futbol: Pase) => claro(updateDoc(doc(fs, 'accesos', uidPersona), { futbol }))
export const cambiarAcceso = (uidPersona: string, activo: boolean) => claro(updateDoc(doc(fs, 'accesos', uidPersona), { activo }))

const estable = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, y]) => y !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))) : v))
let publicada: Map<string, string> | undefined
/** Mantiene al día la copia que ve el equipo: escribe solo lo que cambió y retira lo que ya no está. */
export async function publicarVitrina(items: { id: string; clase: 'e' | 'p'; dato: object }[]) {
  if (persona || !navigator.onLine) return
  publicada ??= new Map((await claro(getDocs(collection(fs, 'espacios', espacio, 'vitrina')))).docs.map((d) => [d.id, estable(d.data())]))
  const vivos = new Set(items.map((x) => x.id))
  for (const x of items) {
    const { y, subidas, olvidar } = preparar(x), t = estable(y)
    if (publicada.get(x.id) === t) continue
    const b = writeBatch(fs); subidas.forEach((s) => b.set(s.ref, { d: s.d })); b.set(ref('vitrina', x.id), y)
    try { await b.commit(); publicada.set(x.id, t) } catch (e) { olvidar(); throw new Error(explicar(e)) }
  }
  for (const id of [...publicada.keys()].filter((k) => !vivos.has(k))) { await claro(deleteDoc(ref('vitrina', id))); publicada.delete(id) }
}

// Escritura
export async function escribir<K extends Tabla>(t: K, x: Tablas[K], antes?: Tablas[K]) {
  const { y, subidas, olvidar } = preparar(x), b = writeBatch(fs)
  subidas.forEach((s) => b.set(s.ref, { d: s.d }))
  if (t === 'empresas' && antes) {
    // La numeración la mueve `emitir`; aquí solo se toca lo que el usuario cambió, para que un equipo desactualizado no la retroceda.
    const viejo = antes as Empresa, { numeracion, ...resto } = y as Empresa
    const campos = [...new Set([...Object.keys(viejo), ...Object.keys(resto)])].filter((k) => k !== 'numeracion' && JSON.stringify((x as Empresa)[k as keyof Empresa]) !== JSON.stringify(viejo[k as keyof Empresa]))
    const tipos = (Object.keys(numeracion) as (keyof typeof numeracion)[]).filter((k) => JSON.stringify(numeracion[k]) !== JSON.stringify(viejo.numeracion[k]))
    const datos: Record<string, unknown> = Object.fromEntries(campos.map((k) => [k, resto[k as keyof typeof resto] ?? (resto[k as keyof typeof resto] === null ? null : deleteField())]))
    if (tipos.length) datos.numeracion = Object.fromEntries(tipos.map((k) => [k, numeracion[k]]))
    b.set(ref(t, x.id), datos, { mergeFields: [...campos, ...tipos.map((k) => new FieldPath('numeracion', k))] })
  } else b.set(ref(t, x.id), y as object)
  try { await b.commit() } catch (e) { olvidar(); throw new Error(explicar(e)) }
}
/** Registros que llegan de otra app: crea lo que no exista y, si ya existe, cambia solo los campos dados. */
export async function enlazar(t: Tabla, x: { id: string }, antes?: object) {
  if (!antes) {
    // Una persona del equipo no puede consultar lo que aún no existe; ahí deciden las reglas.
    if (persona) return void (await setDoc(ref(t, x.id), x))
    return runTransaction(fs, async (tx) => { if (!(await tx.get(ref(t, x.id))).exists()) tx.set(ref(t, x.id), x) })
  }
  const campos = Object.entries(x).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(antes[k as keyof object]))
  if (campos.length) await updateDoc(ref(t, x.id), Object.fromEntries(campos.map(([k, v]) => [k, v === undefined ? deleteField() : v])))
}
export const eliminar = (t: Tabla, id: string) => claro(deleteDoc(ref(t, id)))

/** Numera en el servidor: dos equipos nunca reciben el mismo consecutivo. */
export async function emitir(d: Documento, armar: (e: Pick<Empresa, 'numeracion' | 'dian'>) => { doc: Documento; numerado?: ReturnType<typeof siguienteNumero> }): Promise<Documento> {
  if (!navigator.onLine) throw new Error('Necesitas internet para terminar y numerar. El borrador queda guardado.')
  await Promise.race([waitForPendingWrites(fs), espera(6000, undefined)])
  let olvidar = () => {}
  try {
    return await runTransaction(fs, async (tx) => {
      olvidar()
      const [e, previo] = [await tx.get(ref('empresas', d.empresaId)), await tx.get(ref('documentos', d.id))]
      if (!e.exists()) throw new Error('La empresa aún no está en la nube. Intenta de nuevo en unos segundos.')
      if (previo.exists() && previo.data().numero && previo.data().numero !== d.numero) throw new Error('Este documento ya se numeró en otro equipo. Vuelve a abrirlo.')
      const { doc: listo, numerado } = armar(e.data() as Empresa), p = preparar(listo)
      olvidar = p.olvidar
      p.subidas.forEach((s) => tx.set(s.ref, { d: s.d }))
      tx.set(ref('documentos', d.id), p.y)
      if (numerado) tx.update(ref('empresas', d.empresaId), new FieldPath('numeracion', d.tipo), numerado.empresa.numeracion[d.tipo], 'actualizado', listo.actualizado)
      return listo
    })
  } catch (e) { olvidar(); throw new Error(explicar(e)) }
}

/** Numera con el consecutivo propio de una persona del equipo. */
export async function emitirSerie(d: Documento, dePersona: string, armar: (n: number) => Documento): Promise<Documento> {
  if (!navigator.onLine) throw new Error('Necesitas internet para terminar y numerar. El borrador queda guardado.')
  await Promise.race([waitForPendingWrites(fs), espera(6000, undefined)])
  let olvidar = () => {}
  try {
    return await runTransaction(fs, async (tx) => {
      olvidar()
      const s = await tx.get(ref('series', dePersona)), previo = await tx.get(ref('documentos', d.id))
      if (previo.exists() && previo.data().numero && previo.data().numero !== d.numero) throw new Error('Este documento ya se numeró en otro equipo. Vuelve a abrirlo.')
      const n = Number(s.data()?.[d.tipo] ?? 0) + 1, listo = armar(n), p = preparar(listo)
      olvidar = p.olvidar
      p.subidas.forEach((x) => tx.set(x.ref, { d: x.d }))
      tx.set(ref('documentos', d.id), p.y)
      if (!d.numero) tx.set(ref('series', dePersona), { [d.tipo]: n }, { merge: true })
      return listo
    })
  } catch (e) { olvidar(); throw new Error(explicar(e)) }
}

/** Sube muchos registros: primero las imágenes y luego los datos, en lotes que Firestore acepta. */
export async function subir(registros: [Tabla, { id: string }][]) {
  if (!navigator.onLine) throw new Error('Necesitas internet para subir los datos.')
  const { y, subidas, olvidar } = preparar(registros.map((r) => r[1]))
  const lote = async (l: [DocumentReference, object][]) => {
    let b = writeBatch(fs), peso = 0, n = 0
    for (const [r, x] of l) {
      const p = JSON.stringify(x).length
      if (n && (peso + p > 4e6 || n >= 200)) { await b.commit(); b = writeBatch(fs); peso = n = 0 }
      b.set(r, x); peso += p; n++
    }
    if (n) await b.commit()
  }
  try { await lote(subidas.map((s) => [s.ref, { d: s.d }])) } catch (e) { olvidar(); throw new Error(explicar(e)) }
  await claro(lote(y.map((x, i) => [ref(registros[i][0], x.id), x])))
}

/** Cierra la sesión y borra la copia de este equipo. Devuelve `false` si aún hay cambios sin subir. */
export async function salir(forzar = false) {
  if (!forzar && !(await Promise.race([waitForPendingWrites(fs).then(() => true), espera(4000, false)]))) return false
  parar.forEach((f) => f())
  await cerrarFutbol().catch(() => undefined)
  await terminate(fs)
  await clearIndexedDbPersistence(fs).catch(() => undefined) // Falla si hay otra pestaña abierta.
  await signOut(auth)
  location.reload()
  return true
}
