/** Módulo de la persona del equipo: su día, sus comisiones, su cuenta de cobro, sus apps y su perfil. */
import { useState } from 'react'
import { AppWindow, CalendarDays, Clapperboard, ExternalLink, FileText, HandCoins, Home, Plus, Receipt, Target, Trophy, UserRound, Users, Video } from 'lucide-react'
import type { Actividad, AppPropia, Persona } from '../domain/types'
import { totales } from '../domain/calculo'
import { basicoDe, cuentaDeCobro, finEtapa, informe, periodos, porCobrar, resumen, type Periodo } from '../domain/equipo'
import { bonosPorCobrar } from '../domain/incentivos'
import { fechaCorta, fechaLarga, hoy, idTexto, pesos, sumarDias } from '../domain/formato'
import { metricas, nivelCobro, type NivelCobro } from '../domain/ventas'
import { guardar, hayNube, nube, useDatos } from '../data/store'
import { crearDocApp, FilaPago } from './Clientes'
import { Meta } from './Incentivos'
import { colorApp, LogoApp } from './marca'
import { FilaCobro, FilaSeguimiento, seguimientosDeHoy, useCliente } from './Ventas'
import { actividadNueva, FilaActividad, useFicha } from './Contenido'
import { Salir } from './Cuenta'
import { abrirNuevo } from './Editor'
import { aviso, Boton, Campo, Elegir, ir, Municipio, SubirImagen, Texto } from './kit'

export type Nav = readonly (readonly [ruta: string, texto: string, icono: typeof Home, grupo?: string])[]
export const NAV_EQUIPO: Nav = [['', 'Mi día', Home], ['ventas', 'Ventas', Target, 'Clientes'], ['cartera', 'Cobros a clientes', HandCoins], ['clientes', 'Todos los clientes', Users], ['reuniones', 'Reuniones', Video], ['contenido', 'Calendario de redes', CalendarDays, 'Redes sociales'], ['guiones', 'Guiones', Clapperboard], ['comisiones', 'Metas y comisiones', Trophy, 'Mis ingresos'], ['cobro', 'Mi cuenta de cobro', Receipt], ['documentos', 'Documentos', FileText, 'Herramientas'], ['apps', 'Apps y precios', AppWindow], ['perfil', 'Mi perfil', UserRound]]
const actual = (p: Persona) => { const l = periodos(p, hoy()); return l.findLast((x) => x.desde <= hoy()) ?? l[0] }
const rango = (x: { desde: string; hasta: string }) => `${fechaCorta(x.desde)} a ${fechaCorta(x.hasta)}`

export function InicioEquipo({ crear }: { crear: () => void }) {
  const { empresa, yo, actividades, clientesApp, pagos } = useDatos(), p = yo!, f = hoy(), { abrir, ficha } = useFicha(), per = actual(p), R = resumen(p, pagos, per.desde, per.hasta)
  const pend = actividades.filter((a) => (a.clase === 'publicacion' && !['publicada', 'programada'].includes(a.estado) && a.fecha <= sumarDias(f, 2)) || (a.clase === 'publicacion' && a.estado === 'programada' && a.fecha < f) || (a.clase === 'reunion' && a.estado === 'agendada' && a.fecha <= sumarDias(f, 7))).sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
  const seguir = seguimientosDeHoy(clientesApp), { ver, ficha: fichaCliente } = useCliente()
  const cobrar = clientesApp.map((c) => ({ c, n: nivelCobro(c, f, p.gracia) })).filter((x): x is { c: typeof x.c; n: NivelCobro } => !!x.n && x.n !== 'dia').sort((a, b) => a.c.corte!.localeCompare(b.c.corte!))
  const n = (clase: Actividad['clase'], x: Partial<Actividad> = {}) => abrir(actividadNueva(empresa!.id, clase, x))
  return <div className="pagina inicio"><header className="saludo"><div><h1>Hola, {p.nombre.split(' ')[0]}</h1><p className="tenue sin">{fechaLarga(f)}</p></div><Boton v="primario" onClick={crear}><Plus size={18} />Crear documento</Boton></header>
    <Meta p={p} breve />
    <div className="rapidos">{([['Ventas', Target, () => ir('ventas')], ['Cobros', HandCoins, () => ir('cartera')], ['Publicación', CalendarDays, () => n('publicacion')], ['Reunión', Video, () => n('reunion')], ['Cuenta de cobro', Receipt, () => ir('cobro')]] as const).map(([t, I, k]) => <button key={t} onClick={k}><I size={24} color="var(--morado)" /><span>{t}</span></button>)}</div>
    <dl className="cifras"><div><dt>{per.inicial ? 'Básico del mes' : 'Básico y comisiones'}</dt><dd>{pesos(basicoDe(p, per) + R.ganado)}</dd></div><div><dt>Por confirmar</dt><dd>{pesos(R.porConfirmar)}</dd></div><div><dt>Clientes activos</dt><dd>{clientesApp.filter((c) => c.estado === 'activo').length}</dd></div><div><dt>Periodo</dt><dd className="menor">{rango(per)}</dd></div></dl>
    {seguir.length ? <section><h2>Contactar hoy ({seguir.length})</h2><ul className="filas">{seguir.slice(0, 6).map((c) => <FilaSeguimiento key={c.id} c={c} ver={ver} />)}</ul>{seguir.length > 6 ? <p className="arriba"><a href="#/ventas">Ver todos</a></p> : null}</section> : null}
    {cobrar.length ? <section><h2>Cobrar ({cobrar.length})</h2><ul className="filas">{cobrar.slice(0, 6).map((x) => <FilaCobro key={x.c.id} c={x.c} n={x.n} ver={ver} />)}</ul>{cobrar.length > 6 ? <p className="arriba"><a href="#/cartera">Ver todos</a></p> : null}</section> : null}
    <section><h2>Publicaciones y reuniones</h2>{pend.length ? <ul className="filas">{pend.map((a) => <FilaActividad key={a.id} a={a} abrir={abrir} />)}</ul> : <p className="vacio">No tienes pendientes. Buen momento para planear publicaciones de la semana.</p>}</section>
    {fichaCliente}{ficha}</div>
}

