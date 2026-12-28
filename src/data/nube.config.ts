/**
 * Configuración web de Firebase. No es un secreto: identifica el proyecto, y los datos los protegen la clave
 * de cada usuario y `firestore.rules`. Vacía = la app guarda solo en el navegador.
 * También se puede definir con la variable VITE_FIREBASE_CONFIG, pegando el bloque tal como lo da Firebase.
 */
const PROYECTO = `{
  apiKey: "AIzaSyCFLTsj_JCotRj7mu1VTAcJuTYPFAqxpkQ",
  authDomain: "biofactura-99749.firebaseapp.com",
  projectId: "biofactura-99749",
  appId: "1:42040988075:web:ed6d4866e14a1be43f42ee",
}`

export interface ConfigNube { apiKey: string; projectId: string; authDomain?: string; appId?: string }
/** Acepta el bloque `const firebaseConfig = {…}` o su JSON. */
export function leerConfig(texto = ''): ConfigNube | undefined {
  const v = (k: string) => texto.match(new RegExp(`\\b${k}["']?\\s*:\\s*["'\`]([^"'\`]+)`))?.[1].trim()
  const apiKey = v('apiKey'), projectId = v('projectId')
  return apiKey && projectId ? { apiKey, projectId, authDomain: v('authDomain'), appId: v('appId') } : undefined
}
/** La versión portable (un solo archivo) siempre es local. */
export const configNube = import.meta.env.MODE === 'portable' ? undefined : leerConfig(import.meta.env.VITE_FIREBASE_CONFIG || PROYECTO)
