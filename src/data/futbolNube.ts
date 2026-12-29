/**
 * Conexión con BioFutbol, que tiene su propia base de datos. La persona entra con su cuenta de allá y las reglas de BioFutbol deciden qué ve.
 * Casi todo es de lectura. El propietario puede crear el perfil comercial de su equipo y corregir la mensualidad y la fecha de pago de un club.
 */
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, inMemoryPersistence, indexedDBLocalPersistence, initializeAuth, signInWithEmailAndPassword, signOut, type Auth } from 'firebase/auth'
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, initializeFirestore, query, serverTimestamp, setDoc, updateDoc, where, type Firestore } from 'firebase/firestore'
import { FUTBOL, ponerMensualidad, sinFechas, type Club, type Prospecto } from '../domain/futbol'

const config = { apiKey: 'AIzaSyCGr1nNlrTRm6NTJvu88zNveSY_z5zG9zQ', authDomain: 'biofutbol-9f7c1.firebaseapp.com', projectId: 'biofutbol-9f7c1', appId: '1:32468508546:web:c71f4960b6402fa04e799b' }
const emulador = import.meta.env.VITE_FUTBOL_EMULADOR as string | undefined
if (emulador) config.projectId = 'demo-futbol'
const conAuth = (app: FirebaseApp, memoria = false) => {
  const a = initializeAuth(app, { persistence: memoria ? inMemoryPersistence : [indexedDBLocalPersistence, browserLocalPersistence] })
  if (emulador) connectAuthEmulator(a, 'http://127.0.0.1:9199', { disableWarnings: true })
  return a
}
let auth: Auth | undefined, fs: Firestore
const abrir = () => {
  if (auth) return auth
  const app = initializeApp(config, 'futbol')
  auth = conAuth(app); fs = initializeFirestore(app, {})
  if (emulador) connectFirestoreEmulator(fs, '127.0.0.1', 8180)
  return auth
}
const codigo = (e: unknown) => String((e as { code?: string })?.code ?? '')
const TEXTOS: Record<string, string> = {
  'auth/invalid-credential': 'El correo o la clave de BioFutbol no son correctos.', 'auth/wrong-password': 'El correo o la clave de BioFutbol no son correctos.', 'auth/user-not-found': 'El correo o la clave de BioFutbol no son correctos.', 'auth/invalid-email': 'Revisa el correo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'No hay conexión a internet.', unavailable: 'No hay conexión con BioFutbol.', 'permission-denied': 'BioFutbol no permitió el acceso. Falta publicar sus reglas nuevas en Firebase.', 'auth/weak-password': 'La clave es muy corta.',
}
const claro = (e: unknown) => new Error(TEXTOS[codigo(e)] ?? (e instanceof Error ? e.message : String(e)))

export interface Cuenta { uid: string; correo: string; propietario: boolean }
/** La cuenta abierta, si pertenece al equipo de BioFutbol. */
async function cuenta(): Promise<Cuenta | undefined> {
  const u = abrir().currentUser
  if (!u) return undefined
  const d = (await getDoc(doc(fs, 'admins', u.uid))).data()
  if (!d || d.activo === false) { await signOut(auth!); throw new Error(d ? 'Tu acceso a BioFutbol está cerrado.' : 'Esa cuenta no es del equipo de BioFutbol.') }
  return { uid: u.uid, correo: u.email ?? '', propietario: d.rol !== 'comercial' }
}
export async function reanudar() { try { await abrir().authStateReady(); return await cuenta() } catch (e) { throw claro(e) } }
export async function entrar(correo: string, clave: string) {
  const c = correo.trim()
  try { await signInWithEmailAndPassword(abrir(), c.includes('@') ? c : c.toLowerCase() + '@biofutbol.app', clave); return (await cuenta())! } catch (e) { throw claro(e) }
}
export const cerrar = async () => { const a = abrir(); await a.authStateReady(); if (a.currentUser) await signOut(a) }