const estadoPeriodo = (p: Persona, x: Periodo): [string, string] => (p.pagados?.includes(x.desde) ? ['verde', 'Pagado'] : x.hasta >= hoy() ? ['azul', 'En curso'] : ['ambar', 'Por cobrar'])
export function Comisiones({ p }: { p: Persona }) {
  const { pagos } = useDatos(), l = periodos(p, hoy()), ahora = actual(p), [d, setD] = useState({ desde: ahora.desde, hasta: ahora.hasta }), R = resumen(p, pagos, d.desde, d.hasta), per = l.find((x) => x.desde === d.desde && x.hasta === d.hasta)
  return <div className="form"><div className="rejilla tres"><Campo label="Periodo"><Elegir valor={per?.desde ?? ''} alCambiar={(v) => { const x = l.find((y) => y.desde === v); if (x) setD({ desde: x.desde, hasta: x.hasta }) }} opciones={[...(per ? [] : [['', 'Fechas elegidas'] as [string, string]]), ...[...l].reverse().map((x) => [x.desde, `${x.inicial ? 'Primer mes, ' : ''}${rango(x)}`] as [string, string])]} /></Campo>
    <Campo label="Fecha de inicio"><Texto type="date" valor={d.desde} alCambiar={(desde) => desde && setD({ ...d, desde })} /></Campo><Campo label="Fecha de fin"><Texto type="date" valor={d.hasta} alCambiar={(hasta) => hasta && setD({ ...d, hasta })} /></Campo></div>
    <dl className="cifras"><div><dt>{!per ? 'Comisiones ganadas' : per.inicial ? 'Básico del mes' : 'Básico y comisiones'}</dt><dd>{pesos((per ? basicoDe(p, per) : 0) + R.ganado)}</dd></div><div><dt>Clientes nuevos</dt><dd>{pesos(R.nuevos)}</dd></div><div><dt>Recaudo a tiempo</dt><dd>{pesos(R.recaudo)}</dd></div><div><dt>Por confirmar</dt><dd>{pesos(R.porConfirmar)}</dd></div></dl>
    {R.lista.length ? <ul className="filas">{R.lista.map((c) => <FilaPago key={c.pago.id} p={c.pago} />)}</ul> : <p className="vacio">No hay pagos de clientes en estas fechas.</p>}</div>
}
export function PaginaComisiones() {
  const { yo } = useDatos(), p = yo!
  return <div className="pagina"><h1>Metas y comisiones</h1><Meta p={p} /><p className="tenue sin">Ganas {pesos(p.basico)} de básico todos los meses. Desde el {fechaLarga(sumarDias(finEtapa(p), 1))} sumas {p.pctNuevo} % del primer pago de cada cliente nuevo que consigas{p.pctAlto && p.metaAlta ? ` (${p.pctAlto} % en el mes que pases de ${pesos(p.metaAlta)} en clientes nuevos)` : ''} y {p.pctRecaudo} % de cada mensualidad pagada en su fecha o hasta {p.gracia} días después.</p><Comisiones p={p} /></div>
}

