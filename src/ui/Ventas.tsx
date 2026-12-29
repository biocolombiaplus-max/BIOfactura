/** Ventas por pasos y cobros por urgencia: qué hacer hoy, con el mensaje listo. */
import { useState } from 'react'
import { ArrowRight, Check, MessageCircle, Plus } from 'lucide-react'
import type { ClienteApp, Etapa } from '../domain/types'
import { enlaceWhatsapp, pagoTexto } from '../domain/documentos'
import { diasPara, periodos } from '../domain/equipo'
import { fechaCorta, hoy, nombreVisible, pesos, sumarDias } from '../domain/formato'
import { contactado, etapaDe, mensajeCobro, mensajeVenta, mover, nivelCobro, NIVELES, PASOS, pasoDe, recordado, siguiente, ultimo, type NivelCobro } from '../domain/ventas'
import { guardar, leer, useDatos } from '../data/store'
import { FichaCliente, nuevoCliente } from './Clientes'
import { PanelCartera } from './Ganancias'
import { colorApp, FiltroApps, LogoApp, NombreApp } from './marca'
import { BandaEmbudo } from './Futbol'
import { abrirFutbol } from '../data/futbol'
import { aviso, Boton, ir } from './kit'

const abrir = (tel: string | undefined, t: string) => window.open(enlaceWhatsapp(tel, t), '_blank', 'noopener')
export function escribirVenta(c: ClienteApp) {
  const { apps, empresas, personas, miembro, vista } = leer(), yo = personas.find((p) => p.id === (miembro ?? vista)), e = empresas.find((x) => x.id === c.empresaId)
  if (!c.telefono) return aviso('Agrega el WhatsApp del cliente en su ficha.', true)
  abrir(c.telefono, mensajeVenta(c, apps.find((a) => a.id === c.appId), { yo: yo?.nombre.split(' ')[0], empresa: e ? nombreVisible(e) : '' })); guardar('clientesApp', contactado(c, hoy()))
}
export function escribirCobro(c: ClienteApp, n: NivelCobro) {
  const { apps, empresas } = leer(), e = empresas.find((x) => x.id === c.empresaId)!
  if (!c.telefono) return aviso('Agrega el WhatsApp del cliente en su ficha.', true)
  abrir(c.telefono, mensajeCobro(c, apps.find((a) => a.id === c.appId)?.nombre ?? '', n, hoy(), pagoTexto(e))); guardar('clientesApp', recordado(c, hoy()))
}
export const cuando = (f: string | undefined): [string, string] => { if (!f) return ['Sin fecha', 'gris']; const d = diasPara(f, hoy()); return d < 0 ? [`Atrasado ${-d} ${d === -1 ? 'día' : 'días'}`, 'rojo'] : d === 0 ? ['Hoy', 'ambar'] : d === 1 ? ['Mañana', 'azul'] : [fechaCorta(f), 'gris'] }
const porFecha = (a: ClienteApp, b: ClienteApp) => (a.seguimiento ?? '0').localeCompare(b.seguimiento ?? '0')

