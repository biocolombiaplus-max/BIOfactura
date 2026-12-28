/** Nube: cuentas y datos en Firebase. Cada cuenta tiene su espacio privado `/espacios/{uid}`; lo exige `firestore.rules`. */
import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, FieldPath, getDoc, getDocFromCache, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, runTransaction, terminate, waitForPendingWrites, writeBatch, type DocumentReference } from 'firebase/firestore'
import type { Documento, Empresa } from '../domain/types'
import { siguienteNumero } from '../domain/documentos'
import { ponerImagenes, refsDe, sacarImagenes } from './archivos'
import { configNube } from './nube.config'
import type { Tabla, Tablas } from './store'

const app = initializeApp(configNube!)
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
auth.languageCode = 'es'
const fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
if (import.meta.env.VITE_NUBE_EMULADOR) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, '127.0.0.1', 8080) }

let uid = ''
const ref = (t: Tabla | 'archivos', id: string) => doc(fs, 'espacios', uid, t, id)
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
const COLECCIONES: Tabla[] = ['empresas', 'terceros', 'productos', 'documentos']
export interface Oyente {
  usuario: (correo: string | null) => void
  cambios: (t: Tabla, ponen: Tablas[Tabla][], quitan: string[]) => void
  listo: () => void
  pendiente: (si: boolean) => void
  error: (m: string) => void
}
let parar: (() => void)[] = []
export function iniciar(o: Oyente) {
  let habia = false
  onAuthStateChanged(auth, (u) => {
    if (habia && u?.uid !== uid) return location.reload() // Se cerró o cambió la sesión, quizá en otra pestaña.
    if (!u) return o.usuario(null)
    if (habia) return
    habia = true; uid = u.uid; o.usuario(u.email)
    const listas = new Set<Tabla>(), pend = new Set<Tabla>(), version = new Map<string, number>()
    parar = COLECCIONES.map((t) => onSnapshot(collection(fs, 'espacios', uid, t), { includeMetadataChanges: true }, async (s) => {
      if (s.metadata.hasPendingWrites) pend.add(t); else pend.delete(t)
      o.pendiente(pend.size > 0)
      const quitan: string[] = [], ponen: [string, number, Tablas[Tabla]][] = []
      s.docChanges().forEach((c) => {
        const k = t + c.doc.id, v = (version.get(k) ?? 0) + 1; version.set(k, v)
        if (c.type === 'removed') quitan.push(c.doc.id); else ponen.push([k, v, c.doc.data() as Tablas[Tabla]])
      })
      const faltan = refsDe(ponen.map((p) => p[2])).filter((r) => !porRef.has(r))
      if (faltan.length && (await Promise.allSettled(faltan.map(traer))).some((r) => r.status === 'rejected')) o.error('Algunas fotos no se pudieron cargar. Revisa la conexión y recarga la página.')
      // Mientras bajaban las fotos pudo llegar una versión más nueva: esa manda.
      const vigentes = ponen.filter(([k, v]) => version.get(k) === v).map((p) => ponerImagenes(p[2], (r) => porRef.get(r)))
      if (vigentes.length || quitan.length) o.cambios(t, vigentes, quitan)
      // Vacío y sin haber hablado con el servidor no significa "cuenta nueva".
      if (t !== 'empresas' || !s.empty || !s.metadata.fromCache) listas.add(t)
      if (listas.size === COLECCIONES.length) o.listo()
    }, (e) => o.error(codigo(e) === 'permission-denied' ? 'La nube no permitió leer tus datos. Falta publicar las reglas de seguridad en Firebase.' : explicar(e))))
  })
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
  await terminate(fs)
  await clearIndexedDbPersistence(fs).catch(() => undefined) // Falla si hay otra pestaña abierta.
  await signOut(auth)
  location.reload()
  return true
}