/** Una cuenta por periodo: se arma con honorarios, comisiones confirmadas y lo registrado en la app. */
export function CuentasDeCobro({ p }: { p: Persona }) {
  const todo = useDatos(), { empresa, documentos, pagos, yo } = todo
  const hechas = (x: Periodo) => documentos.find((d) => d.emisor === p.id && d.periodo === x.desde && d.estado !== 'anulado')
  const generar = (x: Periodo) => {
    if (yo && (!p.numeroId || !p.banco?.numero)) { aviso('Completa primero tu cédula y tu cuenta bancaria.', true); return ir('perfil') }
    const previa = hechas(x), c = cuentaDeCobro(p, empresa!, x, todo, hoy())
    if (previa) { guardar('documentos', { ...previa, lineas: c.lineas, informe: c.informe, fecha: c.fecha, empresaSnap: c.empresaSnap, terceroSnap: c.terceroSnap }); aviso('Actualizada con lo último'); return ir('documento/' + previa.id) }
    if (!c.lineas.length) return aviso('Todavía no hay valores confirmados para cobrar en este periodo.', true)
    abrirNuevo(guardar('documentos', c))
  }
  return <ul className="filas cobros">{[...periodos(p, hoy())].filter((x) => x.desde <= hoy()).reverse().map((x) => {
    const bonos = bonosPorCobrar(p, x, todo, hoy()).reduce((s, b) => s + b.valor, 0), R = resumen(p, pagos, x.desde, x.hasta), total = basicoDe(p, x) + porCobrar(p, x, todo).reduce((s, c) => s + c.valor, 0) + bonos, d = hechas(x), [k, t] = estadoPeriodo(p, x), n = informe(p, todo, x.desde, x.hasta).reduce((s, y) => s + y.items.length, 0)
    return <li key={x.desde} className="con-botones"><span className="f-prin libre"><b>{x.inicial ? 'Primer mes' : 'Básico y comisiones'}: {fechaLarga(x.desde)} a {fechaLarga(x.hasta)}</b><small>{pesos(total)} {p.pagados?.includes(x.desde) ? 'cobrados' : 'por cobrar'}{bonos ? `, con ${pesos(bonos)} en bonos` : ''}{R.porConfirmar ? `, ${pesos(R.porConfirmar)} sin confirmar` : ''}. {n} actividades en el informe.</small></span><span className={'estado e-' + k}>{t}</span>
      <div className="grupo-bot">{d ? <Boton onClick={() => ir('documento/' + d.id)}>{d.numero ? `Ver ${d.numero}` : 'Abrir borrador'} ({pesos(totales(d.lineas).total)})</Boton> : null}{yo && !d?.firmado ? <Boton v={d ? 'normal' : 'primario'} onClick={() => generar(x)}>{d ? 'Actualizar con lo último' : 'Generar cuenta de cobro'}</Boton> : null}</div></li>
  })}</ul>
}
export function PaginaCobro() {
  const { yo } = useDatos(), p = yo!, falta = [!p.numeroId && 'cédula', !p.banco?.numero && 'cuenta bancaria', !p.firma && 'firma'].filter(Boolean)
  return <div className="pagina"><h1>Cuenta de cobro</h1><p className="tenue sin">Un clic y queda lista: toma tu básico, tus comisiones confirmadas, tus bonos y todo lo que registraste en la app. Al terminarla, la empresa la recibe para pagarla.</p>
    {falta.length ? <p className="alerta">Para que salga completa falta tu {falta.join(', tu ')}. <a href="#/perfil">Completar mi perfil</a></p> : null}<CuentasDeCobro p={p} /></div>
}

