import { describe, expect, it } from 'vitest'
import { saldo, totales } from './calculo'
import { cufe, generarXml, validarFiscal } from './dian'
import { combinarEmpresa, convertir, enlaceWhatsapp, nuevoDocumento, sinTercero, pagoTexto, siguienteNumero } from './documentos'
import { conEntrega, entregaInicial } from './entrega'
import { conEstado, estadoTexto } from './estado'
import { dv, enLetras, enParrafos, MUNICIPIOS, paraPdf, sumarDias } from './formato'
import { componer, conLineas, legalDesde, pendientes, PLANTILLAS, variables } from './plantillas'
import { empresaDemo, tercerosDemo } from '../data/demo'
import { ponerImagenes, refsDe, sacarImagenes } from '../data/archivos'
import { leerConfig } from '../data/nube.config'
import { conciliar } from '../data/store'
import type { Linea, Tercero } from './types'

const l = (p: Partial<Linea>): Linea => ({ id: '1', nombre: 'X', unidad: 'Unidad', cantidad: 1, precio: 0, descuento: 0, iva: 19, ...p })
const e = empresaDemo(), [t] = tercerosDemo(e.id)

describe('formato', () => {
  it('calcula el DV del NIT', () => { expect(dv('800197268')).toBe('4'); expect(dv('860002964')).toBe('4') })
  it('escribe valores en letras', () => {
    expect(enLetras(1)).toBe('Un peso M/CTE')
    expect(enLetras(1000000)).toBe('Un millón de pesos M/CTE')
    expect(enLetras(21000)).toBe('Veintiún mil pesos M/CTE')
    expect(enLetras(1234567.5)).toBe('Un millón doscientos treinta y cuatro mil quinientos sesenta y siete pesos con cincuenta centavos M/CTE')
    expect(enLetras(100100101)).toBe('Cien millones cien mil ciento un pesos M/CTE')
    expect(enLetras(2000000000)).toBe('Dos mil millones de pesos M/CTE')
  })
  it('trae los municipios del DANE', () => { expect(MUNICIPIOS).toHaveLength(1122); expect(MUNICIPIOS.find((m) => m.codigo === '54001')?.nombre).toBe('Cúcuta') })
  it('adapta símbolos médicos al PDF', () => expect(paraPdf('SpO₂ ≥ 95% a 25 °C, 10 μL, nin\u0303o ✅')).toBe('SpO2 >= 95% a 25 °C, 10 µL, niño '))
  it('separa condiciones en párrafos', () => expect(enParrafos('- Uno\n• Dos que sigue\nen otro renglón\n\nTres.\nincluye cuatro')).toEqual(['Uno', 'Dos que sigue en otro renglón', 'Tres.', 'incluye cuatro']))
  it('suma días entre años', () => expect(sumarDias('2026-12-28', 15)).toBe('2027-01-12'))
})

describe('cálculo', () => {
  it('totaliza por tarifa, descuento y retenciones', () => {
    const T = totales([l({ cantidad: 2, precio: 1000000, descuento: 10 }), l({ precio: 500000, iva: 'EXC' }), l({ precio: 100000, iva: 5 })], [{ tipo: 'fuente', tarifa: 2.5 }, { tipo: 'iva', tarifa: 15 }, { tipo: 'ica', tarifa: 5 }])
    expect(T).toMatchObject({ bruto: 2600000, descuento: 200000, subtotal: 2400000, iva: 347000, total: 2747000 })
    expect(T.retenciones.map((r) => r.valor)).toEqual([60000, 52050, 12000])
    expect(T.neto).toBe(2622950)
    expect(T.porTarifa.map((p) => p.tarifa)).toEqual([19, 5, 'EXC'])
  })
  it('redondea centavos sin error binario', () => expect(totales([l({ cantidad: 3, precio: 1.005, iva: 'EXC' })]).total).toBe(3.02))
  it('descuenta recibos y notas del saldo', () => {
    const f = { ...nuevoDocumento(e, 'factura'), estado: 'emitido' as const, lineas: [l({ precio: 100000 })] }
    const rc = { ...convertir(f, 'recibo', e, 119000), valor: 19000, estado: 'emitido' as const }
    const nc = { ...convertir(f, 'nota_credito', e), lineas: [l({ precio: 50000 })], estado: 'emitido' as const }
    expect(saldo(f, [f, rc, nc])).toBe(40500)
    expect(saldo(f, [f, { ...rc, estado: 'anulado' }])).toBe(119000)
  })
})