export async function leer(propietario: boolean) {
  try {
    const uid = auth!.currentUser!.uid
    // Una persona de ventas pide solo lo que le toca: sus clubes y lo que está en venta. Los demás son del propietario.
    const todo = async <T>(c: string, ...suyo: [string, unknown][]) => [...new Map((await Promise.all((propietario || !suyo.length ? [collection(fs, c)] : suyo.map(([k, v]) => query(collection(fs, c), where(k, '==', v)))).map((q) => getDocs(q)))).flatMap((r) => r.docs).map((d) => [d.id, d])).values()].map((d) => ({ ...(sinFechas(d.data({ serverTimestamps: 'estimate' })) as object), id: d.id }) as T)
    const [clubes, prospectos, precios, equipo] = await Promise.all([todo<Club>('clientes', ['comercial', uid], ['porVender', true]), todo<Prospecto>('prospectos', ['acepta', true], ['venta', true], ['comercial', uid]).catch(() => []), getDoc(doc(fs, 'config', 'planes')).then((d) => d.data(), () => undefined),
      propietario ? todo<{ id: string; rol?: string; correo?: string; activo?: boolean }>('admins').catch(() => []) : []])
    return { clubes, prospectos, precios: precios as Record<string, { cop?: number; usd?: number }> | undefined, equipo: equipo.filter((x) => x.rol === 'comercial') }
  } catch (e) { if (!propietario && codigo(e) === 'permission-denied') throw new Error('Tu acceso a BioFutbol está cerrado. Habla con la empresa.'); throw claro(e) }
}

/** Enlace que abre BioFutbol con la sesión puesta. Va en el fragmento, que el navegador no envía al servidor, y la página lo borra al abrir. */
export function enlace(ir: string) {
  const u = auth?.currentUser
  if (!u) return FUTBOL + 'login.html'
  const b = new TextEncoder().encode(JSON.stringify({ ir, u: u.toJSON() }))
  let t = ''; b.forEach((x) => { t += String.fromCharCode(x) })
  return (emulador || FUTBOL) + 'login.html#pase=' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_')
}

/** El propietario le crea a una persona su perfil comercial, sin salir de su propia sesión. */
export async function crearComercial(p: { nombre: string; correo: string; clave: string; telefono: string }): Promise<string> {
  const otra = initializeApp(config, 'futbol-alta-' + Date.now()), a = conAuth(otra, true), correo = p.correo.trim().toLowerCase()
  try {
    let nueva = true
    const { user } = await createUserWithEmailAndPassword(a, correo, p.clave).catch((e) => {
      if (codigo(e) !== 'auth/email-already-in-use') throw e
      nueva = false
      return signInWithEmailAndPassword(a, correo, p.clave).catch(() => { throw new Error('Ese correo ya tiene cuenta en BioFutbol con otra clave. Escribe la clave que ya usa allá.') })
    })
    if (user.uid === auth?.currentUser?.uid) throw new Error('Ese es tu propio correo. Usa el de la otra persona.')
    try { await setDoc(doc(fs, 'admins', user.uid), { nombre: p.nombre.slice(0, 80), correo, telefono: p.telefono.replace(/\D/g, ''), rol: 'comercial', activo: true, creado: serverTimestamp() }) }
    catch (e) { if (nueva) await deleteUser(user).catch(() => {}); throw e }
    return user.uid
  } catch (e) { throw claro(e) } finally { await deleteApp(otra).catch(() => {}) }
}
/** Mensualidad en la moneda del club; fecha AAAA-MM-DD. Solo cambia lo que llega. */
export async function ajustarClub(id: string, x: { valor?: number; corte?: string }) {
  try {
    const r = doc(fs, 'clientes', id), d = await getDoc(r)
    if (!d.exists()) throw new Error('Ese club ya no está en BioFutbol.')
    await updateDoc(r, { ...(x.valor ? ponerMensualidad(d.data() as Club, x.valor) : {}), ...(x.corte ? { proximoPago: new Date(x.corte + 'T12:00:00') } : {}) })
  } catch (e) { throw claro(e) }
}
export const cambiarComercial = (uid: string, activo: boolean) => updateDoc(doc(fs, 'admins', uid), { activo }).catch((e) => { throw claro(e) })
