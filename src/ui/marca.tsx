/** Logo y color de cada app, iguales en toda la aplicación. */
import type { CSSProperties, ReactNode } from 'react'
import type { AppPropia } from '../domain/types'
import { marcaDe } from '../domain/catalogoApps'
import { logoUrl } from '../data/marcas'
import { useDatos } from '../data/store'

type Datos = { nombre: string; logo?: string; color: string }
export function LogoMarca({ m, t = 36 }: { m: Datos; t?: number }) {
  const u = logoUrl(m.logo)
  return <span className="logo-app" style={{ width: t, height: t, background: u ? undefined : m.color, fontSize: t * 0.42 }} aria-hidden="true">{u ? <img src={u} alt="" /> : m.nombre[0]}</span>
}
export const LogoApp = ({ a, t }: { a?: AppPropia; t?: number }) => (a ? <LogoMarca m={marcaDe(a)} t={t} /> : null)
export const colorApp = (a?: AppPropia) => ({ '--app': marcaDe(a).color }) as CSSProperties
export const useApp = (id?: string) => useDatos().apps.find((a) => a.id === id)
export const NombreApp = ({ a }: { a?: AppPropia }) => (a ? <span className="nombre-app" style={colorApp(a)}>{a.nombre}</span> : null)

/** Elegir la app viendo su logo: evita cotizar la que no es. */
export function ElegirApp({ valor, varios, alCambiar, titulo = '¿De cuál app?' }: { valor?: string; varios?: string[]; alCambiar: (id: string) => void; titulo?: string }) {
  const { apps } = useDatos()
  return <fieldset className="elegir-app"><legend>{titulo}</legend>{apps.map((a) => <button type="button" key={a.id} aria-pressed={varios ? varios.includes(a.id) : valor === a.id} style={colorApp(a)} onClick={() => alCambiar(a.id)}><LogoApp a={a} t={40} /><span><b>{a.nombre}</b><small>{marcaDe(a) && (a.publico ?? '')}</small></span></button>)}</fieldset>
}
/** Filtro por app, con su logo. */
export function FiltroApps({ valor, alCambiar, children }: { valor: string; alCambiar: (id: string) => void; children?: ReactNode }) {
  const { apps } = useDatos()
  return apps.length > 1 ? <div className="filtros filtro-apps"><button type="button" aria-pressed={!valor} onClick={() => alCambiar('')}>Todas</button>{apps.map((a) => <button type="button" key={a.id} aria-pressed={valor === a.id} style={colorApp(a)} onClick={() => alCambiar(valor === a.id ? '' : a.id)}><LogoApp a={a} t={22} />{a.nombre}</button>)}{children}</div> : null
}
