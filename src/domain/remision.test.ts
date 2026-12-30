import { expect, it } from 'vitest'
import { avance, cantidadesIniciales, conSeleccion, destino, entregado, fuentes } from './remision'
import type { Documento, Linea, Tercero } from './types'

const l = (id: string, cantidad: number, x: Partial<Linea> = {}) => ({ id, nombre: id, unidad: 'Unidad', cantidad, precio: 100, descuento: 0, iva: 'EXC', ...x }) as Linea
const doc = (x: Partial<Documento>) => ({ id: 'q', tipo: 'cotizacion', estado: 'emitido', fecha: '2026-01-01', creado: '', lineas: [], retenciones: [], terceroId: 'c', ...x }) as Documento
const cot = doc({ lineas: [l('a', 5), l('b', 1)], asunto: 'Dotación' }), vacia = doc({ id: 'r', tipo: 'remision', estado: 'borrador', terceroId: undefined })
const rem = (id: string, cant: Record<string, number>, x: Partial<Documento> = {}): Documento => ({ ...vacia, id, ...conSeleccion({ ...vacia, id }, cot, cant), estado: 'emitido', ...x })

it('entrega por partes y recuerda lo que falta', () => {
  expect(cantidadesIniciales(vacia, cot, [cot])).toEqual({ a: 5, b: 1 })
  const uno = rem('r1', { a: 2, b: 0 }); expect(uno.lineas.map((x) => [x.nombre, x.cantidad])).toEqual([['a', 2]]); expect([uno.terceroId, uno.asunto, uno.origenId]).toEqual(['c', 'Dotación', 'q'])
  expect(cantidadesIniciales(vacia, cot, [cot, uno])).toEqual({ a: 3, b: 1 }); expect(avance(cot, [uno])).toEqual({ total: 6, falta: 4, entregado: 2 })
  // Anulada o en borrador no cuenta; al editarla no se descuenta a sí misma.
  expect(entregado(cot, [{ ...uno, estado: 'anulado' }, { ...uno, estado: 'borrador' }])).toEqual({ a: 0, b: 0 }); expect(entregado(cot, [uno], 'r1').a).toBe(0)
  expect(avance(cot, [rem('r2', { a: 9, b: 0 })]).falta).toBe(1)
})
it('la factura que sale de la cotización sabe lo que ya se entregó', () => {
  const fac = doc({ id: 'f', tipo: 'factura', lineas: cot.lineas.map((x) => ({ ...x, id: 'f' + x.id, origenLinea: x.id })) })
  expect(entregado(fac, [rem('r1', { a: 2, b: 0 })])).toEqual({ fa: 2, fb: 0 })
})
it('cambiar la selección conserva la serie y lo agregado a mano', () => {
  const r = rem('r1', { a: 2, b: 1 }); r.lineas[0].serie = 'SN-1'; r.lineas.push(l('x', 1))
  const y = conSeleccion(r, cot, { a: 1, b: 0 }).lineas!; expect(y.map((z) => [z.nombre, z.cantidad, z.serie])).toEqual([['a', 1, 'SN-1'], ['x', 1, undefined]])
  const otra = doc({ id: 'q2', terceroId: 'c2', lineas: [l('z', 1)] }), w = conSeleccion(r, otra, { z: 1 }); expect([w.terceroId, w.lineas!.map((z) => z.nombre)]).toEqual(['c2', ['z', 'x']])
})
it('solo ofrece cotizaciones y facturas vigentes de equipos', () => {
  expect(fuentes([cot, doc({ id: '1', estado: 'borrador', lineas: cot.lineas }), doc({ id: '2', estado: 'rechazado', lineas: cot.lineas }), doc({ id: '3', lineas: cot.lineas, marca: { nombre: 'App', color: '', color2: '' } }), doc({ id: '4', tipo: 'recibo' })]).map((d) => d.id)).toEqual(['q'])
})
it('distingue la dirección del cliente de otra', () => {
  const t = { nombre: 'C', direccion: 'Calle 1 # 2-3', municipio: '54001' } as Tercero, de = (lugar?: string, x?: 'cliente' | 'otra') => destino({ entrega: { lugar }, envio: { destino: x } }, t)
  expect(de().otra).toBe(false); expect(de().direccion).toMatch(/^Calle 1 # 2-3, C/); expect(de('Calle 1 # 2-3, Cúcuta').otra).toBe(false)
  expect(de('Bodega 4')).toEqual({ otra: true, direccion: 'Bodega 4' }); expect(de('Bodega 4', 'cliente').direccion).toMatch(/^Calle/); expect(de('', 'otra')).toEqual({ otra: true, direccion: '' })
  expect(destino({}, undefined)).toEqual({ otra: false, direccion: '' })
})
