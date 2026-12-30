/** La central y la portada de cada negocio. Lo de equipos biomédicos y lo de las apps nunca se mezcla en una misma lista. */
import { useState, type ReactNode } from 'react'
import { AppWindow, ArrowRight, Bell, CalendarDays, Check, ChevronRight, ClipboardList, FileText, Handshake, HandCoins, Home, LayoutGrid, Link2, MessageCircle, Microscope, Package, PenLine, Plus, ScrollText, Settings, ShieldCheck, Target, Trash2, Users, UsersRound } from 'lucide-react'
import type { Documento, TipoComercial } from '../domain/types'
import { r2, saldo, valorDoc } from '../domain/calculo'
import { borrable, colorDoc, META, nombreDoc, nuevoDocumento } from '../domain/documentos'
import { APP, espacioDoc, type Espacio } from '../domain/espacios'
import { fechaCorta, fechaLarga, hoy, pesos, sumarDias } from '../domain/formato'
import { porFirmar } from '../domain/firmas'
import { esFutbol } from '../domain/futbol'
import { metricas } from '../domain/ventas'
import { abrirFutbol, useFutbol } from '../data/futbol'
import { hayNube, useDatos } from '../data/store'
import { PagosPorConfirmar } from './Clientes'
import { EnEquipo } from './Cuenta'
import { abrirNuevo, EliminarDocumento, Estado } from './Editor'
import { MisApps } from './Futbol'
import { LogoMarca } from './marca'
import type { Nav } from './Modulo'
import { Boton, ir, Petalo, Volver } from './kit'

type Negocio = Exclude<Espacio, 'inicio'>
export const ESPACIOS: Record<Negocio, { nombre: string; lema: string; icono: typeof Home; nav: Nav }> = {
  bio: { nombre: 'BIO Colombia', lema: 'Equipos biomédicos', icono: Microscope, nav: [['bio', 'Resumen', LayoutGrid], ['documentos', 'Documentos', FileText], ['contratos', 'Contratos', ScrollText], ['contactos', 'Contactos', Users], ['productos', 'Productos', Package], ['dian', 'DIAN', ShieldCheck]] },
  apps: { nombre: 'Apps', lema: 'Software por suscripción', icono: AppWindow, nav: [['suscripciones', 'Resumen', LayoutGrid], ['ventas', 'Ventas', Target], ['cartera', 'Cobros', HandCoins], ['clientes', 'Clientes', Handshake], ['contenido', 'Redes', CalendarDays], ['documentos-apps', 'Documentos', FileText], ['apps', 'Apps y precios', AppWindow]] },
  empresa: { nombre: 'Administración', lema: 'Tu equipo y los datos de la empresa', icono: UsersRound, nav: [['equipo', 'Mi equipo', UsersRound], ['ajustes', 'Mi empresa', Settings]] },
}
export const nuevoDe = (e: Parameters<typeof nuevoDocumento>[0], t: TipoComercial) => abrirNuevo(nuevoDocumento(e, t))
export const recientes = (l: Documento[]) => [...l].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))
const suma = (l: number[]) => r2(l.reduce((s, x) => s + x, 0)), cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function Filas({ docs, porSaldo, borrar }: { docs: Documento[]; porSaldo?: boolean; borrar?: boolean }) {
  const { documentos, terceros, yo } = useDatos(), [quitar, setQuitar] = useState<Documento>(), con = borrar && !yo
  return <><ul className={'filas' + (con ? ' con-borrar' : '')}>{docs.map((d) => <li key={d.id}><a href={'#/documento/' + d.id}>{d.marca ? <LogoMarca m={d.marca} t={34} /> : <span className="ficha-doc"><Petalo color={colorDoc(d.tipo)} /></span>}
    <span className="f-prin"><b>{(d.terceroSnap ?? terceros.find((t) => t.id === d.terceroId))?.nombre ?? (d.tipo === 'orden_compra' ? 'Sin proveedor' : 'Sin contacto')}</b><small>{d.marca ? d.marca.nombre + ' · ' : ''}{[d.numero, nombreDoc(d), fechaCorta(d.fecha)].filter(Boolean).join(' · ')}</small></span>
    <span className="f-val">{d.tipo !== 'legal' && d.tipo !== 'remision' && valorDoc(d) ? <b>{pesos(porSaldo ? saldo(d, documentos) : valorDoc(d))}</b> : null}<Estado d={d} documentos={documentos} /></span></a>{con && borrable(d) ? <button type="button" className="icono" aria-label={`Eliminar ${d.numero ?? 'borrador'}`} onClick={() => setQuitar(d)}><Trash2 size={18} /></button> : null}</li>)}</ul>{quitar ? <EliminarDocumento d={quitar} cerrar={() => setQuitar(undefined)} /> : null}</>
}

