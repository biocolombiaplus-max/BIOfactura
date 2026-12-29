import { describe, expect, it } from 'vitest'
import type { ClienteApp, Documento, Empresa, PagoApp, Persona } from './types'
import { totales } from './calculo'
import { nuevoDocumento, numeracionInicial } from './documentos'
import { biofutbol, camposApp, comision, cuentaDeCobro, empresaPublica, finEtapa, iniciales, periodos, personaNueva, productoPublico, resumen, valorPlan } from './equipo'
import { escribir, FORMULAS } from './guiones'
import { sumarMes } from './formato'

const p: Persona = { ...personaNueva('e', '2027-01-04'), id: 'p', nombre: 'Ana María Pérez Gil', numeroId: '123', serie: 'AP' }
const e = { id: 'e', nombre: 'Empresa', tipoPersona: 'natural', tipoId: '31', numeroId: '900', responsableIva: 'no', responsabilidades: [], colorPrimario: '#000000', colorAcento: '#111111', firma: 'mi-firma', numeracion: numeracionInicial(), dian: { ambiente: 'pruebas', softwareId: 's', pin: 'secreto' } } as unknown as Empresa
const pago = (x: Partial<PagoApp>): PagoApp => ({ id: crypto.randomUUID(), empresaId: 'e', creado: '', actualizado: '', encargado: 'p', clienteId: 'c', cliente: 'Club', app: 'BioFutbol', clase: 'mensualidad', valor: 200000, fecha: '2027-02-10', corte: '2027-02-10', confirmado: true, ...x })
const nada = { actividades: [], documentos: [], clientesApp: [], pagos: [] }

describe('equipo', () => {
  it('la etapa inicial dura 30 días y luego sigue de mes en mes, sin huecos', () => {
    expect(finEtapa(p)).toBe('2027-02-02')
    expect(periodos(p, '2027-04-10').map((x) => [x.desde, x.hasta])).toEqual([['2027-01-04', '2027-02-02'], ['2027-02-03', '2027-03-02'], ['2027-03-03', '2027-04-02'], ['2027-04-03', '2027-05-02']])
    expect(periodos(p, '2027-01-10')).toHaveLength(1); expect(sumarMes('2027-01-31')).toBe('2027-02-28')
  })
  it('paga 15 % por cliente nuevo y 5 % si el cliente paga hasta 3 días después del corte', () => {
    expect(comision(pago({ clase: 'nuevo', valor: 600000 }), p).valor).toBe(90000)
    expect(comision(pago({ fecha: '2027-02-08' }), p).valor).toBe(10000); expect(comision(pago({ fecha: '2027-02-13' }), p).valor).toBe(10000)
    expect(comision(pago({ fecha: '2027-02-14' }), p).valor).toBe(0)
  })
  it('en la etapa inicial no hay comisión, y sin confirmar no suma', () => {
    expect(comision(pago({ clase: 'nuevo', fecha: '2027-02-02' }), p).valor).toBe(0); expect(comision(pago({ clase: 'nuevo', fecha: '2027-02-03' }), p).valor).toBe(30000)
    const r = resumen(p, [pago({}), pago({ confirmado: false }), pago({ encargado: 'otra' })], '2027-02-03', '2027-03-02'); expect([r.ganado, r.porConfirmar, r.lista.length]).toEqual([10000, 10000, 2])
  })
  it('la cuenta de cobro suma honorarios o comisiones y trae las actividades hechas', () => {
    const [ini, seg] = periodos(p, '2027-02-20'), act = { id: 'a', empresaId: 'e', creado: '', actualizado: '', encargado: 'p', clase: 'publicacion' as const, titulo: 'Reel', fecha: '2027-02-05', estado: 'publicada', redes: ['tiktok' as const] }
    expect(totales(cuentaDeCobro(p, e, ini, nada, '2027-02-02').lineas).total).toBe(600000)
    const d = cuentaDeCobro(p, e, seg, { ...nada, pagos: [pago({}), pago({ clase: 'nuevo' }), pago({ confirmado: false })], actividades: [act, { ...act, estado: 'idea' }, { ...act, encargado: 'x' }] }, '2027-03-02')
    expect(totales(d.lineas).total).toBe(40000); expect(d.informe!.map((x) => [x.titulo, x.items.length])).toEqual([['Publicaciones en redes sociales', 1], ['Clientes con pago recibido', 2]])
    expect(d.empresaSnap!.nombre).toBe(p.nombre); expect(d.terceroSnap!.nombre).toBe('Empresa'); expect(JSON.stringify(d)).not.toMatch(/secreto|mi-firma/)
  })
  it('una comisión confirmada tarde se cobra en el siguiente periodo y nunca dos veces', () => {
    const [, a, b] = periodos(p, '2027-03-10'), x = pago({}), y = pago({ fecha: '2027-02-12' }), z = pago({ fecha: '2027-03-10', corte: '2027-03-10' })
    const c = { ...cuentaDeCobro(p, e, a, { ...nada, pagos: [x, { ...y, confirmado: false }] }, '2027-03-03'), numero: 'CC-1', estado: 'emitido' as const }
    const ids = (docs: Documento[]) => cuentaDeCobro(p, e, b, { ...nada, documentos: docs, pagos: [x, y, z] }, '2027-04-03').lineas.map((l) => l.productoId)
    expect(ids([c])).toEqual([y.id, z.id]); expect(ids([])).toEqual([z.id])
  })
  it('el equipo no recibe costos, firma ni datos de la DIAN', () => {
    expect(JSON.stringify(empresaPublica(e))).not.toMatch(/secreto|mi-firma/); expect(productoPublico({ costo: 5, nombre: 'x' } as never)).toEqual({ nombre: 'x' })
    expect(nuevoDocumento(empresaPublica(e), 'cotizacion').tipo).toBe('cotizacion')
  })
  it('calcula el plan de BioFutbol y llena el contrato', () => {
    const a = biofutbol('e'); expect(valorPlan(a, 'hasta100', 80)).toEqual({ implementacion: 350000, mensual: 200000 })
    expect(camposApp(a, { planId: 'hasta100', unidades: 80, implementacion: 350000, mensual: 200000, corte: '2027-02-05' } as ClienteApp)).toMatchObject({ plan: 'Hasta 100 socios (80 socios al firmar)', mensual: '200000', corte: 'el día 5 de cada mes' })
    expect(iniciales('Ana María Pérez Gil')).toBe('AP'); expect(iniciales('Ana Gil')).toBe('AG')
  })
  it('todos los guiones salen completos', () => { for (const f of FORMULAS) { const g = escribir(f.id, { tema: 'T', publico: 'p', problema: '¿q?', beneficio: 'b', accion: 'a.' }); expect(g.escenas.length).toBeGreaterThan(2); expect(JSON.stringify(g)).not.toMatch(/undefined|\?\?|\.\./) } })
})
