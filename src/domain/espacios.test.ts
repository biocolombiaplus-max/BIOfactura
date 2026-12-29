import { describe, expect, it } from 'vitest'
import { contactosBio, espacioDe, espacioDoc } from './espacios'
import type { ClienteApp, Documento, Persona, Tercero } from './types'

const doc = (x: Partial<Documento>) => x as Documento, marca = { nombre: 'BioFutbol', color: '#000', color2: '#000' }
describe('cada cosa en su negocio', () => {
  it('separa los documentos', () => {
    expect([doc({}), doc({ marca }), doc({ emisor: 'p' }), doc({ plantilla: 'ops' }), doc({ plantilla: 'compraventa' })].map(espacioDoc)).toEqual(['bio', 'apps', 'empresa', 'empresa', 'bio'])
    expect([espacioDe(''), espacioDe('productos'), espacioDe('ventas'), espacioDe('equipo'), espacioDe('documento', doc({ marca }))]).toEqual(['inicio', 'bio', 'apps', 'empresa', 'apps'])
  })
  it('deja fuera de los contactos a clubes y equipo, salvo que también compren equipos', () => {
    const t = ['clinica', 'club', 'ana', 'mixto'].map((id) => ({ id }) as Tercero)
    expect(contactosBio(t, [doc({ terceroId: 'mixto' }), doc({ terceroId: 'club', marca })], [{ terceroId: 'club' }, { terceroId: 'mixto' }] as ClienteApp[], [{ terceroId: 'ana' }] as Persona[]).map((x) => x.id)).toEqual(['clinica', 'mixto'])
  })
})
