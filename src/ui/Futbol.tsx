/** Las apps en un solo lugar: resumen de cada una, lo que se gana con ella y la puerta para ir a trabajar allá. */
import { useState } from 'react'
import { ArrowRight, Bell, Check, ExternalLink, Link2, MessageCircle, RefreshCw, Unlink } from 'lucide-react'
import type { AppPropia, ClienteApp, Persona } from '../domain/types'
import { enlaceWhatsapp } from '../domain/documentos'
import { resumen, type Periodo } from '../domain/equipo'
import { esFutbol } from '../domain/futbol'
import { fechaCorta, fechaLarga, hoy, numero, pesos } from '../domain/formato'
import { metricas } from '../domain/ventas'
import { abrirFutbol, actualizar, cambiarAccesoFutbol, conectar, crearAccesoFutbol, desconectar, useFutbol } from '../data/futbol'
import { guardar, hayNube, useDatos } from '../data/store'
import { colorApp, LogoApp, NombreApp } from './marca'
import { aviso, Boton, Campo, Clave, Modal, Texto } from './kit'

/** Dónde se trabaja en cada app: su panel si lo publica; si no, su página. */
export const entrada = (a: AppPropia) => [...a.enlaces.filter((x) => /ingresar|panel|portal/i.test(x.t)), ...a.enlaces, { t: '', url: a.web ?? '' }].find((x) => /^https?:/.test(x.url))?.url
export function AbrirApp({ a, v = 'primario' }: { a: AppPropia; v?: 'primario' | 'normal' }) {
  const u = entrada(a)
  if (esFutbol(a)) return <Boton v={v} onClick={() => abrirFutbol()}>Abrir {a.nombre}<ArrowRight size={17} /></Boton>
  return u ? <a className={'btn btn-' + v} href={u} target="_blank" rel="noopener noreferrer">Abrir {a.nombre}<ExternalLink size={16} /></a> : null
}

export function Conectar({ cerrar }: { cerrar: () => void }) {
  const { yo, usuario } = useDatos(), [correo, setCorreo] = useState(usuario ?? ''), [clave, setClave] = useState(''), [falla, setFalla] = useState(''), [ocupado, setOcupado] = useState(false)
  const ok = async () => { setFalla(''); setOcupado(true); try { await conectar(correo, clave); aviso('BioFutbol conectada'); cerrar() } catch (e) { setFalla((e as Error).message) } finally { setOcupado(false) } }
  return <Modal titulo="Conectar BioFutbol" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" disabled={ocupado || !correo || !clave} onClick={ok}>{ocupado ? 'Conectando…' : 'Conectar'}</Boton></>}>
    <form className="form" onSubmit={(e) => { e.preventDefault(); void ok() }}><p>{yo ? 'Escribe el usuario y la clave de BioFutbol que te enviaron.' : 'Escribe tu usuario y tu clave de superadministrador de BioFutbol.'} Se pide una sola vez en este equipo.</p>
      <Campo label="Usuario o correo de BioFutbol"><Texto autoComplete="off" autoCapitalize="none" valor={correo} alCambiar={setCorreo} /></Campo><Campo label="Clave de BioFutbol"><Clave etiqueta="Clave de BioFutbol" autoComplete="off" valor={clave} alCambiar={setClave} /></Campo>
      {falla ? <p className="alerta" role="alert">{falla}</p> : null}<button type="submit" className="oculto" /></form></Modal>
}

