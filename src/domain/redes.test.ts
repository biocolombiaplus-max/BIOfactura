import { describe, expect, it } from 'vitest'
import type { Actividad, AppPropia } from './types'
import { appDe, CATALOGO } from './catalogoApps'
import { armar, EN_TURNO, ESTILOS, temasDe } from './guiones'
import { cobertura, diaSemana, emparejar, leerRespuesta, lunesDe, planear, promptGuion, promptVisual } from './redes'

const apps: AppPropia[] = CATALOGO.map((m) => ({ ...appDe(m, 'e'), id: m.marca })), hoy = '2026-12-28', plan = (actividades: Actividad[] = [], a = apps, semanas = 2) => planear({ apps: a, todas: apps, actividades, desde: hoy, semanas, empresaId: 'e', encargado: 'p', ahora: '' })
describe('guiones', () => {
  it('cada app tiene seis temas completos y todo guion sale bien escrito', () => {
    for (const a of [...apps, undefined]) { const l = temasDe(a); expect(new Set(l.map((x) => x.t)).size).toBe(6)
      for (const t of l) { expect(Object.values(t).every((x) => x && x.length > 3)).toBe(true); expect(t.dolor.split(' ')[0]).toMatch(/[aei]r(l[aeo]s?|te|se)?$/); expect(t.logro.split(' ')[0]).toMatch(/[aei]r(l[aeo]s?|te|se)?$/)
        for (const e of ESTILOS) { const g = armar(e.id, t, a); expect(g.escenas.length).toBeGreaterThan(1); expect(JSON.stringify(g)).not.toMatch(/undefined|\?\?|\.\.|\s{2}/) } } }
  })
})
describe('plan', () => {
  it('llena los días de cada marca, con formatos y temas que no se repiten', () => {
    const l = plan([], [apps[0]], 4)
    expect(l.length).toBe(12); expect(l.every((x) => [1, 3, 5].includes(diaSemana(x.fecha)))).toBe(true); expect(new Set(l.map((x) => x.titulo)).size).toBe(12)
    expect(l.slice(0, 6).map((x) => x.estilo)).toEqual(EN_TURNO.map((e) => e.id)); expect(l.every((x) => x.encargado === 'p' && x.escenas!.length && x.texto)).toBe(true)
  })
  it('usado otra vez solo agrega lo que falta y sigue con temas nuevos', () => {
    const l = plan([], [apps[0]]); expect(plan(l, [apps[0]])).toEqual([])
    const mas = plan(l, [apps[0]], 4); expect(mas.length).toBe(6); expect(mas.some((x) => l.some((y) => y.titulo === x.titulo))).toBe(false)
  })
  it('respeta los días que elige el dueño y mide la semana', () => {
    const a = { ...apps[0], redes: { dias: [7], hora: '09:00', redes: ['tiktok' as const] } }, l = plan([], [a]); expect(l.map((x) => [x.fecha, x.hora])).toEqual([['2027-01-03', '09:00'], ['2027-01-10', '09:00']])
    expect(cobertura(a, l, lunesDe(hoy))).toEqual({ hay: 1, meta: 1 })
  })
})
describe('inteligencia artificial', () => {
  const l = plan([], [apps[0]]).slice(0, 2)
  it('el prompt lleva la marca y no deja huecos', () => { for (const p of [promptGuion(l, apps[0]), promptGuion([l[0]], undefined), promptVisual('imagen', l[0], apps[0]), promptVisual('video', l[0], apps[0])]) expect(p).not.toMatch(/undefined|\{\{/); expect(promptGuion(l, apps[0])).toMatch(/BioFutbol[\s\S]*2 publicaciones[\s\S]*JSON/) })
  it('lee la respuesta con texto alrededor, comas de más o comillas curvas, y la reparte por número', () => {
    const j = 'Claro:\n```json\n[{"n":2,"titulo":"Dos","texto":"t","hashtags":["#a","#b"],"escenas":[{"segundos":"4","visual":"v","voz":"hola",},]},{"n":1,"titulo":"Uno","escenas":[{"voz":"x"}]}]\n```\n¿Algo más?'
    const r = emparejar(l, leerRespuesta(j)); expect(r.map((x) => [x.id, x.titulo])).toEqual([[l[1].id, 'Dos'], [l[0].id, 'Uno']]); expect(r[0].hashtags).toBe('#a #b'); expect(r[0].escenas![0].segundos).toBe(4); expect(r[1].texto).toBe(l[0].texto)
    expect(leerRespuesta('{“titulo”:“A”,“texto”:“b”}')[0].titulo).toBe('A')
  })
  it('explica cuando no sirve', () => { expect(() => leerRespuesta('Hola, ¿en qué te ayudo?')).toThrow(/no trae el guion/); expect(() => leerRespuesta('[{"titulo":"a"')).toThrow(); expect(() => leerRespuesta('[1,2]')).toThrow(/no trae guiones/) })
})