describe('DIAN', () => {
  it('reproduce el CUFE del ejemplo oficial del Anexo Técnico', async () => {
    expect(await cufe({ numero: '323200000129', fecha: '2019-01-16', hora: '10:53:10-05:00', subtotal: 1500000, iva: 285000, total: 1785000, nitEmisor: '700085371', idAdquirente: '800199436', clave: '693ff6f2a553c3646a063436fd4dd9ded0311471', ambiente: '1' }))
      .toBe('8bb918b19ba22a694f1da11c643b5e9de39adf60311cf179179e9b33381030bcd4c3c3f156c506ed5908f9276f5bd9b4')
  })
  it('valida antes de emitir', () => {
    const d = { ...nuevoDocumento(e, 'factura'), lineas: [l({ precio: 1000 })] }
    expect(validarFiscal(d, e, t)).toEqual([])
    expect(validarFiscal(d, { ...e, responsableIva: 'no' }, t)[0]).toMatch(/no responsable de IVA/)
    expect(validarFiscal(d, { ...e, responsableIva: 'sin_definir' }, t)).toHaveLength(1)
    expect(validarFiscal({ ...d, lineas: [] }, e, undefined)).toHaveLength(2)
    const res = { numero: '1876', fecha: '2026-01-01', prefijo: 'FE', desde: 100, hasta: 200, vigenciaDesde: '2020-01-01', vigenciaHasta: '2099-01-01', claveTecnica: 'k' }
    const er = { ...e, dian: { ...e.dian, resolucion: res } }
    expect(siguienteNumero(er, 'factura').numero).toBe('FE100')
    expect(validarFiscal(d, { ...er, numeracion: { ...e.numeracion, factura: { prefijo: 'FV', siguiente: 201 } } }, t)[0]).toMatch(/agotó/)
  })
  it('numera sin saltos', () => { const a = siguienteNumero(e, 'remision'); const b = siguienteNumero(a.empresa, 'remision'); expect(b.consecutivo).toBe(a.consecutivo + 1) })
  it('genera XML con los textos escapados', async () => {
    const d = { ...nuevoDocumento(e, 'factura'), estado: 'emitido' as const, numero: 'FV1', lineas: [l({ nombre: 'A & <B>', precio: 1000, descuento: 5 })] }
    const x = await generarXml(d, e, t)
    expect(x).toContain('A &amp; &lt;B&gt;'); expect(x).toContain('<cbc:PayableAmount currencyID="COP">1130.50</cbc:PayableAmount>')
    const nc = { ...convertir(d, 'nota_credito', e), numero: 'NC1', estado: 'emitido' as const }
    expect(await generarXml(nc, e, t, d)).toContain('<cac:BillingReference>')
  })
})

it('arma los datos de pago y el enlace de WhatsApp', () => {
  expect(pagoTexto(e)).toContain('Llave Bre-B: @EJEMPLO01'); expect(pagoTexto(e)).toContain('WhatsApp 300 000 0000')
  expect(enlaceWhatsapp('300 000 0000', 'a b')).toBe('https://wa.me/573000000000?text=a%20b')
})

