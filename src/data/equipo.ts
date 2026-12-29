/** Contactos que salen de una persona del equipo o de un cliente de app: se crean una sola vez y quedan enlazados. */
import type { ClienteApp, Persona, Tercero } from '../domain/types'
import { guardar, leer } from './store'

const poner = (id: string | undefined, empresaId: string, datos: Partial<Tercero>): string => {
  const x = leer().terceros.find((t) => t.id === id)
  const limpio = Object.fromEntries(Object.entries(datos).filter(([, v]) => v)) as Partial<Tercero>
  if (x && Object.entries(limpio).every(([k, v]) => x[k as keyof Tercero] === v)) return x.id
  return guardar('terceros', { ...(x ?? { id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', nombre: '', rol: 'cliente', tipoPersona: 'juridica', tipoId: '31', numeroId: '', responsableIva: 'sin_definir', responsabilidades: ['R-99-PN'] }), ...limpio } as Tercero).id
}
export function terceroDePersona(p: Persona): string {
  const id = poner(p.terceroId, p.empresaId, { nombre: p.nombre, numeroId: p.numeroId, tipoPersona: 'natural', tipoId: '13', rol: 'proveedor', municipio: p.municipio, direccion: p.direccion, correo: p.correo || p.correoAcceso, telefono: p.telefono, responsableIva: 'no' })
  if (id !== p.terceroId) guardar('personas', { ...p, terceroId: id })
  return id
}
export function terceroDeCliente(c: ClienteApp): string {
  const id = poner(c.terceroId, c.empresaId, { nombre: c.nombre, contacto: c.contacto, numeroId: c.numeroId, municipio: c.municipio, correo: c.correo, telefono: c.telefono })
  if (id !== c.terceroId) guardar('clientesApp', { ...c, terceroId: id })
  return id
}
