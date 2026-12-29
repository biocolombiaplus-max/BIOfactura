import { describe, expect, it } from 'vitest'
import { conciliar, embudo, mensualidad, ponerMensualidad, type Club, type Origen } from './futbol'
import type { AppPropia, ClienteApp, PagoApp } from './types'

const t = (d: string) => Date.parse(d + 'T12:00:00'), app = { id: 'a', empresaId: 'e', nombre: 'BioFutbol', marca: 'biofutbol', enlaces: [], planes: [] } as unknown as AppPropia
const dueno: Origen = { app, uid: 'D', propietario: true, persona: (u) => (u === 'V' ? 'per' : undefined), cambio: (m) => (m === 'USD' ? 4000 : 0) }, ella: Origen = { ...dueno, uid: 'V', propietario: false }
const suyo: Club = { id: 'c1', clubNombre: 'Club Uno', repTelefono: '573001112233', plan: 'esencial', estado: 'activo', proximoPago: t('2026-03-09'), comercial: 'V', vendidoPor: 'V', comercialDesde: t('2026-01-08'), pagos: [{ fecha: t('2026-01-08'), valor: 139000, moneda: 'COP', por: 'V' }, { fecha: t('2026-02-07'), valor: 139000, moneda: 'COP', por: 'D', corte: t('2026-02-07') }] }
const mio: Club = { id: 'c2', clubNombre: 'Club Dos', plan: 'basico', estado: 'activo', proximoPago: t('2026-03-01'), pagos: [{ fecha: t('2026-02-01'), valor: 79000 }] }
const aplica = (r: ReturnType<typeof conciliar>, c: ClienteApp[] = [], p: PagoApp[] = []) => ({ c: [...c.filter((x) => !r.clientes.some((y) => y.id === x.id)), ...r.clientes], p: [...p.filter((x) => !r.pagos.some((y) => y.id === x.id) && !r.sobran.some((y) => y.id === x.id)), ...r.pagos] })