function Tarjeta({ c, ver }: { c: ClienteApp; ver: (c: ClienteApp, pagar?: boolean) => void }) {
  const { apps } = useDatos(), a = apps.find((x) => x.id === c.appId), sig = siguiente(etapaDe(c)), [t, k] = cuando(c.seguimiento)
  return <li className="tarjeta" style={colorApp(a)}><button className="tarjeta-cuerpo" onClick={() => ver(c)}><span className="tarjeta-top"><LogoApp a={a} t={34} /><span><b>{c.nombre}</b><NombreApp a={a} /></span></span><span className="tarjeta-datos"><span>{c.mensual ? `${pesos(c.mensual)} al mes` : pesos(c.implementacion)}</span><span className={'estado e-' + k}>{t}</span></span></button>
    <div className="tarjeta-pie"><button onClick={() => escribirVenta(c)}><MessageCircle size={16} />Escribir</button>{sig ? <button aria-label={`Pasar ${c.nombre} a ${sig.nombre}`} onClick={() => { guardar('clientesApp', mover(c, sig.id, hoy())); aviso(`${c.nombre}: ${sig.nombre.toLowerCase()}`) }}><ArrowRight size={16} />{sig.corto}</button> : <button onClick={() => ver(c, true)}><Check size={16} />Ya pagó</button>}</div></li>
}
export function useCliente() {
  const [x, set] = useState<{ c: ClienteApp; pagar?: boolean }>()
  return { ver: (c: ClienteApp, pagar?: boolean) => set({ c, pagar }), ficha: x ? <FichaCliente key={x.c.id} inicial={x.c} pagarYa={x.pagar} cerrar={() => set(undefined)} /> : null }
}
export function PaginaVentas() {
  const { clientesApp, apps, empresa } = useDatos(), [app, setApp] = useState(''), [paso, setPaso] = useState<Etapa>(), { ver, ficha } = useCliente()
  const l = clientesApp.filter((c) => c.estado === 'prospecto' && (!app || c.appId === app)).sort(porFecha), hoyVan = l.filter((c) => !c.seguimiento || c.seguimiento <= hoy()), en = (e: Etapa) => l.filter((c) => etapaDe(c) === e)
  const visible = paso ?? PASOS.find((p) => en(p.id).length)?.id ?? 'nuevo'
  return <div className="pagina ancha"><header className="saludo"><div><h1>Ventas</h1><p className="tenue sin">{l.length ? `${l.length} ${l.length === 1 ? 'negocio abierto' : 'negocios abiertos'}. ${hoyVan.length ? `Hoy toca contactar a ${hoyVan.length}.` : 'Hoy no hay contactos pendientes.'}` : 'Cada interesado avanza de izquierda a derecha hasta su primer pago.'}</p></div><Boton v="primario" disabled={!apps.length} onClick={() => ver(nuevoCliente(empresa!, apps.find((a) => a.id === app) ?? (apps.length === 1 ? apps[0] : undefined)))}><Plus size={18} />Nuevo interesado</Boton></header>
    <BandaEmbudo /><FiltroApps valor={app} alCambiar={setApp} />
    {!apps.length ? <p className="vacio">Primero hay que registrar las apps. <button className="enlace" onClick={() => ir('apps')}>Ir a Apps</button></p> : <>
      <div className="pasos-chips">{PASOS.map((p) => <button key={p.id} aria-pressed={visible === p.id} onClick={() => setPaso(p.id)}>{p.corto} <b>{en(p.id).length}</b></button>)}</div>
      <div className="tablero">{PASOS.map((p) => { const x = en(p.id); return <section key={p.id} className={visible === p.id ? 'ver' : ''}><header><h2>{p.nombre} <span>{x.length}</span></h2><p>{p.hacer}</p></header><ul>{x.map((c) => <Tarjeta key={c.id} c={c} ver={ver} />)}</ul></section> })}</div></>}{ficha}</div>
}

export const FilaSeguimiento = ({ c, ver }: { c: ClienteApp; ver: (c: ClienteApp) => void }) => {
  const { apps } = useDatos(), a = apps.find((x) => x.id === c.appId), [t, k] = cuando(c.seguimiento)
  return <li className="con-botones"><button className="fila-abrir" onClick={() => ver(c)}><LogoApp a={a} /><span className="f-prin libre"><b>{c.nombre}</b><small><NombreApp a={a} /> · {pasoDe(c).hacer}</small></span><span className={'estado e-' + k}>{t}</span></button><Boton onClick={() => escribirVenta(c)}><MessageCircle size={17} />Escribir</Boton></li>
}
export const seguimientosDeHoy = (l: ClienteApp[]) => l.filter((c) => c.estado === 'prospecto' && (!c.seguimiento || c.seguimiento <= hoy())).sort(porFecha)

