/** Lo que gana la persona, para entenderlo de un vistazo: cuánto lleva, qué premio sigue, cómo se calcula y qué pasaría si vende más. */
import { useState } from 'react'
import { Minus, Plus, ChevronRight } from 'lucide-react'
import type { Persona } from '../domain/types'
import { type Periodo } from '../domain/equipo'
import { avance, calcular, equivale, ganancias, primerPago, vigente, type Avance, type Ganancia } from '../domain/incentivos'
import { fechaLarga, hoy, numero, pesos, sumarDias } from '../domain/formato'
import { useDatos } from '../data/store'
import { cartera } from '../domain/ventas'
import { colorApp, LogoApp } from './marca'

const PARTES = [['basico', 'Básico'], ['ventas', 'Comisión por ventas'], ['cobros', 'Comisión por cobros'], ['bono', 'Bonos']] as const
/** De qué se compone lo ganado: barra proporcional con el valor de cada parte. */
function Partes({ g }: { g: Ganancia }) {
  const v = { basico: g.basico, ventas: g.comBase + g.comExtra, cobros: g.comRecaudo, bono: g.bonos }
  return <div className="partes"><div className="partes-barra" aria-hidden="true">{PARTES.map(([k, t]) => v[k] ? <i key={k} className={'c-' + k} style={{ flexGrow: v[k] }} title={`${t}: ${pesos(v[k])}`} /> : null)}</div>
    <dl>{PARTES.map(([k, t]) => <div key={k} className={v[k] ? '' : 'cero'}><dt><i className={'c-' + k} />{t}</dt><dd>{pesos(v[k])}</dd></div>)}</dl></div>
}
const TONOS = [['#C9824F', '#F0B48A'], ['#A9AEBD', '#E4E7EE'], ['#D9A520', '#F8D873']]
/** Medalla de cada meta: apagada con candado hasta que se gana. */
function Medalla({ i, ganada }: { i: number; ganada: boolean }) {
  const [a, b] = TONOS[Math.min(i, 2)]
  return <svg className={'medalla' + (ganada ? ' si' : '')} viewBox="0 0 48 60" aria-hidden="true">
    <path d="M12 0h10l6 22H18z" fill={ganada ? '#C9672F' : '#5E4F80'} /><path d="M36 0H26l-6 22h10z" fill={ganada ? '#E98A4F' : '#6F6092'} />
    <circle cx="24" cy="38" r="20" fill={ganada ? a : '#4A3B6B'} stroke={ganada ? b : a} strokeWidth="2.5" />
    {ganada ? <path d="m24 26 3.6 7.6 8.2 1.1-6 5.8 1.5 8.2-7.3-4-7.3 4 1.5-8.2-6-5.8 8.2-1.1z" fill="#fff" /> : <g fill="none" stroke="#DDD5EA" strokeWidth="2.6"><rect x="16.5" y="36" width="15" height="11" rx="2.5" fill="#DDD5EA" /><path d="M19.5 36v-4a4.5 4.5 0 0 1 9 0v4" /></g>}</svg>
}
const redondo = (n: number) => { const m = Math.round(n / 1e4) / 100; return n >= 1e6 ? `$ ${String(m).replace('.', ',')} ${m === 1 ? 'millón' : 'millones'}` : pesos(n) }

/** Avance hacia el bono por cartera: la marca señala el porcentaje que hay que alcanzar. */
function BonoCartera({ p, x }: { p: Persona; x: Avance }) {
  const { cartera: c, inc: { cartera: m } } = x, v = c.total ? Math.floor(c.aTiempo / c.total * 100) : 0
  if (!m.bono) return null
  return <div className={'bono-cartera' + (c.cumple ? ' si' : '')}><div className="bono-top"><div><b>Bono por cartera al día</b><small>{c.cumple ? 'Vas cumpliendo la meta. Mantenla hasta el cierre.' : c.total < m.minimo ? `Van ${c.total} de mínimo ${m.minimo} mensualidades del mes.` : `${c.aTiempo} de ${c.total} mensualidades pagadas a tiempo.`}</small></div><strong>+{pesos(m.bono)}</strong></div>
    <div className="bono-barra" role="progressbar" aria-label="Mensualidades pagadas a tiempo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}><i style={{ width: v + '%' }} /><u style={{ left: m.pct + '%' }} /></div>
    <p><b>{c.total ? `${v} % a tiempo` : 'Aún sin mensualidades'}</b><span>Meta: {m.pct} %</span></p><small>Cuenta a tiempo si el cliente paga máximo {p.gracia} días después de su fecha.</small></div>
}

