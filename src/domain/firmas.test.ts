import { describe, expect, it } from 'vitest'
import type { Documento, Empresa, FirmaTrazo, Tercero } from './types'
import { conTextoVigente, contratosDe, cuandoTexto, esFirmable, firmasValidas, huellaDe, porFirmar, textoAnterior } from './firmas'
import { componer, esClausulado, ordinal, plantilla, variables } from './plantillas'

const e = { nombre: 'Persona Ejemplo', nombreComercial: 'EMPRESA EJEMPLO', tipoPersona: 'natural', tipoId: '31', numeroId: '900000000', municipio: '54001', correo: 'a@b.example', telefono: '300', representante: 'Persona Ejemplo' } as Empresa
const t = { nombre: 'Laura Ejemplo', tipoPersona: 'natural', tipoId: '13', numeroId: '1000000001', municipio: '54001', correo: 'l@b.example', telefono: '301' } as Tercero
const p = plantilla('ops')!, base = { id: 'd', tipo: 'legal', plantilla: 'ops', estado: 'emitido', titulo: p.nombre, numero: 'DOC-1', fecha: '2027-01-01', lineas: [], cuerpo: p.cuerpo, campos: { ...Object.fromEntries(p.campos.map((c) => [c.k, c.def ?? ''])), honorarios: '600000', inicio: '2027-01-01' } } as unknown as Documento
const f = (huella: string) => ({ nombre: 'x', huella, trazo: 'data:', cuando: '', documento: '', medio: 'cuenta', acepta: [] }) as FirmaTrazo

describe('contrato de servicios', () => {
  it('sale completo, sin huecos, y cada cláusula tiene su ordinal', () => {
    const b = componer(base.cuerpo!, variables(base, e, t)), txt = b.map((x) => x.texto).join('\n'), n = b.filter((x) => x.tipo === 'titulo')
    expect(txt).not.toMatch(/____|\{\{|undefined|\.\./); expect(esClausulado('ops')).toBe(true); expect(n.map((_, i) => ordinal(i)).some((x) => x.startsWith('Cláusula'))).toBe(false)
    expect(new Set(n.map((x) => x.texto)).size).toBe(n.length)
    for (const x of [/previa, libre, expresa e informada/, /BioFutbol/, /sin límite de número de publicaciones/, /no se causan regalías/, /artículos 20 y 183 de la Ley 23/, /derecho fundamental a la propia imagen/, /tres \(3\) veces los honorarios/, /Ley 1581/, /Ley 527/]) expect(txt).toMatch(x)
  })
  it('un contrato anterior toma el texto nuevo y conserva lo pactado', () => {
    const v = { ...base, cuerpo: '## Objeto\nviejo', campos: { honorarios: '700000', confidencialidad: 'cinco (5) años' } } as Documento
    expect([textoAnterior(v), esFirmable(v)]).toEqual([true, false]); const x = conTextoVigente(v); expect([textoAnterior(x), esFirmable(x), x.numero]).toEqual([false, true, 'DOC-1']); expect(x.campos).toMatchObject({ honorarios: '700000', confidencialidad: 'cinco (5) años', sancion: 'tres (3) veces los honorarios mensuales' })
  })
})
describe('firmas', () => {
  it('el código depende del texto y de los datos, no del orden ni de la imagen', async () => {
    const h = await huellaDe(base, e, t); expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(await huellaDe({ ...base, campos: Object.fromEntries(Object.entries(base.campos!).reverse()), firmas: { colaborador: f(h) } }, { ...e, firma: 'x', colorPrimario: '#000' }, t)).toBe(h)
    for (const x of [{ ...base, campos: { ...base.campos, honorarios: '900000' } }, { ...base, cuerpo: base.cuerpo + ' ' + 'x' }]) expect(await huellaDe(x, e, t)).not.toBe(h)
    expect(await huellaDe(base, e, { ...t, numeroId: '2' })).not.toBe(h)
  })
  it('una firma sobre otro texto no vale, y la de la empresa exige el cierre', () => {
    const d = { ...base, firmas: { colaborador: f('a'), empresa: f('a') } }
    expect(firmasValidas(d, 'b')).toEqual({}); expect(firmasValidas(d, 'a').empresa).toBeUndefined(); expect(firmasValidas({ ...d, firmado: true }, 'a').empresa).toBeDefined()
  })
  it('al dueño le avisa solo cuando la persona ya firmó', () => {
    const d = { ...base, encargado: 'p' }; expect(porFirmar(d)).toBe(false); expect(porFirmar({ ...d, firmas: { colaborador: f('a') } })).toBe(true); expect(porFirmar({ ...d, firmas: { colaborador: f('a') }, firmado: true })).toBe(false); expect(porFirmar({ ...d, plantilla: 'app' })).toBe(true)
    expect(contratosDe([d, { ...d, encargado: undefined, terceroId: 't' }, { ...d, encargado: 'z' }], { id: 'p', terceroId: 't' } as never).length).toBe(2)
  })
  it('la hora sale en Colombia', () => expect(cuandoTexto('2027-01-02T02:05:00Z')).toMatch(/1 de enero de 2027.*9:05/))
})