/** Las cuentas de BIO Colombia, sin nada de las apps. */
function useBio() {
  const { documentos } = useDatos(), f = hoy(), mes = f.slice(0, 7), docs = documentos.filter((d) => espacioDoc(d) === 'bio')
  const fact = docs.filter((d) => d.tipo === 'factura' && d.estado === 'emitido'), nc = docs.filter((d) => d.tipo === 'nota_credito' && d.estado === 'emitido' && d.fecha.startsWith(mes))
  const porCobrar = fact.map((d) => ({ d, s: saldo(d, documentos) })).filter((x) => x.s > 0).sort((a, b) => (a.d.vence ?? '').localeCompare(b.d.vence ?? '')), abiertas = docs.filter((d) => d.tipo === 'cotizacion' && d.estado === 'emitido')
  return { docs, porCobrar, abiertas, vencido: porCobrar.filter((x) => x.d.vence && x.d.vence < f), borradores: recientes(docs.filter((d) => d.estado === 'borrador')), facturado: suma([...fact.filter((d) => d.fecha.startsWith(mes)).map(valorDoc), ...nc.map((d) => -valorDoc(d))]) }
}
function useApps() {
  const { clientesApp, pagos } = useDatos(), f = hoy()
  return { ...metricas(clientesApp, pagos, f.slice(0, 8) + '01', f, f), sinConfirmar: pagos.filter((p) => !p.confirmado).length, sinValor: clientesApp.filter((c) => c.estado === 'activo' && c.enlazado && !c.mensual).length }
}

type Pendiente = [de: Negocio, icono: typeof Home, texto: string, abrir: () => void]
function Pendientes({ l }: { l: Pendiente[] }) {
  return <section><h2>Para hoy</h2>{l.length ? <ul className="filas hoy">{l.map(([de, I, t, k]) => <li key={de + t} data-espacio={de}><button onClick={k}><span className="ico"><I size={19} /></span><span className="f-prin libre"><b>{t}</b><small>{ESPACIOS[de].nombre}</small></span><ChevronRight size={18} className="tenue" /></button></li>)}</ul> : <p className="al-dia"><Check size={20} />Estás al día. No hay nada pendiente.</p>}</section>
}

function TarjetaNegocio({ de, ruta, datos, children }: { de: Negocio; ruta: string; datos: [string, ReactNode, boolean?][]; children?: ReactNode }) {
  const { nombre, lema, icono: I } = ESPACIOS[de]
  return <article className="negocio" data-espacio={de}><a className="negocio-cab" href={'#/' + ruta}><span className="ico"><I size={24} /></span><span><b>{nombre}</b><small>{lema}</small></span><ArrowRight size={20} /></a>
    {datos.length ? <dl>{datos.map(([t, v, mal]) => <div key={t} className={mal ? 'mal' : ''}><dt>{t}</dt><dd>{v}</dd></div>)}</dl> : null}{children}</article>
}