/** Las ganancias en corto, para Mi día. El detalle queda en Metas y comisiones. */
export function ResumenGanado({ p, per }: { p: Persona; per: Periodo }) {
  const datos = useDatos(), f = hoy(), g = ganancias(p, per, datos, f), x = avance(p, per, datos, f), quedan = Math.max(0, Math.round((Date.parse(per.hasta) - Date.parse(f)) / 864e5)) + 1, sig = x?.inc.niveles[x.nivel + 1]
  return <a className="meta corta" href="#/comisiones"><span className="gan-top"><span><span>Este mes llevas ganados</span><strong className="gan-total">{pesos(g.total)}</strong></span><span className="gan-dias"><b>{quedan}</b> {quedan === 1 ? 'día' : 'días'} para el cierre</span></span>
    {g.potencial > g.total ? <span className="gan-espera"><b>+ {pesos(g.potencial - g.total)}</b> por confirmar</span> : null}
    {x && sig ? <><span className="corta-barra"><i style={{ width: Math.min(100, x.ventas / sig.ventas * 100) + '%' }} /></span><span>Te faltan <b>{pesos(x.falta)}</b> en ventas nuevas para el bono de <b>{pesos(sig.bono)}</b></span></> : x ? <span>Lograste la meta más alta del mes.</span> : per.inicial ? <span>El primer mes se paga solo el básico.</span> : null}
    <span className="corta-mas">Ver metas y comisiones<ChevronRight size={17} /></span></a>
}