function Tarjeta({ a, p, per }: { a: AppPropia; p?: Persona; per?: Periodo }) {
  const { clientesApp, pagos } = useDatos(), f = useFutbol(), [con, setCon] = useState(false), d = hoy(), desde = per?.desde ?? d.slice(0, 8) + '01', fut = esFutbol(a) && hayNube, unida = fut && f.estado === 'conectado', r = unida ? f.resumen : undefined
  const suyos = pagos.filter((x) => x.app === a.nombre), m = metricas(clientesApp.filter((c) => c.appId === a.id), suyos, desde, d, d), R = p ? resumen(p, suyos, desde, d) : undefined
  const espera = suyos.filter((x) => !x.confirmado).length, V = (n: number, u: string, v: string) => `${n} ${n === 1 ? u : v}`
  return <article className="mi-app" style={colorApp(a)}><header><LogoApp a={a} t={48} /><div><h3>{a.nombre}</h3><small>{unida ? (f.ocupado && !r ? 'Leyendo…' : 'Conectada') : a.publico}</small></div>{unida ? <button className={'icono' + (f.ocupado ? ' gira' : '')} aria-label="Actualizar BioFutbol" onClick={() => void actualizar(true)}><RefreshCw size={17} /></button> : null}</header>
    <dl><div><dt>{p ? 'Has ganado' : 'Recaudado este mes'}</dt><dd>{pesos(p ? R!.ganado : m.recaudado)}</dd></div><div><dt>{p ? 'Clientes a tu cargo' : 'Clientes que pagan'}</dt><dd>{p || !r ? m.activos : r.clubes}</dd></div></dl>
    {p && R!.porConfirmar ? <p className="tenue sin">Otros {pesos(R!.porConfirmar)} cuando la empresa confirme los pagos.</p> : !p && espera ? <p className="tenue sin"><a href="#/clientes">{V(espera, 'pago por confirmar', 'pagos por confirmar')}</a></p> : null}
    {r ? <div className="mi-app-hoy">{r.porEscribir ? <button onClick={() => abrirFutbol('embudo.html')}><MessageCircle size={18} /><span>{V(r.porEscribir, 'mensaje de venta por enviar', 'mensajes de venta por enviar')}</span><ArrowRight size={16} /></button> : null}{r.vencidos ? <button onClick={() => abrirFutbol('crm-cobros.html')}><Bell size={18} /><span>{V(r.vencidos, 'club con el pago vencido', 'clubes con el pago vencido')}</span><ArrowRight size={16} /></button> : null}{!r.porEscribir && !r.vencidos ? <p><Check size={17} />Al día con ventas y cobros</p> : null}</div> : null}
    {f.error && fut ? <p className="alerta">{f.error}</p> : null}
    <footer>{fut && f.estado === 'sin' ? <Boton v="primario" onClick={() => setCon(true)}><Link2 size={17} />Conectar</Boton> : null}<AbrirApp a={a} v={fut && f.estado === 'sin' ? 'normal' : 'primario'} /></footer>
    {con ? <Conectar cerrar={() => setCon(false)} /> : null}</article>
}
/** En el inicio: las apps con movimiento, y BioFutbol siempre. */
export function MisApps({ p, per }: { p?: Persona; per?: Periodo }) {
  const { apps, clientesApp } = useDatos(), l = apps.filter((a) => esFutbol(a) || clientesApp.some((c) => c.appId === a.id)), otras = apps.length - l.length
  if (!apps.length) return null
  return <section><div className="saludo cab-apps"><h2>Mis apps</h2>{otras ? <a href="#/apps">{l.length ? `Ver las otras ${otras}` : 'Ver todas'}</a> : null}</div><div className="mis-apps">{(l.length ? l : apps.slice(0, 3)).map((a) => <Tarjeta key={a.id} a={a} p={p} per={per} />)}</div></section>
}
/** En Ventas: los interesados de BioFutbol se trabajan en su embudo. */
export function BandaEmbudo() {
  const { apps } = useDatos(), f = useFutbol(), a = apps.find(esFutbol), r = f.resumen
  if (!a || f.estado !== 'conectado' || !r) return null
  return <div className="banda-app" style={colorApp(a)}><LogoApp a={a} t={40} /><p><b>Los interesados de BioFutbol están en su embudo</b><span>{r.abiertos ? `${r.abiertos} ${r.abiertos === 1 ? 'abierto' : 'abiertos'}, ${r.porEscribir ? `${r.porEscribir} por escribir hoy` : 'nadie por escribir hoy'}.` : 'Todavía no hay interesados.'}</span></p><Boton onClick={() => abrirFutbol('embudo.html')}>Abrir el embudo<ArrowRight size={16} /></Boton></div>
}

/** Un club que viene de BioFutbol: aquí se consulta, allá se maneja. */
export function FichaEnlazada({ c, cerrar, pagos, estado }: { c: ClienteApp; cerrar: () => void; pagos: React.ReactNode; estado: { t: string; k: string } }) {
  const { apps, personas } = useDatos(), a = apps.find((x) => x.id === c.appId), quien = personas.find((x) => x.id === c.encargado)
  return <Modal titulo={c.nombre} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cerrar</Boton><Boton v="primario" onClick={() => abrirFutbol('cliente.html?id=' + c.enlazado)}>Abrir en BioFutbol<ArrowRight size={17} /></Boton></>}><div className="form">
    <section className="bloque de-app" style={colorApp(a)}><div className="saludo"><span className="titulo-app"><LogoApp a={a} t={44} /><NombreApp a={a} /></span><span className={'estado e-' + estado.k}>{estado.t}</span></div>
      <dl className="datos-club"><div><dt>Mensualidad</dt><dd>{pesos(c.mensual)}{c.original ? <small>{c.original.moneda} {numero(c.original.valor)}</small> : null}</dd></div><div><dt>Próximo pago</dt><dd>{c.corte ? fechaLarga(c.corte) : 'Sin fecha'}</dd></div><div><dt>Contacto</dt><dd>{c.contacto || 'Sin nombre'}{c.telefono ? <small>{c.telefono}</small> : null}</dd></div><div><dt>Lo atiende</dt><dd>{quien?.nombre ?? 'Nadie de ventas'}</dd></div></dl></section>
    <p className="tenue">Los cobros, los pagos y los datos del club se manejan en BioFutbol. Aquí se actualizan solos.</p>{pagos}</div></Modal>
}