export function InicioCentral() {
  const { empresa, apps, personas, actividades, documentos } = useDatos(), bio = useBio(), m = useApps(), fut = useFutbol(), r = fut.estado === 'conectado' ? fut.resumen : undefined, h = new Date().getHours()
  const publicar = actividades.filter((a) => a.encargado && a.estado === 'revision').length, firmar = documentos.filter(porFirmar).length
  const f = hoy(), sinContenido = apps.filter((a) => a.redes?.activa && !actividades.some((x) => x.clase === 'publicacion' && x.appId === a.id && x.fecha >= f && x.fecha <= sumarDias(f, 6)))
  const l: Pendiente[] = []
  if (bio.vencido.length) l.push(['bio', Bell, cuantos(bio.vencido.length, 'factura vencida', 'facturas vencidas'), () => ir('bio')])
  if (bio.abiertas.length) l.push(['bio', FileText, cuantos(bio.abiertas.length, 'cotización por responder', 'cotizaciones por responder'), () => ir('documentos/cotizacion')])
  if (bio.borradores.length) l.push(['bio', PenLine, cuantos(bio.borradores.length, 'documento sin terminar', 'documentos sin terminar'), () => ir('bio')])
  if (hayNube && apps.some(esFutbol) && fut.estado === 'sin') l.push(['apps', Link2, 'Conectar BioFutbol en este equipo', () => ir('suscripciones')])
  if (m.sinConfirmar) l.push(['apps', HandCoins, cuantos(m.sinConfirmar, 'pago por confirmar', 'pagos por confirmar'), () => ir('suscripciones')])
  if (m.sinValor) l.push(['apps', PenLine, cuantos(m.sinValor, 'cliente sin mensualidad', 'clientes sin mensualidad'), () => ir('clientes')])
  if (r?.porEscribir) l.push(['apps', MessageCircle, cuantos(r.porEscribir, 'mensaje de venta por enviar', 'mensajes de venta por enviar'), () => abrirFutbol('embudo.html')])
  if (r?.vencidos) l.push(['apps', Bell, cuantos(r.vencidos, 'club con el pago vencido', 'clubes con el pago vencido'), () => abrirFutbol('crm-cobros.html')])
  if (sinContenido.length) l.push(['apps', CalendarDays, sinContenido.length === 1 ? `${sinContenido[0].nombre} sin contenido esta semana` : `${sinContenido.length} apps sin contenido esta semana`, () => ir('contenido')])
  if (firmar) l.push(['empresa', ScrollText, cuantos(firmar, 'documento por firmar o pagar', 'documentos por firmar o pagar'), () => ir('equipo')])
  if (publicar) l.push(['empresa', ClipboardList, cuantos(publicar, 'publicación por aprobar', 'publicaciones por aprobar'), () => ir('equipo')])
  return <div className="pagina central"><header className="hola"><p>{fechaLarga(hoy())}</p><h1>{h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}</h1></header><EnEquipo />
    <div className="negocios">
      <TarjetaNegocio de="bio" ruta="bio" datos={[['Por cobrar', pesos(suma(bio.porCobrar.map((x) => x.s)))], ['Cotizaciones abiertas', pesos(suma(bio.abiertas.map(valorDoc)))]]}><div className="grupo-bot"><Boton v="primario" onClick={() => nuevoDe(empresa!, 'cotizacion')}><Plus size={17} />Cotizar</Boton><Boton onClick={() => ir('documentos')}>Documentos</Boton></div></TarjetaNegocio>
      <TarjetaNegocio de="apps" ruta="suscripciones" datos={[['Recaudado este mes', pesos(m.recaudado)], ['Clientes que pagan', m.activos]]}><div className="grupo-bot">{apps.length ? <><Boton v="primario" onClick={() => ir('clientes')}>Clientes</Boton><Boton onClick={() => ir('cartera')}>Cobros</Boton></> : <Boton v="primario" onClick={() => ir('apps')}><Plus size={17} />Agregar mis apps</Boton>}</div></TarjetaNegocio>
    </div>
    <Pendientes l={l} />
    <section data-espacio="empresa"><div className="saludo cab-apps"><h2>Mi equipo</h2><a href="#/equipo">Administrar</a></div>{personas.length ? <ul className="filas">{personas.map((p) => <li key={p.id}><a href={'#/equipo/' + p.id}><span className="inicial">{p.nombre[0]}</span><span className="f-prin"><b>{p.nombre}</b><small>{p.cargo}</small></span><ChevronRight size={18} className="tenue" /></a></li>)}</ul> : <p className="vacio">Agrega a quien trabaja contigo. Solo ve las apps, nunca BIO Colombia.</p>}</section></div>
}