export function Panel({ p, per, dueno }: { p: Persona; per: Periodo; dueno?: boolean }) {
  const datos = useDatos(), f = hoy(), g = ganancias(p, per, datos, f), x = avance(p, per, datos, f), quedan = Math.max(0, Math.round((Date.parse(per.hasta) - Date.parse(f)) / 864e5)) + 1, cerrado = per.hasta < f, nombre = p.nombre.split(' ')[0]
  const interes = (id: string) => datos.clientesApp.filter((c) => c.estado === 'prospecto' && c.appId === id).length
  const niveles = x?.inc.niveles ?? [], sig = x ? niveles[x.nivel + 1] : undefined, N = niveles.length
  // Las metas van a igual distancia; el avance se reparte dentro de cada tramo. El primero sale del básico.
  const lugar = (v: number) => { const pts = [0, ...niveles.map((n) => n.ventas)], k = pts.findIndex((n) => v < n); return k < 0 ? 100 : (Math.max(0, k - 1.5) + (v - pts[k - 1]) / (pts[k] - pts[k - 1]) * (k === 1 ? 0.5 : 1)) / (N - 0.5) * 100 }
  // Primero las apps en las que ya hay interesados: son las ventas más cercanas.
  const ideas = x && sig ? equivale(x.falta, [...datos.apps].sort((a, b) => interes(b.id) - interes(a.id))).slice(0, 3) : []
  const pasa = p.pctAlto && p.metaAlta ? p.metaAlta : 0
  return <section className="meta" aria-label="Ganancias del periodo">
    <div className="gan-top"><div><p>{dueno ? `${nombre} lleva ganados` : cerrado ? 'Ganaste' : 'Este mes llevas ganados'}</p><strong className="gan-total">{pesos(g.total)}</strong></div>
      <p className="gan-dias">{cerrado ? `Periodo terminado el ${fechaLarga(per.hasta)}` : <><b>{quedan}</b> {quedan === 1 ? 'día' : 'días'} para el cierre<small>{fechaLarga(per.hasta)}</small></>}</p></div>
    {g.potencial > g.total ? <p className="gan-espera"><b>+ {pesos(g.potencial - g.total)}</b> cuando se confirmen los pagos reportados</p> : null}
    <Partes g={g} />
    {per.inicial ? <p className="gan-nota">El primer mes se paga solo el básico. Desde el {fechaLarga(sumarDias(per.hasta, 1))} {dueno ? 'suma' : 'sumas'} comisiones{vigente(p, { ...per, inicial: false, hasta: sumarDias(per.hasta, 28) }) ? ' y bonos' : ''}: los interesados de hoy son las ventas de ese mes.</p> : null}
    {x ? <div className="ruta">
      <h2>{sig ? cerrado ? `Ventas nuevas: ${pesos(x.ventas)}` : <>{dueno ? 'Le faltan' : 'Te faltan'} <b>{pesos(x.falta)}</b> en ventas nuevas para el bono de <b>{pesos(sig.bono)}</b></> : `Meta ${niveles.at(-1)!.nombre} lograda`}</h2>
      <div className="ruta-pista" style={{ '--n': N } as React.CSSProperties}>
        <div className="ruta-linea" role="progressbar" aria-label="Ventas nuevas del periodo" aria-valuemin={0} aria-valuemax={niveles.at(-1)!.ventas} aria-valuenow={Math.min(x.ventas, niveles.at(-1)!.ventas)} aria-valuetext={pesos(x.ventas)}><i className="espera" style={{ width: lugar(x.ventas + x.espera) + '%' }} /><i style={{ width: lugar(x.ventas) + '%' }} /></div>
        <ol>{niveles.map((n, i) => <li key={n.nombre} className={i <= x.nivel ? 'si' : ''}><Medalla i={i} ganada={i <= x.nivel} /><b>{n.nombre}</b><strong>+{pesos(n.bono)}</strong><small>con {redondo(n.ventas)}</small></li>)}</ol></div>
      <p className="ruta-hoy">{dueno ? 'Lleva' : 'Llevas'} <b>{pesos(x.ventas)}</b> en ventas nuevas{x.espera ? <> y <b>{pesos(x.espera)}</b> por confirmar</> : null}. Se paga el bono de la meta más alta.</p>
      {ideas.length && !cerrado ? <div className="meta-ideas"><span>{x.ventas ? 'Lo completas con' : 'Lo logras con'}</span>{ideas.map(({ app, n }, i) => <span key={app.id} className="idea">{i ? 'o ' : ''}<LogoApp a={app} t={26} />{n} {n === 1 ? 'cliente' : 'clientes'} de {app.nombre}</span>)}</div> : null}
      {x.inc.apps.bono ? <ul className="meta-extra"><li className={x.apps.cumple ? 'si' : ''}><b>Varias apps: {pesos(x.inc.apps.bono)}{x.apps.cumple ? ', ganado' : ''}</b><small>{x.apps.lista.length ? `Van ${x.apps.lista.length}: ${x.apps.lista.join(', ')}. ` : ''}Se gana con clientes nuevos de {x.inc.apps.cuantas} apps distintas y la meta {niveles[0].nombre}.</small></li></ul> : null}
    </div> : null}
    {x ? <BonoCartera p={p} x={x} /> : null}
    {pasa && !per.inicial ? <div className={'turbo' + (g.exceso ? ' si' : '')}><span className="turbo-pct">{p.pctAlto} %</span><p>{g.exceso ? <><b>Comisión mayor activada.</b> {pesos(g.exceso)} pasaron de {redondo(pasa)} y pagan {p.pctAlto} %.</> : <><b>Lo que pase de {redondo(pasa)} paga {p.pctAlto} %</b> en vez de {p.pctNuevo} %.</>}</p></div> : null}
  </section>
}

