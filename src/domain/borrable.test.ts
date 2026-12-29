import { expect, it } from 'vitest'
import { borrable } from './documentos'
import type { Documento } from './types'

it('se elimina todo menos lo fiscal emitido y lo ya pagado al equipo', () => {
  const b = (x: Partial<Documento>) => borrable({ tipo: 'legal', estado: 'emitido', ...x } as Documento)
  expect([b({}), b({ firmado: true, plantilla: 'ops' }), b({ tipo: 'cotizacion' }), b({ tipo: 'factura', estado: 'borrador' }), b({ tipo: 'cuenta_cobro', emisor: 'p' })]).toEqual([true, true, true, true, true])
  expect([b({ tipo: 'factura' }), b({ tipo: 'nota_credito' }), b({ tipo: 'factura', estado: 'anulado' }), b({ tipo: 'cuenta_cobro', emisor: 'p', firmado: true })]).toEqual([false, false, false, false])
})