export function FilaCobro({ c, n, ver }: { c: ClienteApp; n: NivelCobro; ver: (c: ClienteApp, pagar?: boolean) => void }) {
  const { apps, yo, personas } = useDatos(), a = apps.find((x) => x.id === c.appId), p = yo ?? personas.find((x) => x.id === c.encargado), d = diasPara(c.corte!, hoy()), av = ultimo(c, 'Recordatorio de pago'), ya = p && d >= 0 || p?.pctTarde === undefined, plazo = p && (d >= 0 && p.pctTarde !== undefined ? c.corte! : sumarDias(c.corte!, p.gracia)), gana = p && plazo! >= hoy() ? c.mensual * (ya ? p.pctRecaudo : p.pctTarde!) / 100 : 0, quedan = plazo ? diasPara(plazo, hoy()) : 0
  return <li className="con-botones"><button className="fila-abrir" onClick={() => ver(c)}><LogoApp a={a} /><span className="f-prin libre"><b>{c.nombre}</b><small><NombreApp a={a} /> · {d < 0 ? `venció hace ${-d} ${d === -1 ? 'día' : 'días'}` : d === 0 ? 'paga hoy' : `paga el ${fechaCorta(c.corte!)}`}{av ? `, recordado el ${fechaCorta(av)}` : ''}{yo && gana ? `. Ganas ${pesos(gana)} si paga hasta el ${fechaCorta(plazo!)}` : ''}</small>{yo && gana && d < 0 && quedan <= 8 ? <span className={'chip-plazo estado e-' + (quedan <= 2 ? 'rojo' : 'ambar')}>{quedan ? `${quedan} ${quedan === 1 ? 'día' : 'días'} con comisión` : 'Último día con comisión'}</span> : null}</span><b>{pesos(c.mensual)}</b></button>
    <div className="grupo-bot">{c.enlazado ? <Boton onClick={() => abrirFutbol('crm-cobros.html')}>Cobrar en BioFutbol<ArrowRight size={16} /></Boton> : <><Boton onClick={() => escribirCobro(c, n)}><MessageCircle size={17} />Recordar</Boton><Boton v="primario" onClick={() => ver(c, true)}><Check size={17} />Ya pagó</Boton></>}</div></li>
}
export function PaginaCartera() {
  const { clientesApp, yo, personas } = useDatos(), [app, setApp] = useState(''), { ver, ficha } = useCliente(), f = hoy()
  const l = clientesApp.filter((c) => !app || c.appId === app).map((c) => ({ c, n: nivelCobro(c, f, (yo ?? personas.find((p) => p.id === c.encargado))?.gracia ?? 3) })).filter((x): x is { c: ClienteApp; n: NivelCobro } => !!x.n).sort((a, b) => a.c.corte!.localeCompare(b.c.corte!))
  const de = (n: NivelCobro) => l.filter((x) => x.n === n)
  const unica = personas.length === 1 ? personas[0] : undefined, quien = yo ?? unica, per = quien && periodos(quien, f).findLast((x) => x.desde <= f), desde = per?.desde ?? f.slice(0, 8) + '01'
  return <div className="pagina"><header><h1>Cobros a clientes</h1><p className="tenue sin">Empieza por arriba. El mensaje sale escrito según los días que lleva cada pago.</p></header><FiltroApps valor={app} alCambiar={setApp} />
    {l.length ? <PanelCartera p={quien} app={app} per={per} desde={desde} />: <p className="vacio">Aquí aparecen los clientes activos con su fecha de pago. Se activan al registrar el primer pago.</p>}
    {(Object.keys(NIVELES) as NivelCobro[]).map((n) => { const x = de(n); if (!x.length) return null; const filas = <ul className="filas">{x.map((y) => <FilaCobro key={y.c.id} c={y.c} n={n} ver={ver} />)}</ul>; return n === 'dia' ? <details key={n}><summary>{NIVELES[n].nombre} ({x.length})</summary><div>{filas}</div></details> : <section key={n} className={'cobro-' + n}><h2>{NIVELES[n].nombre} ({x.length})</h2><p className="tenue">{NIVELES[n].ayuda}</p>{filas}</section> })}{ficha}</div>
}
