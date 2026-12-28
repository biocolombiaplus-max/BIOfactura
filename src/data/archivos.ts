/** Las imágenes viajan aparte: un registro de Firestore no puede pasar de 1 MB. En el registro queda `archivo:<id>:<partes>`. */
const esImagen = (s: string) => s.length > 500 && s.startsWith('data:')
export const esRef = (s: string) => /^archivo:[\w-]+:\d+$/.test(s)

function recorrer<T>(x: T, f: (s: string) => string): T {
  if (typeof x === 'string') return f(x) as T
  if (Array.isArray(x)) return x.map((y) => recorrer(y, f)) as T
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, recorrer(v, f)])) as T
  return x
}
export const sacarImagenes = <T>(x: T, guardar: (dato: string) => string) => recorrer(x, (s) => (esImagen(s) ? guardar(s) : s))
export const ponerImagenes = <T>(x: T, leer: (ref: string) => string | undefined) => recorrer(x, (s) => (esRef(s) ? leer(s) ?? s : s))
export const refsDe = (x: unknown) => { const r = new Set<string>(); recorrer(x, (s) => { if (esRef(s)) r.add(s); return s }); return [...r] }