describe('clubes de BioFutbol en BIOfactura', () => {
  it('la mensualidad que pone el dueño es la que paga el club, tenga o no plan', () => {
    for (const x of [{ plan: undefined }, { plan: 'personalizado' }, { plan: 'basico' }, { plan: 'hasta100' }, { plan: undefined, numSocios: 900 }, { plan: undefined, numSocios: 150 }, { clubPais: 'Venezuela' }]) { const c = { ...mio, ...x }; expect(mensualidad({ ...c, ...ponerMensualidad(c, 95000) }).valor).toBe(95000) }
    expect(() => ponerMensualidad({ ...mio, deportistasPautados: 10, valorPorDeportista: 1500 }, 95000)).toThrow(/por deportista/)
  })
  it('la primera venta cuenta como cliente nuevo y las demás como mensualidad', () => {
    const r = conciliar([suyo, mio], [], [], dueno, 'x')
    expect(r.clientes.map((c) => [c.id, c.encargado, c.mensual, c.corte, c.captado])).toEqual([['bf-c1', 'per', 139000, '2026-03-09', true], ['bf-c2', undefined, 79000, '2026-03-01', false]])
    expect(r.pagos.map((p) => [p.clase, p.encargado, p.confirmado, p.corte])).toEqual([['nuevo', 'per', false, '2026-01-08'], ['mensualidad', 'per', true, '2026-02-07'], ['mensualidad', undefined, true, '2026-02-01']])
  })
  it('la persona de ventas solo trae lo suyo y nunca confirma', () => {
    const r = conciliar([suyo, mio], [], [], ella, 'x')
    expect(r.clientes.map((c) => c.id)).toEqual(['bf-c1']); expect(r.pagos.every((p) => !p.confirmado && p.encargado === 'per')).toBe(true)
  })
  it('repetir no cambia nada, venga de quien venga', () => {
    const a = aplica(conciliar([suyo, mio], [], [], dueno, 'x'))
    for (const o of [dueno, ella]) { const r = conciliar([suyo, mio], a.c, a.p, o, 'y'); expect([r.clientes, r.pagos, r.sobran]).toEqual([[], [], []]) }
  })
  it('no toca lo confirmado y quita solo lo que se borró sin confirmar', () => {
    const a = aplica(conciliar([suyo], [], [], ella, 'x')), p = a.p.map((x, i) => (i ? x : { ...x, confirmado: true })), r = conciliar([{ ...suyo, pagos: [] }], a.c, p, ella, 'y')
    expect(r.sobran.map((x) => x.clase)).toEqual(['mensualidad']); expect(r.clientes[0].estado).toBe('retirado')
  })
  it('los pagos anteriores a la asignación no le cuentan', () => {
    const r = conciliar([{ ...mio, comercial: 'V', comercialDesde: t('2026-02-20') }], [], [], dueno, 'x')
    expect(r.pagos[0].encargado).toBeUndefined(); expect(r.pagos[0].confirmado).toBe(true)
  })
  it('un pago en dólares llega estimado, sin confirmar, y no se mueve con la tasa', () => {
    const v: Club = { ...suyo, id: 'v', clubPais: 'Venezuela', repTelefono: '584121112233', plan: 'avanzado', pagos: [{ fecha: t('2026-01-08'), valor: 70, moneda: 'USD', por: 'D' }] }, a = aplica(conciliar([v], [], [], dueno, 'x'))
    expect([a.c[0].mensual, a.p[0].valor, a.p[0].confirmado]).toEqual([280000, 280000, false])
    expect(conciliar([v], a.c, a.p, { ...dueno, cambio: () => 4500 }, 'y').pagos).toEqual([])
  })
  it('un pago en dólares guardado sin moneda no se suma como pesos, y corrige el que ya se copió', () => {
    const v: Club = { ...mio, id: 'v', pagos: [{ fecha: t('2026-02-01'), valor: 30 }] }, a = aplica(conciliar([v], [], [], dueno, 'x'))
    expect([a.p[0].valor, a.p[0].original, a.p[0].confirmado]).toEqual([120000, { valor: 30, moneda: 'USD' }, false])
    const mala = { ...a.p[0], valor: 30, original: undefined, confirmado: true }, r = conciliar([v], a.c, [mala], dueno, 'y')
    expect(r.pagos.map((p) => [p.id, p.valor, p.confirmado])).toEqual([[mala.id, 120000, false]])
    const lista = { ...r.pagos[0], valor: 118000, confirmado: true }; expect(conciliar([v], a.c, [lista], dueno, 'z').pagos).toEqual([])
  })
  it('una persona de ventas no cuenta interesados de clubes que solo ve el propietario', () => {
    expect(embudo([{ id: 'p', telefono: '573110000000', clienteId: 'ajeno', creado: 1 }], [], 9, true).abiertos).toBe(0)
  })
  it('enlaza el cliente que ya se había registrado a mano', () => {
    const c = { id: 'm', empresaId: 'e', appId: 'a', nombre: 'Club 1', telefono: '300 111 2233', estado: 'activo', encargado: 'per', mensual: 1, implementacion: 0, creado: '', actualizado: '' } as ClienteApp, p = { id: 'pm', empresaId: 'e', clienteId: 'm', fecha: '2026-01-08', valor: 139000, clase: 'nuevo', confirmado: true, encargado: 'per' } as PagoApp
    const r = conciliar([suyo], [c], [p], dueno, 'x')
    expect(r.clientes.map((x) => [x.id, x.enlazado])).toEqual([['m', 'c1']]); expect(r.pagos.length).toBe(1)
  })
  it('calcula la mensualidad como BioFutbol', () => {
    expect(mensualidad({ id: 'x', numSocios: 300 })).toEqual({ valor: 240000, moneda: 'COP' }); expect(mensualidad({ id: 'x', plan: 'premium', clubPais: 'Venezuela' }, { premium: { usd: 120 } })).toEqual({ valor: 120, moneda: 'USD' })
    expect(mensualidad({ id: 'x', deportistasPautados: 50, valorPorDeportista: 1000, numSocios: 60, clubPais: 'Venezuela' })).toEqual({ valor: 60000, moneda: 'COP' })
  })
  it('cuenta los interesados y a quién toca escribirle', () => {
    const clubes: Club[] = [mio, { id: 'r', repTelefono: '573009998877' }, { id: 'v', repTelefono: '573005554433', estado: 'inactivo', pagos: [{ fecha: 1, valor: 1 }] }]
    expect(embudo([{ id: 'p', telefono: '573110000000', creado: 1 }, { id: 'q', telefono: '573120000000', etapa: 'conversando', paso: 1, bloqueadoHasta: 99 }, { id: 'z', telefono: '573130000000', etapa: 'perdido', cerradoEl: 5, creado: 1 }], clubes, 50)).toEqual({ abiertos: 4, porEscribir: 3 })
  })
})
