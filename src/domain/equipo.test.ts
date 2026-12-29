import { describe, expect, it } from 'vitest'
import type { ClienteApp, Documento, Empresa, PagoApp, Persona } from './types'
import { totales } from './calculo'
import { nuevoDocumento, numeracionInicial } from './documentos'
import { basicoDe, COMISION, camposApp, comision, cuentaDeCobro, empresaPublica, finEtapa, iniciales, periodos, personaNueva, productoPublico, resumen, valorPlan } from './equipo'
import { appDe, CATALOGO, marcaDe, modeloDe, conPlanesVigentes, planesViejos } from './catalogoApps'
import { avance, ganancias, bonosPorCobrar, clausula, conIncentivos, equivale, primerPago, recomendado, simular } from './incentivos'
import { avanzarA, cartera, contactado, etapaDe, mensajeCobro, mensajeVenta, metricas, mover, nivelCobro, PASOS } from './ventas'
import { escribir, FORMULAS } from './guiones'
import { sumarMes } from './formato'

const p: Persona = { ...personaNueva('e', '2027-01-04'), pctNuevo: 15, pctAlto: 0, pctRecaudo: 5, pctTarde: undefined, gracia: 3, id: 'p', nombre: 'Ana María Pérez Gil', numeroId: '123', serie: 'AP' }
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
    expect(totales(d.lineas).total).toBe(600000 + 40000); expect(d.informe!.map((x) => [x.titulo, x.items.length])).toEqual([['Publicaciones en redes sociales', 1], ['Clientes con pago recibido', 2]])
    expect(d.empresaSnap!.nombre).toBe(p.nombre); expect(d.terceroSnap!.nombre).toBe('Empresa'); expect(JSON.stringify(d)).not.toMatch(/secreto|mi-firma/)
  })
  it('el básico se paga todos los meses y en proporción si el contrato termina antes', () => {
    const [ini, seg] = periodos(p, '2027-02-20'); expect([ini, seg].map((x) => totales(cuentaDeCobro(p, e, x, nada, '2027-03-03').lineas).total)).toEqual([600000, 600000])
    expect(basicoDe({ ...p, fin: '2027-02-16' }, seg)).toBe(300000); expect(basicoDe({ ...p, fin: '2027-12-31' }, seg)).toBe(600000)
    expect(totales(cuentaDeCobro(p, e, ini, { ...nada, pagos: [pago({ clase: 'nuevo', fecha: '2027-01-10' })] }, '2027-02-03').lineas).total).toBe(600000)
expect(simular({ ...p, ...COMISION }, recomendado('')).map((x) => [x.ventas, x.comision, x.gana, x.queda])).toEqual([[3000000, 300000, 1000000, 2000000], [4000000, 400000, 1200000, 2800000], [6000000, 600000, 1550000, 4450000], [7000000, 720000, 1670000, 5330000]])
  })
  it('una comisión confirmada tarde se cobra en el siguiente periodo y nunca dos veces', () => {
    const [, a, b] = periodos(p, '2027-03-10'), x = pago({}), y = pago({ fecha: '2027-02-12' }), z = pago({ fecha: '2027-03-10', corte: '2027-03-10' })
    const c = { ...cuentaDeCobro(p, e, a, { ...nada, pagos: [x, { ...y, confirmado: false }] }, '2027-03-03'), numero: 'CC-1', estado: 'emitido' as const }
    const ids = (docs: Documento[]) => cuentaDeCobro(p, e, b, { ...nada, documentos: docs, pagos: [x, y, z] }, '2027-04-03').lineas.flatMap((l) => l.productoId ?? [])
    expect(ids([c])).toEqual([y.id, z.id]); expect(ids([])).toEqual([z.id])
  })
  it('el equipo no recibe costos, firma ni datos de la DIAN', () => {
    expect(JSON.stringify(empresaPublica(e))).not.toMatch(/secreto|mi-firma/); expect(productoPublico({ costo: 5, nombre: 'x' } as never)).toEqual({ nombre: 'x' })
    expect(nuevoDocumento(empresaPublica(e), 'cotizacion').tipo).toBe('cotizacion')
  })
  it('calcula el plan de BioFutbol y llena el contrato', () => {
    const a = appDe(CATALOGO[0], 'e'); expect(a.planes.map((p) => p.mensual)).toEqual([79000, 139000, 240000, 450000]); expect(valorPlan(a, '201-500', 300)).toEqual({ implementacion: 0, mensual: 240000 })
    const viejo = { ...a, planes: [{ id: 'hasta100', nombre: 'Hasta 100 socios', mensual: 2500, implementacion: 350000, porUnidad: 'socios' }] }; expect([planesViejos(viejo), planesViejos(conPlanesVigentes(viejo)), planesViejos(a)]).toEqual([true, false, false])
    expect(camposApp(viejo, { planId: 'hasta100', unidades: 80, implementacion: 350000, mensual: 200000, corte: '2027-02-05' } as ClienteApp)).toMatchObject({ plan: 'Hasta 100 socios (80 socios al firmar)', mensual: '200000', corte: 'el día 5 de cada mes' })
    expect(iniciales('Ana María Pérez Gil')).toBe('AP'); expect(iniciales('Ana Gil')).toBe('AG')
  })
  it('todos los guiones salen completos', () => { for (const f of FORMULAS) { const g = escribir(f.id, { tema: 'T', publico: 'p', problema: '¿q?', beneficio: 'b', accion: 'a.' }); expect(g.escenas.length).toBeGreaterThan(2); expect(JSON.stringify(g)).not.toMatch(/undefined|\?\?|\.\./) } })
})

