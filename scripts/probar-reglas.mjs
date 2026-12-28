// Prueba firestore.rules contra los emuladores:
//   npx firebase-tools emulators:exec --project demo-bio "node scripts/probar-reglas.mjs"
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, collection, initializeFirestore, setDoc, setLogLevel } from 'firebase/firestore'
setLogLevel('silent')
const abrir = async (n, correo) => {
  const app = initializeApp({ apiKey: 'x', projectId: 'demo-bio' }, n), auth = getAuth(app), fs = initializeFirestore(app, {})
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, '127.0.0.1', 8080)
  return { app, fs, uid: correo ? (await createUserWithEmailAndPassword(auth, correo, 'clave-larga-1')).user.uid : '' }
}
const s = Date.now(), A = await abrir('a', `a${s}@x.example`), B = await abrir('b', `b${s}@x.example`), N = await abrir('n')
let mal = 0
const caso = async (texto, permitido, p) => { let ok = true; try { await p() } catch (e) { ok = false; if (e.code !== 'permission-denied') texto += ` (${e.code ?? e})` } if (ok !== permitido) mal++; console.log(ok === permitido ? 'bien ' : 'FALLA', texto) }
const en = (x, t, id) => doc(x.fs, 'espacios', A.uid, t, id)
const cot = { id: 'c', tipo: 'cotizacion', estado: 'emitido', numero: 'COT-0001' }, fac = { id: 'f', tipo: 'factura', estado: 'emitido', numero: 'FV1', valor: 5 }
await caso('el dueño crea su empresa', true, () => setDoc(en(A, 'empresas', 'e'), { id: 'e' }))
await caso('otra cuenta no la lee', false, () => getDoc(en(B, 'empresas', 'e')))
await caso('otra cuenta no lista documentos', false, () => getDocs(collection(B.fs, 'espacios', A.uid, 'documentos')))
await caso('otra cuenta no escribe', false, () => setDoc(en(B, 'terceros', 't'), { id: 't' }))
await caso('sin ingresar no se lee', false, () => getDoc(en(N, 'empresas', 'e')))
await caso('sin ingresar no se escribe', false, () => setDoc(en(N, 'empresas', 'z'), { id: 'z' }))
await caso('nada fuera de los espacios', false, () => setDoc(doc(A.fs, 'otra', 'x'), { id: 'x' }))
await caso('la empresa no se borra', false, () => deleteDoc(en(A, 'empresas', 'e')))
await caso('el id debe coincidir', false, () => setDoc(en(A, 'productos', 'p'), { id: 'q' }))
await caso('crea una cotización numerada', true, () => setDoc(en(A, 'documentos', 'c'), cot))
await caso('la edita con el mismo número', true, () => setDoc(en(A, 'documentos', 'c'), { ...cot, notas: 'x' }))
await caso('no le cambia el número', false, () => setDoc(en(A, 'documentos', 'c'), { ...cot, numero: 'COT-0002' }))
await caso('un borrador viejo no la pisa', false, () => setDoc(en(A, 'documentos', 'c'), { id: 'c', tipo: 'cotizacion', estado: 'borrador' }))
await caso('borra una cotización', true, () => deleteDoc(en(A, 'documentos', 'c')))
await caso('crea una factura emitida', true, () => setDoc(en(A, 'documentos', 'f'), fac))
await caso('no edita la factura emitida', false, () => setDoc(en(A, 'documentos', 'f'), { ...fac, valor: 9 }))
await caso('no borra la factura emitida', false, () => deleteDoc(en(A, 'documentos', 'f')))
await caso('sube una imagen', true, () => setDoc(en(A, 'archivos', 'i-0'), { d: 'abc' }))
await caso('no reemplaza una imagen', false, () => setDoc(en(A, 'archivos', 'i-0'), { d: 'zzz' }))
await caso('otra cuenta no ve la imagen', false, () => getDoc(en(B, 'archivos', 'i-0')))
await Promise.all([A, B, N].map((x) => deleteApp(x.app)))
console.log(mal ? `${mal} fallas` : 'Reglas: todo bien'); process.exit(mal ? 1 : 0)
