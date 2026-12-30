import { expect, it } from 'vitest'
import { admiteRotulo, datosRotulo } from './rotulo'
import type { Documento, Tercero } from './types'

const t = { nombre: 'Clínica', direccion: 'Calle 1', contacto: 'Ana', telefono: '300' } as Tercero
const doc = (x: Partial<Documento>) => ({ id: 'a', tipo: 'remision', estado: 'emitido', numero: 'REM-1', creado: '', lineas: [{ id: 'l', cantidad: 1, nombre: 'x' }], ...x }) as Documento
it('toma el destino y las cajas de la remisión', () => {
  expect(datosRotulo(doc({ envio: { cajas: '3 cajas', recibe: 'Luis' } }), t, [])).toMatchObject({ cajas: 3, nombre: 'Clínica', direccion: 'Calle 1', recibe: 'Luis', telefono: '300', marcas: ['arriba', 'delicado'] })
  // Una dirección guardada por error en el rótulo no puede contradecir la remisión.
  expect(datosRotulo(doc({ entrega: { lugar: 'Bodega 4' }, rotulo: { cajas: 500, direccion: 'vieja' } }), t, [])).toMatchObject({ cajas: 60, direccion: 'Bodega 4' })
})
it('la factura usa la remisión si existe, o lo que se escriba', () => {
  const f = doc({ id: 'f', tipo: 'factura', rotulo: { direccion: 'Sede 2' } }), rem = doc({ origenId: 'f', entrega: { lugar: 'Bodega 4' }, lineas: [{ id: 'm', origenLinea: 'l', cantidad: 1, nombre: 'x' }] as Documento['lineas'] })
  expect(datosRotulo(f, t, []).direccion).toBe('Sede 2'); expect(datosRotulo(f, t, [rem])).toMatchObject({ direccion: 'Bodega 4', de: 'REM-1' })
  expect([admiteRotulo(f), admiteRotulo(doc({ estado: 'borrador' })), admiteRotulo(doc({ tipo: 'cotizacion' }))]).toEqual([true, false, false])
})
