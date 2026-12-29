import { useEffect, useState, type ReactNode } from 'react'
import { Cloud, CloudOff, CloudUpload, LogOut } from 'lucide-react'
import { descartarEquipo, hayNube, nube, subirEquipo, useDatos } from '../data/store'
import { recordarIngreso } from '../data/futbol'
import { aviso, Avisos, Boton, Campo, Texto } from './kit'

export function useRed() {
  const [red, set] = useState(navigator.onLine)
  useEffect(() => { const f = () => set(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, [])
  return red
}

const TEXTOS = { entrar: ['Ingresa a tu cuenta', 'Ingresar'], crear: ['Crea tu cuenta', 'Crear cuenta'], recuperar: ['Recupera tu clave', 'Enviar enlace'] } as const
export function Ingreso({ error }: { error: ReactNode }) {
  const [modo, setModo] = useState<keyof typeof TEXTOS>('entrar'), [correo, setCorreo] = useState(''), [clave, setClave] = useState(''), [ver, setVer] = useState(false), [falla, setFalla] = useState(''), [ocupado, setOcupado] = useState(false)
  const pasar = (m: typeof modo) => { setModo(m); setFalla(''); setClave('') }
  const enviar = async () => {
    setFalla('')
    if (modo === 'crear' && clave.length < 10) return setFalla('Usa una clave de al menos 10 caracteres.')
    setOcupado(true)
    try {
      const n = await nube()
      if (modo === 'entrar') { recordarIngreso(correo, clave); await n.entrar(correo, clave) }
      else if (modo === 'crear') await n.crearCuenta(correo, clave)
      else { await n.recuperar(correo); aviso('Si el correo tiene cuenta, te llegará un enlace. Revisa también el correo no deseado.'); pasar('entrar') }
    } catch (e) { setFalla((e as Error).message) } finally { setOcupado(false) }
  }
  return <div className="puerta"><main className="ingreso"><img className="logo-ingreso" src="/marca/bio-plus-colombia.svg" alt="Bio Plus Colombia, insumos para la salud" /><h1>{TEXTOS[modo][0]}</h1>{error}
    <form onSubmit={(e) => { e.preventDefault(); void enviar() }}>
      <Campo label="Correo"><Texto type="email" name="email" autoComplete="username" required valor={correo} alCambiar={setCorreo} /></Campo>
      {modo !== 'recuperar' ? <><Campo label="Clave" ayuda={modo === 'crear' ? 'Mínimo 10 caracteres. No uses la misma de tu correo o tu banco.' : undefined}><Texto type={ver ? 'text' : 'password'} name="password" autoComplete={modo === 'crear' ? 'new-password' : 'current-password'} required valor={clave} alCambiar={setClave} /></Campo>
        <label className="check"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} />Mostrar la clave</label></> : null}
      {falla ? <p className="alerta" role="alert">{falla}</p> : null}
      <Boton v="primario" type="submit" disabled={ocupado}>{ocupado ? 'Un momento…' : TEXTOS[modo][1]}</Boton>
    </form>
    {modo === 'entrar' ? <><button className="enlace" onClick={() => pasar('recuperar')}>Olvidé mi clave</button>
      <div className="primera"><span>¿Trabajas en el equipo? Entra con el usuario que te enviaron.</span><span>¿Vas a registrar tu propia empresa? <button className="enlace" onClick={() => pasar('crear')}>Crear cuenta</button></span></div></> : <button className="enlace" onClick={() => pasar('entrar')}>Ya tengo cuenta</button>}
  </main><Avisos /></div>
}

export function Salir() {
  const [ocupado, setOcupado] = useState(false)
  const salir = async () => {
    setOcupado(true)
    try {
      const n = await nube()
      if (!(await n.salir()) && confirm('Hay cambios que aún no se suben a la nube. Si sales ahora se pierden. ¿Salir de todos modos?')) await n.salir(true)
    } catch (e) { aviso((e as Error).message, true) } finally { setOcupado(false) }
  }
  return <Boton onClick={salir} disabled={ocupado}><LogOut size={17} />Cerrar sesión</Boton>
}

export function EstadoNube() {
  const { pendiente } = useDatos(), red = useRed()
  if (!hayNube) return null
  const [I, t] = !red ? [CloudOff, 'Sin internet'] as const : pendiente ? [CloudUpload, 'Subiendo cambios…'] as const : [Cloud, 'Guardado en la nube'] as const
  return <p className="nube" role="status"><I size={16} aria-hidden="true" />{t}</p>
}

export function Cuenta() {
  const { usuario } = useDatos()
  return hayNube ? <section className="bloque"><h2>Tu cuenta</h2><p>Ingresaste como <b>{usuario}</b>. Al cerrar sesión, tu información deja de verse en este equipo y sigue en la nube.</p><Salir /></section> : null
}

/** Ofrece llevar a la cuenta lo que se creó en este navegador antes de ingresar. */
export function EnEquipo() {
  const { enEquipo: r } = useDatos(), [ocupado, setOcupado] = useState(false)
  if (!r) return null
  const subir = async () => { setOcupado(true); try { await subirEquipo(); aviso('Listo: tus datos ya están en la nube') } catch (e) { aviso((e as Error).message, true) } finally { setOcupado(false) } }
  return <section className="bloque"><h2>Encontramos datos guardados en este equipo</h2><p>{r.empresas.map((e) => e.nombreComercial || e.nombre).join(', ')}: {r.terceros.length} contactos, {r.productos.length} productos y {r.documentos.length} documentos.</p>
    <div className="grupo-bot"><Boton v="primario" onClick={subir} disabled={ocupado}>{ocupado ? 'Subiendo…' : 'Subirlos a mi cuenta'}</Boton><Boton v="suave" onClick={descartarEquipo} disabled={ocupado}>No, gracias</Boton></div></section>
}