const mensaje = (p: Persona, correo: string, clave: string) => `Hola ${p.nombre.split(' ')[0]}, ya puedes manejar BioFutbol desde BIOfactura.\n\n1. Entra a BIOfactura como siempre: ${location.origin}\n2. En Mis apps, toca *Conectar* en BioFutbol.\n3. Escribe estos datos, una sola vez:\n\n*Usuario:* ${correo}\n*Clave:* ${clave}\n\nDesde ahí abres los clubes, los cobros y el embudo de ventas con un toque.`
/** En la ficha de la persona: su entrada a BioFutbol. */
export function AccesoFutbol({ p, claveNueva }: { p: Persona; claveNueva: () => string }) {
  const { apps } = useDatos(), f = useFutbol(), [con, setCon] = useState(false), [abierto, setAbierto] = useState(false), [clave, setClave] = useState(claveNueva), [ocupado, setOcupado] = useState(false), [listo, setListo] = useState('')
  const correo = p.correoAcceso ?? p.correo ?? '', ya = f.equipo?.find((x) => x.id === p.futbolUid || (!!correo && x.correo?.toLowerCase() === correo.toLowerCase()))
  if (!hayNube || !p.uid || !apps.some(esFutbol)) return null
  const hacer = async (g: () => Promise<void>) => { setOcupado(true); try { await g() } catch (e) { aviso((e as Error).message, true) } finally { setOcupado(false) } }
  const crear = () => hacer(async () => { const uid = await crearAccesoFutbol({ nombre: p.nombre, correo, clave, telefono: p.telefono ?? '' }); guardar('personas', { ...p, futbolUid: uid }); setListo(mensaje(p, correo, clave)) })
  return <section className="bloque"><h2>Acceso a BioFutbol</h2>
    {listo ? <><p className="datos-acceso">{listo}</p><div className="grupo-bot"><Boton v="primario" onClick={() => window.open(enlaceWhatsapp(p.telefono, listo), '_blank', 'noopener')}><MessageCircle size={17} />Enviar por WhatsApp</Boton><Boton onClick={() => navigator.clipboard.writeText(listo).then(() => aviso('Copiado'))}>Copiar</Boton></div></>
      : f.estado !== 'conectado' ? <><p className="tenue">Conecta tu cuenta de superadministrador para que atienda clubes desde su módulo, sin entrar a otra app.</p><Boton onClick={() => setCon(true)}><Link2 size={17} />Conectar BioFutbol</Boton></>
      : ya ? <><p>Atiende clubes con <b>{ya.correo}</b>. <span className={'estado ' + (ya.activo === false ? 'e-rojo' : 'e-verde')}>{ya.activo === false ? 'Acceso cerrado' : 'Acceso activo'}</span></p><p className="tenue">En BioFutbol, toca ⋯ en un club y elige <b>Quién lo atiende</b> para que sus pagos le cuenten aquí. Los clubes que venda quedan a su nombre solos.</p><div className="grupo-bot"><Boton onClick={() => abrirFutbol('index.html')}>Asignarle clubes<ArrowRight size={16} /></Boton><Boton disabled={ocupado} onClick={() => hacer(async () => { await cambiarAccesoFutbol(ya.id, ya.activo === false); await actualizar(true) })}>{ya.activo === false ? 'Activar acceso' : 'Cerrar acceso'}</Boton></div></>
      : abierto ? <div className="form"><Campo label="Clave de BioFutbol" ayuda="Si conoces la clave que usa en BIOfactura, escribe la misma."><Texto autoComplete="off" autoCapitalize="none" valor={clave} alCambiar={setClave} /></Campo><div className="grupo-bot"><Boton v="primario" disabled={ocupado || clave.length < 8 || !correo} onClick={crear}>{ocupado ? 'Creando…' : 'Dar acceso'}</Boton><Boton onClick={() => setAbierto(false)}>Cancelar</Boton></div></div>
      : <><p className="tenue">Ve clubes, cobros y el embudo de ventas. No ve finanzas, precios ni actividad de BioFutbol.</p><Boton v="primario" onClick={() => setAbierto(true)}>Darle acceso a BioFutbol</Boton></>}
    {con ? <Conectar cerrar={() => setCon(false)} /> : null}</section>
}
export function ConexionFutbol() {
  const { apps } = useDatos(), f = useFutbol(), [con, setCon] = useState(false)
  if (!hayNube || !apps.some(esFutbol)) return null
  return <section className="bloque"><h2>Conexión con BioFutbol</h2>{f.estado === 'conectado' ? <><p>Conectada con <b>{f.correo}</b>.{f.leido ? ` Última lectura: ${fechaCorta(hoy())}, ${f.leido}.` : ''}</p><Boton onClick={() => void desconectar()}><Unlink size={17} />Desconectar en este equipo</Boton></> : <><p className="tenue">Trae los clubes, los pagos y el embudo de ventas, y abre BioFutbol con un toque.</p><Boton v="primario" onClick={() => setCon(true)}><Link2 size={17} />Conectar</Boton></>}{con ? <Conectar cerrar={() => setCon(false)} /> : null}</section>
}