/** La cuenta, renglón por renglón, con los números reales. */
export function Cuenta({ p, g, titulo }: { p: Persona; g: Ganancia; titulo: string }) {
  const l: [string, string, number][] = [
    ['Básico', 'Fijo de cada mes', g.basico],
    ...(g.inicial ? [] : [
      [`Ventas nuevas al ${p.pctNuevo} %`, `${pesos(g.base)} × ${p.pctNuevo} %`, g.comBase],
      ...(g.exceso ? [[`Lo que pasó de ${redondo(p.metaAlta!)} al ${p.pctAlto} %`, `${pesos(g.exceso)} × ${p.pctAlto} %`, g.comExtra]] : []),
      [`Mensualidades en su fecha al ${numero(p.pctRecaudo)} %`, `${pesos(g.cobros.puntual)} × ${numero(p.pctRecaudo)} %`, g.cobros.puntual * p.pctRecaudo / 100],
      ...(p.pctTarde ? [[`Mensualidades después del corte al ${numero(p.pctTarde)} %`, `${pesos(g.cobros.tarde)} × ${numero(p.pctTarde)} %`, g.cobros.tarde * p.pctTarde / 100]] : []),
      ['Bonos', g.detalleBono || 'Aún sin meta cumplida', g.bonos]] as [string, string, number][])]
  return <section className="cuenta"><h2>{titulo}</h2><ul>{l.map(([t, d, v]) => <li key={t} className={v ? '' : 'cero'}><span><b>{t}</b><small>{d}</small></span><b>{pesos(v)}</b></li>)}<li className="total"><b>Total</b><b>{pesos(g.total)}</b></li></ul></section>
}

/** Cuánto gana por cobrar según el día en que paga el cliente. */
export function Puntualidad({ p }: { p: Persona }) {
  const { clientesApp } = useDatos(), v = clientesApp.filter((c) => c.estado === 'activo' && c.mensual).map((c) => c.mensual).sort((a, b) => a - b), ej = v[Math.floor(v.length / 2)] || 200000, tarde = p.pctTarde ?? p.pctRecaudo
  return <section className="cuenta puntual"><h2>Mientras antes paguen, más ganas</h2><p>Ejemplo con una mensualidad de {pesos(ej)}.</p><ol>{([['bien', 'En su fecha o antes', p.pctRecaudo], ['medio', `De 1 a ${p.gracia} días después`, tarde], ['nada', `Desde el día ${p.gracia + 1}`, 0]] as const).map(([k, t, n]) => <li key={k} className={k}><strong>{numero(n)} %</strong><b>{t}</b><small>{n ? `Ganas ${pesos(ej * n / 100)}` : 'No hay comisión'}</small></li>)}</ol></section>
}

/** La cartera como una meta: cuánto se ha recuperado, cuánto falta y cuánto se gana al cobrarla. */
export function PanelCartera({ p, app, per, desde }: { p?: Persona; app?: string; per?: Periodo; desde: string }) {
  const datos = useDatos(), { clientesApp, pagos, apps, yo } = datos, x = p && per && !app ? avance(p, per, datos, hoy()) : undefined, nom = apps.find((a) => a.id === app)?.nombre, c = cartera(clientesApp.filter((x) => !app || x.appId === app), pagos.filter((x) => !nom || x.app === nom), desde, hoy(), p), n = c.tramos[1].clientes + c.tramos[2].clientes, g = p?.gracia ?? 3
  const T = { tiempo: ['Por vencer', `${numero(p?.pctRecaudo ?? 0)} %`], tarde: [`De 1 a ${g} días vencido`, `${numero(p?.pctTarde ?? p?.pctRecaudo ?? 0)} %`], fuera: [`Desde el día ${g + 1}`, '0 %'] } as const
  return <section className="meta cartera"><div className="gan-top"><div><p>{n ? `Por recuperar de ${n} ${n === 1 ? 'cliente' : 'clientes'}` : 'Cartera al día'}</p><strong className="gan-total">{pesos(c.pendiente)}</strong></div>
    <div className="anillo" role="img" aria-label={`${c.pct} % recuperado`} style={{ '--p': c.pct } as React.CSSProperties}><span><b>{c.pct} %</b>recuperado</span></div></div>
    <p>{c.recuperado ? <>Este mes ya entraron <b>{pesos(c.recuperado)}</b> en mensualidades. </> : null}{n ? '' : 'No hay pagos vencidos. '}</p>
    {yo && p && c.gana ? <div className="turbo si"><span className="turbo-pct">+{pesos(c.gana)}</span><p><b>Tu comisión si cobras a todos hoy.</b>{c.tramos[1].gana ? ' La de los vencidos se pierde con los días.' : ' Que paguen en su fecha o antes.'}</p></div> : null}
    {x ? <BonoCartera p={p!} x={x} /> : null}
    <ol className="tramos">{c.tramos.map((t) => <li key={t.id} className={'t-' + t.id}><span>{T[t.id][0]}</span><strong>{pesos(t.valor)}</strong><small>{t.clientes} {t.clientes === 1 ? 'cliente' : 'clientes'}{!p ? null : t.id === 'fuera' ? '. Ya no hay comisión' : `. Comisión del ${T[t.id][1]}`}</small></li>)}</ol></section>
}