export function InicioBio() {
  const { empresa: e, documentos, productos, terceros } = useDatos(), b = useBio(), hechos = recientes(b.docs.filter((d) => d.estado !== 'borrador'))
  const faltan = ([[!!e!.logo, 'Sube tu logo', 'ajustes'], [!!e!.banco || !!e!.cuentas?.length, 'Agrega tus datos bancarios', 'ajustes'], [productos.length > 0, 'Registra tu primer producto o servicio', 'productos'], [terceros.length > 0, 'Registra tu primer cliente', 'contactos']] as [boolean, string, string][]).filter((p) => !p[0])
  const resp = localStorage.getItem('respaldo'), sinResp = !hayNube && documentos.length > 4 && (!resp || Date.now() - Date.parse(resp) > 7 * 864e5)
  return <div className="pagina"><h1 className="solo-pc">BIO Colombia</h1>
    <dl className="cifras"><div><dt>Facturado este mes</dt><dd>{pesos(b.facturado)}</dd></div><div><dt>Por cobrar</dt><dd>{pesos(suma(b.porCobrar.map((x) => x.s)))}</dd></div><div className={b.vencido.length ? 'mal' : ''}><dt>Vencido</dt><dd>{pesos(suma(b.vencido.map((x) => x.s)))}</dd></div><div><dt>Cotizaciones abiertas</dt><dd>{pesos(suma(b.abiertas.map(valorDoc)))}</dd></div></dl>
    <section><h2>Crear</h2><div className="rapidos">{(['cotizacion', 'factura', 'remision', 'orden_compra', 'recibo'] as TipoComercial[]).map((t) => <button key={t} onClick={() => nuevoDe(e!, t)}><Petalo color={META[t].color} alto={34} /><span>{META[t].nombre}</span></button>)}<button onClick={() => ir('contratos')}><Petalo color={colorDoc('legal')} alto={34} /><span>Contrato</span></button><button onClick={() => ir('productos')}><Package size={26} color="var(--morado)" /><span>Productos</span></button></div></section>
    {faltan.length ? <section className="bloque"><h2>Para que tus documentos salgan completos</h2><ul className="pasos">{faltan.map(([, t, r]) => <li key={t}><a href={'#/' + r}>{t}</a></li>)}</ul></section> : null}
    {sinResp ? <p className="alerta">{resp ? 'Llevas más de una semana sin respaldo.' : 'Aún no has descargado un respaldo.'} <a href="#/ajustes">Descargar respaldo</a></p> : null}
    {b.porCobrar.length ? <section><h2>Por cobrar</h2><Filas porSaldo docs={b.porCobrar.slice(0, 5).map((x) => x.d)} /></section> : null}
    {b.borradores.length ? <section><h2>Sin terminar</h2><Filas docs={b.borradores.slice(0, 4)} /></section> : null}
    <section><div className="saludo cab-apps"><h2>Últimos documentos</h2>{hechos.length > 6 ? <a href="#/documentos">Ver todos</a> : null}</div>{hechos.length ? <Filas docs={hechos.slice(0, 6)} /> : <p className="vacio">Aquí verás lo que vayas creando. Empieza con una cotización.</p>}</section></div>
}

export function InicioApps() {
  const { apps } = useDatos(), m = useApps()
  return <div className="pagina"><h1 className="solo-pc">Apps</h1>
    <dl className="cifras"><div><dt>Recaudado este mes</dt><dd>{pesos(m.recaudado)}</dd></div><div><dt>Clientes que pagan</dt><dd>{m.activos}</dd></div><div><dt>Recaudo mensual</dt><dd>{pesos(m.mensual)}</dd></div><div className={m.vencido ? 'mal' : ''}><dt>Vencido</dt><dd>{pesos(m.vencido)}</dd></div></dl>
    <PagosPorConfirmar />{apps.length ? <MisApps /> : <p className="vacio">Agrega tus apps con un clic: vienen con su logo, sus planes y sus enlaces. <a href="#/apps">Agregar apps</a></p>}</div>
}

/** Cabecera del celular: siempre dice en qué negocio se está. */
export function Cabecera({ espacio, ruta, abrirMenu, menu, madre }: { madre?: string; espacio: Espacio; ruta: string; abrirMenu: () => void; menu: ReactNode }) {
  const x = espacio === 'inicio' ? undefined : ESPACIOS[espacio], I = x?.icono
  return <header className="cabecera" data-espacio={espacio}><div className="cabecera-fila">{madre === undefined ? null : <Volver madre={madre} />}{x && I ? <a className="cabecera-t" href={'#/' + x.nav[0][0]}><span className="ico"><I size={21} /></span><span><b>{x.nombre}</b><small>{x.lema}</small></span></a> : <a className="cabecera-t" href="#/">{menu}<span><b>{APP}</b></span></a>}<button className="cabecera-menu" aria-label="Abrir el menú" onClick={abrirMenu}><i /><i /></button></div>
    {x ? <nav className="secciones" aria-label={`Secciones de ${x.nombre}`}>{x.nav.map(([r, t]) => <a key={r} href={'#/' + r} aria-current={ruta === r ? 'page' : undefined} ref={(n) => { if (n && ruta === r) n.parentElement!.scrollLeft = n.offsetLeft - 60 }}>{t}</a>)}</nav> : null}</header>
}
