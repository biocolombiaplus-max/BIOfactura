/** Los dos negocios van separados: BIO Colombia (equipos biomédicos) y las apps. La administración es de los dos. */
import type { ClienteApp, Documento, Persona, Tercero } from './types'

export type Espacio = 'inicio' | 'bio' | 'apps' | 'empresa'
/** Nombre de la aplicación completa. */
export const APP = 'BIO Colombia Plus'

/** A cuál negocio pertenece un documento. */
export const espacioDoc = (d: Pick<Documento, 'marca' | 'emisor' | 'plantilla'>): Espacio => (d.emisor || d.plantilla === 'ops' ? 'empresa' : d.marca ? 'apps' : 'bio')

const DE: Record<string, Espacio> = { bio: 'bio', documentos: 'bio', contratos: 'bio', contactos: 'bio', productos: 'bio', dian: 'bio', suscripciones: 'apps', ventas: 'apps', cartera: 'apps', clientes: 'apps', contenido: 'apps', guiones: 'apps', marcas: 'apps', 'documentos-apps': 'apps', apps: 'apps', equipo: 'empresa', ajustes: 'empresa', 'empresa-nueva': 'empresa' }
export const espacioDe = (ruta: string | undefined, d?: Documento): Espacio => (ruta === 'documento' ? (d ? espacioDoc(d) : 'bio') : DE[ruta ?? ''] ?? 'inicio')

/** Los contactos que nacen de un club o de una persona del equipo no van con los clientes de equipos, salvo que también tengan documentos allí. */
export function contactosBio(terceros: Tercero[], documentos: Documento[], clientes: ClienteApp[], personas: Persona[]): Tercero[] {
  const ajenos = new Set([...clientes, ...personas].map((x) => x.terceroId).filter(Boolean)), propios = new Set(documentos.filter((d) => espacioDoc(d) === 'bio').map((d) => d.terceroId))
  return terceros.filter((t) => !ajenos.has(t.id) || propios.has(t.id))
}