/** Suma clientes y mira al instante cuánto ganaría. Parte de lo que ya lleva en el mes. */
export function Simulador({ p, per }: { p: Persona; per: Periodo }) {
  const datos = useDatos(), g = ganancias(p, per, datos, hoy()), [n, setN] = useState<Record<string, number>>({}), [todas, setTodas] = useState(false)
  const inc = vigente(p, { ...per, inicial: false, hasta: per.inicial ? sumarDias(per.hasta, 28) : per.hasta }), apps = datos.apps.filter((a) => primerPago(a) > 0)
  if (!apps.length) return null
  const mas = apps.reduce((s, a) => s + (n[a.id] ?? 0) * primerPago(a), 0), otros = g.bonos - g.bonoMeta, base = per.inicial ? 0 : g.base + g.exceso
  const r = calcular(p, inc, base + mas, per.inicial ? undefined : g.cobros, p.basico, per.inicial ? 0 : otros), hay = mas > 0, poner = (id: string, d: number) => setN({ ...n, [id]: Math.max(0, Math.min(50, (n[id] ?? 0) + d)) })
  return <section className="simula"><header><h2>¿Cuánto ganarías si vendes más?</h2><p>Suma clientes y mira tu pago{per.inicial ? ' de un mes con comisiones' : ' de este mes'}. Los valores son del primer pago usual de cada app.</p></header>
    <div className="simula-cuerpo"><div><ul className="simula-apps">{(todas ? apps : apps.slice(0, 5)).map((a) => <li key={a.id} style={colorApp(a)} className={n[a.id] ? 'si' : ''}><LogoApp a={a} t={40} /><span><b>{a.nombre}</b><small>{pesos(primerPago(a))} por cliente</small></span>
      <div className="contador"><button type="button" aria-label={`Quitar un cliente de ${a.nombre}`} disabled={!n[a.id]} onClick={() => poner(a.id, -1)}><Minus size={18} /></button><output aria-label={`Clientes de ${a.nombre}`}>{n[a.id] ?? 0}</output><button type="button" aria-label={`Sumar un cliente de ${a.nombre}`} onClick={() => poner(a.id, 1)}><Plus size={18} /></button></div></li>)}</ul>
      {apps.length > 5 ? <button type="button" className="enlace" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos apps' : `Ver las ${apps.length} apps`}</button> : null}{hay ? <button type="button" className="enlace" onClick={() => setN({})}>Empezar de nuevo</button> : null}</div>
      <div className="simula-total" aria-live="polite"><p>{hay ? 'Ganarías' : 'Sin más ventas, tu pago es'}</p><strong className="gan-total">{pesos(r.total)}</strong>{hay ? <p>con {pesos(base + mas)} en ventas nuevas{r.nombreMeta ? <>. Llegas a <b>{r.nombreMeta}</b></> : null}</p> : null}<Partes g={r} /></div></div></section>
}