describe('incentivos', () => {
  const conExtras = (desde: string) => ({ desde, activo: true, niveles: [{ nombre: 'Bronce', ventas: 1200000, bono: 60000 }, { nombre: 'Plata', ventas: 2500000, bono: 150000 }, { nombre: 'Oro', ventas: 4000000, bono: 280000 }], cartera: { pct: 90, minimo: 5, bono: 40000 }, apps: { cuantas: 3, bono: 30000 } })
  const q: Persona = { ...p, incentivos: [conExtras('2027-02-03')] }, [ini, a, b] = periodos(q, '2027-03-20'), n = (valor: number, x: Partial<PagoApp> = {}) => pago({ clase: 'nuevo', valor, clienteId: crypto.randomUUID(), ...x })
  const ver = (pagos: PagoApp[], clientesApp: ClienteApp[] = [], per = a, hoy = '2027-03-10') => avance(q, per, { pagos, clientesApp }, hoy)
  it('paga solo la meta más alta, con dinero confirmado de clientes nuevos del periodo', () => {
    expect(ver([n(1199999)])!.total).toBe(0); expect(ver([n(1200000)])!.total).toBe(60000); expect(ver([n(1200000), n(1300000)])!.total).toBe(150000); expect(ver([n(9000000)])!.total).toBe(280000)
    const x = ver([n(1000000), n(500000, { confirmado: false }), n(5000000, { fecha: '2027-03-05' }), pago({ valor: 9000000 })])!; expect([x.ventas, x.espera, x.nivel, x.falta, x.total]).toEqual([1000000, 500000, -1, 200000, 0])
  })
  it('sin programa, en pausa o en la etapa inicial no hay bono', () => {
    expect(avance(p, a, nada, '2027-03-10')).toBeUndefined(); expect(ver([n(5000000, { fecha: '2027-01-10' })], [], ini)).toBeUndefined()
    expect(avance({ ...q, incentivos: conIncentivos(q, { ...conExtras('2027-03-03'), activo: false }) }, b, nada, '2027-03-10')).toBeUndefined()
  })
  it('la cartera al día exige el mínimo y cuenta a quien no pagó, aunque se retire', () => {
    const l = Array.from({ length: 9 }, () => pago({ corte: '2027-02-10', fecha: '2027-02-12' })), debe = { id: 'x', encargado: 'p', corte: '2027-02-10', estado: 'retirado' } as ClienteApp
    expect(ver(l.slice(0, 4))!.cartera.cumple).toBe(false); expect(ver(l, [debe])!.cartera).toEqual({ aTiempo: 9, total: 10, cumple: true }); expect(ver(l, [debe, debe])!.cartera.cumple).toBe(false)
    expect(ver([...l.slice(0, 8), pago({ corte: '2027-02-10', fecha: '2027-02-14' })])!.cartera.cumple).toBe(false)
  })
  it('vender varias apps suma solo si se cumple la primera meta', () => {
    const l = (v: number) => ['A', 'B', 'C'].map((app) => n(v, { app })); expect(ver(l(100000))!.total).toBe(0); expect(ver(l(400000))!.bonos.map((x) => x.valor)).toEqual([60000, 30000])
  })
  it('el bono entra a la cuenta al terminar el periodo, y un pago confirmado tarde paga solo la diferencia', () => {
    const uno = n(1300000), dos = n(1300000, { confirmado: false }), o = { ...nada, pagos: [uno, dos] }
    expect(bonosPorCobrar(q, a, o, '2027-02-20')).toEqual([]); const c = { ...cuentaDeCobro(q, e, a, o, '2027-03-03'), numero: 'CC-1', estado: 'emitido' as const }
    expect(totales(c.lineas).total).toBe(600000 + 195000 + 60000)
    const tarde = { ...o, pagos: [uno, { ...dos, confirmado: true }], documentos: [c] }; expect(bonosPorCobrar(q, b, tarde, '2027-04-03').map((x) => x.valor)).toEqual([90000])
    const c2 = { ...cuentaDeCobro(q, e, b, tarde, '2027-04-03'), numero: 'CC-2', estado: 'emitido' as const }, d = periodos(q, '2027-04-10')[3]
    expect(bonosPorCobrar(q, d, { ...tarde, documentos: [c, c2] }, '2027-05-05')).toEqual([])
  })
  it('cambiar las metas no toca los periodos terminados', () => {
    const alto = { ...conExtras('2027-03-03'), niveles: [{ nombre: 'X', ventas: 1, bono: 999 }] }, r: Persona = { ...q, incentivos: conIncentivos(q, alto) }
    expect(avance(r, a, { ...nada, pagos: [n(1200000)] }, '2027-03-20')!.total).toBe(60000); expect(avance(r, b, { ...nada, pagos: [n(1200000, { fecha: '2027-03-05' })] }, '2027-03-20')!.total).toBe(999)
  })
  it('los valores de la empresa: 100 mil desde 3 millones, 200 mil desde 4 y 350 mil desde 6', () => {
    const r: Persona = { ...p, incentivos: [recomendado('2027-02-03')] }, t = (v: number) => avance(r, a, { ...nada, pagos: ['A', 'B', 'C'].map((app) => n(v / 3, { app })) }, '2027-03-10')!.total
    expect([2999997, 3000000, 4000002, 6000000, 9000000].map(t)).toEqual([0, 100000, 200000, 350000, 350000]); expect(clausula(recomendado(''))).toContain('$ 100.000 si al menos el 90% de las mensualidades del periodo se paga a más tardar 8 días')
  })
  it('la propuesta recomendada nunca pasa del 7 % de lo que entra', () => {
    for (const x of simular(p, recomendado(''))) expect(x.pct).toBeLessThanOrEqual(7); expect(clausula(recomendado(''))).toContain('Meta Oro'); expect(clausula(undefined)).toContain('No se pactan')
    const fut = appDe(CATALOGO[0], 'e'); expect(primerPago(fut)).toBe(139000); expect(equivale(1200000, [fut])[0].n).toBe(9)
  })
})
describe('comisión de 10 %, y de 12 % solo sobre lo que pase de 6 millones', () => {
  const q: Persona = { ...p, ...COMISION }, r: Persona = { ...q, incentivos: [recomendado('2027-02-03')] }, [ini, a, b] = periodos(q, '2027-03-20'), n = (valor: number, x: Partial<PagoApp> = {}) => pago({ clase: 'nuevo', valor, clienteId: crypto.randomUUID(), ...x }), g = (l: PagoApp[], per = a, z = r) => ganancias(z, per, { pagos: l, clientesApp: [] }, '2027-03-20')
  it('separa la parte que pasa, solo en su mes', () => {
    expect(g([n(6000000)])).toMatchObject({ comBase: 600000, exceso: 0, comExtra: 0, total: 1550000 }); expect(g([n(3000000), n(4000000)])).toMatchObject({ base: 6000000, exceso: 1000000, comBase: 600000, comExtra: 120000, bonos: 350000, detalleBono: 'Meta Oro', total: 1670000 })
    const l = [n(7000000), n(1000000, { fecha: '2027-03-05' }), pago({ valor: 200000 })]; expect(g(l, b).total).toBe(700000); expect(g(l).comRecaudo).toBe(2000)
    expect(g([n(5000000), n(2000000, { confirmado: false })])).toMatchObject({ total: 1300000, potencial: 1670000 }); expect(g([n(7000000, { fecha: '2027-01-10' })], ini)).toMatchObject({ total: 600000, potencial: 600000, inicial: true })
  })
  it('mensualidades: 1 % en la fecha o antes, 0,5 % hasta 8 días después y nada desde el día 9', () => {
    const v = (fecha: string) => comision(pago({ fecha, corte: '2027-02-10', valor: 200000 }), q).valor
    expect(['2027-02-05', '2027-02-10', '2027-02-11', '2027-02-18', '2027-02-19'].map(v)).toEqual([2000, 2000, 1000, 1000, 0])
    expect(g([pago({ corte: '2027-02-10', fecha: '2027-02-10' }), pago({ corte: '2027-02-10', fecha: '2027-02-15' }), pago({ corte: '2027-02-10', fecha: '2027-02-25' })])).toMatchObject({ cobros: { puntual: 200000, tarde: 200000 }, comRecaudo: 3000, total: 603000 })
  })
  it('cartera al 90 %: 100 mil adicionales, contando a tiempo hasta el día 8', () => {
    const m = (fecha: string) => pago({ corte: '2027-02-10', fecha, valor: 100000 }), l = [...Array.from({ length: 8 }, () => m('2027-02-10')), m('2027-02-18')]
    expect(g([...l, m('2027-02-19')])).toMatchObject({ bonos: 100000, detalleBono: 'cartera al día', total: 600000 + 8000 + 500 + 100000 }); expect(g([...l, m('2027-02-19'), m('2027-02-20')]).bonos).toBe(0); expect(g(l).bonos).toBe(0); l.push(m('2027-02-11')); expect(g([n(3000000), ...l]).bonos).toBe(200000)
    expect(totales(cuentaDeCobro(r, e, a, { ...nada, pagos: l }, '2027-03-03').lineas).total).toBe(g(l).total)
  })
  it('la cuenta de cobro da lo mismo que ve en pantalla', () => {
    for (const l of [[n(1000000)], [n(3500000), pago({}), pago({ corte: '2027-02-10', fecha: '2027-02-15' })], [n(6500000)], [n(4000000), n(5000000), pago({ valor: 333333 })]]) expect(totales(cuentaDeCobro(r, e, a, { ...nada, pagos: l }, '2027-03-03').lineas).total).toBeCloseTo(g(l).total, 1)
  })
  it('si un pago confirmado tarde hace pasar la meta, cobra lo que falta una sola vez', () => {
    const uno = n(5000000), dos = n(2000000, { confirmado: false }), suma = (d: Documento) => totales(d.lineas).total - 600000, emitir = (d: Documento, numero: string) => ({ ...d, numero, estado: 'emitido' as const })
    const c1 = emitir(cuentaDeCobro(q, e, a, { ...nada, pagos: [uno, dos] }, '2027-03-03'), 'CC-1'); expect(suma(c1)).toBe(500000)
    const o = { ...nada, pagos: [uno, { ...dos, confirmado: true }], documentos: [c1] }, c2 = emitir(cuentaDeCobro(q, e, b, o, '2027-04-03'), 'CC-2'); expect(suma(c2)).toBe(220000)
    expect(suma(cuentaDeCobro(q, e, periodos(q, '2027-04-10')[3], { ...o, documentos: [c1, c2] }, '2027-05-05'))).toBe(0)
  })
})
describe('apps, ventas y cobros', () => {
  const app = appDe(CATALOGO[1], 'e'), c = { id: 'c', nombre: 'Ambulancias Uno', contacto: 'Ana Ruiz', estado: 'prospecto', mensual: 498000, implementacion: 0, encargado: 'p' } as ClienteApp
  it('cada app tiene color propio y las creadas antes toman su marca por el nombre', () => {
    expect(new Set(CATALOGO.map((m) => m.color)).size).toBe(CATALOGO.length); expect(modeloDe({ nombre: 'Biofutbol' })!.marca).toBe('biofutbol')
    expect(marcaDe({ ...app, marca: undefined, color: undefined })).toMatchObject({ logo: 'biosos', color: '#D81E45' }); expect(marcaDe({ ...app, color: '#111111' }).color).toBe('#111111')
    for (const m of CATALOGO) expect(new Set(appDe(m, 'e').planes.map((x) => x.id)).size).toBe(m.planes.length)
  })
  it('la venta avanza con fecha de próximo contacto y no retrocede sola', () => {
    const d = contactado(c, '2027-02-01'); expect([etapaDe(c), d.etapa, d.seguimiento, d.historial!.length]).toEqual(['nuevo', 'contactado', '2027-02-03', 1])
    expect(avanzarA(mover(d, 'cierre', '2027-02-01'), 'propuesta', '2027-02-02', 'x').etapa).toBe('cierre'); expect(avanzarA({ ...c, estado: 'activo' }, 'demo', '2027-02-02', 'x').estado).toBe('activo')
    for (const x of PASOS) expect(mensajeVenta({ ...c, etapa: x.id }, app, { yo: 'Ana', empresa: 'Bio' })).toMatch(/^Hola Ana\. /)
  })
  it('clasifica los cobros según los días y la gracia', () => {
    const z = (corte: string) => nivelCobro({ ...c, estado: 'activo', corte }, '2027-02-10', 3); expect(['2027-02-06', '2027-02-07', '2027-02-10', '2027-02-15', '2027-02-16'].map(z)).toEqual(['vencido', 'gracia', 'hoy', 'pronto', 'dia'])
    expect(nivelCobro(c, '2027-02-10', 3)).toBeUndefined(); expect(mensajeCobro({ ...c, corte: '2027-02-06' }, 'BioSOS', 'vencido', '2027-02-10', 'Nequi 1')).toContain('hace 4 días')
  })
  it('la cartera separa lo que aún paga comisión de lo que ya no', () => {
    const z = (corte: string) => ({ ...c, estado: 'activo', corte, mensual: 100000 }) as ClienteApp, x = cartera(['2027-02-12', '2027-02-10', '2027-02-09', '2027-02-02', '2027-02-01'].map(z), [pago({ valor: 300000, fecha: '2027-02-05' }), pago({ fecha: '2027-01-05' })], '2027-02-01', '2027-02-10', COMISION)
    expect(x.tramos.map((t) => [t.clientes, t.valor, t.gana])).toEqual([[2, 200000, 2000], [2, 200000, 1000], [1, 100000, 0]]); expect([x.recuperado, x.pendiente, x.pct, x.gana]).toEqual([300000, 300000, 50, 3000])
    expect(cartera([], [], '2027-02-01', '2027-02-10').pct).toBe(100)
  })
  it('las métricas suman solo lo confirmado', () => {
    expect(metricas([{ ...c, estado: 'activo', corte: '2027-02-01' }, c], [pago({}), pago({ confirmado: false }), pago({ clase: 'nuevo', valor: 5 })], '2027-02-01', '2027-02-28', '2027-02-10')).toMatchObject({ activos: 1, interesados: 1, mensual: 498000, nuevos: 1, ventas: 5, recaudado: 200005, vencido: 498000, aTiempo: 100 })
  })
})
describe('contrato de una app', () => {
  it('no escribe valores en cero', async () => {
    const { variables } = await import('./plantillas'), v = (valor: string, mensual: string) => variables({ plantilla: 'app', campos: { valor, mensual }, lineas: [], fecha: '2027-02-01' } as unknown as Documento, e).precio_app
    expect(v('0', '130000')).toContain('no tiene costo'); expect(v('79000', '0')).toMatch(/^El servicio tiene un valor único/); expect(v('350000', '200000')).not.toContain('no tiene costo'); expect(v('', '')).not.toContain('no tiene costo')
  })
})