describe('plantillas', () => {
  it('todas las variables existen', () => {
    for (const p of PLANTILLAS) {
      const d = legalDesde(p, nuevoDocumento(e, 'legal'), undefined, t)
      d.campos = Object.fromEntries(p.campos.map((c) => [c.k, c.tipo === 'fecha' ? '2026-01-01' : c.tipo === 'valor' ? '1000' : 'dato']))
      expect(pendientes(p.cuerpo, variables(d, e, t)), p.id).toEqual([])
      expect(componer(p.cuerpo, variables(d, e, t)).some((b) => b.texto.includes('{{'))).toBe(false)
    }
  })
  it('deja una línea en los datos vacíos', () => expect(componer('Hola {{x}}', {})[0].texto).toBe('Hola ______________'))
})

describe('nube', () => {
  it('saca las imágenes del registro y las devuelve intactas', () => {
    const foto = 'data:image/jpeg;base64,' + 'A'.repeat(900), x = { a: foto, l: [{ imagen: foto, nombre: 'data: corto' }], n: null, u: undefined, k: 3 }
    const y = sacarImagenes(x, () => 'archivo:abc-1:2')
    expect(JSON.stringify(y)).not.toContain('AAAA'); expect(refsDe(y)).toEqual(['archivo:abc-1:2'])
    expect(ponerImagenes(y, () => foto)).toEqual(x); expect(ponerImagenes(y, () => undefined)).toEqual(y)
  })
  it('lee la configuración tal como la entrega Firebase', () => {
    expect(leerConfig('const firebaseConfig = {\n  apiKey: "AIza-1",\n  authDomain: "x.firebaseapp.com",\n  projectId: "x",\n  appId: "1:2:web:3"\n};')).toEqual({ apiKey: 'AIza-1', authDomain: 'x.firebaseapp.com', projectId: 'x', appId: '1:2:web:3' })
    expect(leerConfig('{"apiKey":"k","projectId":"p"}')?.projectId).toBe('p'); expect(leerConfig('')).toBeUndefined()
  })
  it('un respaldo viejo no retrocede numeración ni toca lo emitido', () => {
    const vivo = { ...e, numeracion: { ...e.numeracion, factura: { prefijo: 'FV', siguiente: 9 } } }, viejo = { ...e, numeracion: { ...e.numeracion, factura: { prefijo: 'FV', siguiente: 2 } } }
    const eq = { personas: [], apps: [], clientesApp: [], pagos: [], actividades: [] }
    const b = nuevoDocumento(e, 'factura'), otro = nuevoDocumento(e, 'cotizacion')
    const r = conciliar({ ...eq, empresas: [viejo], terceros: [], productos: [], documentos: [b, otro] }, { ...eq, empresas: [vivo], terceros: [], productos: [], documentos: [{ ...b, estado: 'emitido', numero: 'FV8' }] })
    expect(r.empresas[0].numeracion.factura.siguiente).toBe(9); expect(r.documentos).toEqual([otro])
  })
  it('guardar la empresa solo aplica lo que se cambió en el formulario', () => {
    const vigente = { ...e, web: 'otro-equipo', numeracion: { ...e.numeracion, factura: { prefijo: 'FV', siguiente: 30 } } }
    const r = combinarEmpresa(e, { ...e, lema: 'nuevo', logo: undefined, numeracion: { ...e.numeracion, recibo: { prefijo: 'RC', siguiente: 50 } } }, vigente)
    expect(r.web).toBe('otro-equipo'); expect(r.lema).toBe('nuevo'); expect(r.numeracion.factura.siguiente).toBe(30); expect(r.numeracion.recibo.siguiente).toBe(50)
  })
})