export function PaginaPerfil() {
  const { yo, usuario } = useDatos(), [p, setP] = useState(yo!), set = (x: Partial<Persona>) => setP({ ...p, ...x }), b = p.banco ?? { banco: '', tipo: 'Ahorros', numero: '' }
  const ok = () => { guardar('personas', { ...yo!, telefono: p.telefono, direccion: p.direccion, municipio: p.municipio, banco: p.banco, firma: p.firma }); aviso('Datos guardados') }
  const clave = async () => { try { await (await nube()).recuperar(usuario!); aviso('Te enviamos un correo para cambiar la clave.') } catch (e) { aviso((e as Error).message, true) } }
  return <div className="pagina"><h1>Mi perfil</h1><div className="form ancho-form"><section><h2>Mis datos</h2><p className="tenue">{p.nombre}, {idTexto({ tipoId: '13', numeroId: p.numeroId }) || 'sin cédula registrada'}. Si hay un error en el nombre o la cédula, pide que lo corrija el administrador.</p><div className="rejilla"><Campo label="WhatsApp"><Texto type="tel" valor={p.telefono} alCambiar={(telefono) => set({ telefono })} /></Campo><Campo label="Ciudad"><Municipio valor={p.municipio} alCambiar={(municipio) => set({ municipio })} /></Campo><Campo label="Dirección" ancho><Texto valor={p.direccion} alCambiar={(direccion) => set({ direccion })} /></Campo></div></section>
    <section><h2>Dónde recibo mis pagos</h2><div className="rejilla"><Campo label="Banco"><Texto valor={b.banco} alCambiar={(banco) => set({ banco: { ...b, banco } })} /></Campo><Campo label="Tipo"><Elegir valor={b.tipo} alCambiar={(tipo) => set({ banco: { ...b, tipo } })} opciones={[['Ahorros', 'Ahorros'], ['Corriente', 'Corriente'], ['Billetera', 'Nequi, Daviplata u otra']]} /></Campo><Campo label="Número"><Texto inputMode="numeric" valor={b.numero} alCambiar={(numero) => set({ banco: { ...b, numero } })} /></Campo><Campo label="Llave Bre-B (opcional)"><Texto valor={b.llave} alCambiar={(llave) => set({ banco: { ...b, llave } })} /></Campo></div></section>
    <section><h2>Mi firma</h2><p className="tenue">Sale solo en tus cuentas de cobro.</p><SubirImagen valor={p.firma ?? undefined} texto="Subir firma" alCambiar={(firma) => set({ firma: firma ?? null })} /></section>
    <div className="fijo-abajo"><Boton v="primario" onClick={ok}>Guardar mis datos</Boton></div></div>
    {hayNube ? <section className="bloque"><h2>Mi cuenta</h2><p>Ingresaste como <b>{usuario}</b>.</p><div className="grupo-bot"><Boton onClick={clave}>Cambiar mi clave</Boton><Salir /></div></section> : null}</div>
}

export function PaginaApps({ alEditar }: { alEditar?: (a: AppPropia) => void }) {
  const { apps, yo, clientesApp, pagos, empresa } = useDatos(), f = hoy(), mes = f.slice(0, 8) + '01'
  return <>{apps.map((a) => { const m = metricas(clientesApp.filter((c) => c.appId === a.id), pagos.filter((x) => x.app === a.nombre), mes, f, f); return <section className="ficha-app" key={a.id} style={colorApp(a)}><header><LogoApp a={a} t={64} /><div><h2>{a.nombre}</h2><p>{a.publico}</p></div>{alEditar ? <Boton onClick={() => alEditar(a)}>Editar</Boton> : null}</header>
    <div className="ficha-app-cuerpo">{a.descripcion ? <p>{a.descripcion}.</p> : null}
    {m.activos || m.interesados ? <dl className="cifras"><div><dt>Clientes activos</dt><dd>{m.activos}</dd></div><div><dt>Recaudo mensual</dt><dd>{pesos(m.mensual)}</dd></div><div><dt>Nuevos este mes</dt><dd>{m.nuevos}</dd></div><div className={m.vencido ? 'mal' : ''}><dt>Vencido</dt><dd>{pesos(m.vencido)}</dd></div></dl> : null}
    {a.planes.length ? <ul className="planes">{a.planes.map((p) => <li key={p.id}><b>{p.nombre}</b><span>{p.mensual ? `${pesos(p.mensual)} ${p.porUnidad ? `al mes, por cada uno de los ${p.porUnidad}`.replace(/uno de los (ambulancias|sedes)/, 'una de las $1') : 'al mes'}` : p.implementacion ? `${pesos(p.implementacion)}, pago único` : 'Valor por definir'}</span><span>{p.mensual && p.implementacion ? `${pesos(p.implementacion)} de implementación` : ''}</span></li>)}</ul> : null}
    {a.nota ? <p className="tenue">{a.nota}</p> : null}
    <div className="grupo-bot"><Boton onClick={() => crearDocApp('cotizacion', a, undefined, empresa!)}><FileText size={16} />Cotizar</Boton>{a.enlaces.filter((x) => /^https?:/.test(x.url)).map((x) => <a className="btn btn-normal" key={x.t} href={x.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{x.t}</a>)}</div></div></section> })}
    {!apps.length ? <p className="vacio">{yo ? 'Aún no hay apps asignadas.' : 'Agrega tus apps con un clic: vienen con su logo, sus colores, sus planes y sus enlaces.'}</p> : null}</>
}
export const Preparando = ({ texto, children }: { texto: string; children?: React.ReactNode }) => <main className="bienvenida"><h1>{texto}</h1>{children}<Salir /></main>