describe('entrega e instalación', () => {
  const con = { lugar: 'Calle 1', plazo: '45 días hábiles desde el anticipo', instalacion: 'Incluida' }
  const cot = { ...nuevoDocumento(e, 'cotizacion'), entrega: con }, p = PLANTILLAS.find((x) => x.id === 'compraventa')!
  it('los productos elegidos reemplazan la línea en blanco y suman el valor del contrato', () => {
    const p = PLANTILLAS.find((x) => x.id === 'compraventa')!, c = legalDesde(p, nuevoDocumento(e, 'legal'), undefined, t), texto = (d: typeof c) => componer(d.cuerpo!, variables(d, e, t)).map((b) => b.texto).join('\n')
    expect(texto(c)).toContain('siguientes bienes: ___')
    expect(componer(c.cuerpo!, variables(c, e, { ...t, nombre: '' }))[0].texto).toContain('y ______________, con domicilio')
    const l = [{ id: '1', nombre: 'Equipo', unidad: 'Unidad', cantidad: 2, precio: 1000000, descuento: 0, iva: 'EXC' } as Linea], x = { ...c, ...conLineas(c, { lineas: l }) }
    expect(x.campos!.valor).toBe('2000000'); expect(texto(x)).toMatch(/siguientes bienes:$/m)
    expect(conLineas({ ...c, campos: { ...c.campos, valor: '8900000' } }, { lineas: l }).campos).toBeUndefined()
  })
  it('un equipo usado se declara, y con una aclaración no se afirma que todo esté perfecto', () => {
    expect(estadoTexto({ condicion: 'usado' })!.frase).toMatch(/perfectamente/); expect(estadoTexto({ condicion: 'usado', condicionNota: 'Rayón en la tapa' })!.frase).toBe('Revisado antes de la venta. Se informa al cliente: Rayón en la tapa.')
    expect(estadoTexto({ condicion: 'usado', condicionNota: 'x' })!.sello).not.toMatch(/100/); expect(estadoTexto({})).toBeUndefined()
    const p = PLANTILLAS.find((x) => x.id === 'compraventa')!, c = legalDesde(p, nuevoDocumento(e, 'legal'), undefined, t), l = { id: '1', nombre: 'Equipo', unidad: 'Unidad', cantidad: 1, precio: 1, descuento: 0, iva: 'EXC' } as Linea
    const ver = (x: Linea) => { const d = { ...c, lineas: [x] }; return conEstado(componer(d.cuerpo!, variables(d, e, t)), d).map((b) => b.texto) }
    expect(ver(l)).not.toContain('Estado de los bienes'); const u = ver({ ...l, condicion: 'usado' })
    expect(u.indexOf('Estado de los bienes')).toBe(u.indexOf('Valor') - 3); expect(u.join(' ')).not.toMatch(/Entregar bienes nuevos/)
  })
  it('oculta el proveedor solo en la orden de compra', () => { const o = nuevoDocumento(e, 'orden_compra'), p = { nombre: 'X' } as Tercero; expect([sinTercero(o), sinTercero(o, p), sinTercero({ ...o, ocultarTercero: true }, p), sinTercero({ ...cot, ocultarTercero: true }, p)]).toEqual([true, false, true, false]) })
  it('pasa a la factura pero no a la orden de compra', () => { expect(convertir(cot, 'factura', e).entrega).toEqual(con); expect(convertir(cot, 'orden_compra', e).entrega).toBeUndefined(); expect(nuevoDocumento(e, 'orden_compra').mostrarImagenes).toBe(true) })
  it('entra al contrato como cláusula sin repetir lugar ni plazo', () => {
    const c = legalDesde(p, nuevoDocumento(e, 'legal'), cot, t), base = componer(c.cuerpo!, variables(c, e, t)), b = conEntrega(base, c)
    expect(c.campos).toMatchObject({ entrega: '45 días hábiles', lugar: 'Calle 1' })
    expect(b).toHaveLength(base.length + 2); expect(b.filter((x) => x.tipo === 'titulo').at(-2)?.texto).toContain('adicionales'); expect(b.map((x) => x.texto).join()).not.toContain('**Plazo')
  })
  it('usa las condiciones guardadas y la dirección de quien recibe', () => {
    const e2 = { ...e, entregaBase: { compra: { transporte: 'Propio' } } }
    expect(nuevoDocumento(e2, 'orden_compra').entrega).toEqual({ transporte: 'Propio' })
    expect(entregaInicial({ tipo: 'orden_compra' }, e2, t).lugar).toContain(e.direccion!); expect(entregaInicial({ tipo: 'cotizacion' }, e2, t).lugar).toContain(t.direccion!)
  })
})
