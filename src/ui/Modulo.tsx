/** Módulo de la persona del equipo: su día, sus comisiones, su cuenta de cobro, sus apps y su perfil. */
import { useState } from 'react'
import { AppWindow, CalendarDays, Check, ChevronDown, ChevronRight, Clapperboard, ExternalLink, FileText, HandCoins, Home, Palette, Plus, Receipt, Target, Trophy, UserRound, Users, Video } from 'lucide-react'
import type { Actividad, AppPropia, Persona } from '../domain/types'
import { totales } from '../domain/calculo'
import { basicoDe, cuentaDeCobro, informe, periodos, porCobrar, resumen, type Periodo } from '../domain/equipo'
import { bonosPorCobrar, ganancias } from '../domain/incentivos'
import { fechaCorta, fechaLarga, hoy, idTexto, pesos, sumarDias } from '../domain/formato'
import { metricas, nivelCobro, type NivelCobro } from '../domain/ventas'
import { esFirmable } from '../domain/firmas'
import { esFutbol } from '../domain/futbol'
import { abrirFutbol, useFutbol } from '../data/futbol'
import { guardar, hayNube, nube, useDatos } from '../data/store'
import { crearDocApp, FilaPago } from './Clientes'
import { Cuenta, Panel, Puntualidad, ResumenGanado, Simulador } from './Ganancias'
import { colorApp, LogoApp } from './marca'
import { FilaCobro, FilaSeguimiento, seguimientosDeHoy, useCliente } from './Ventas'
import { AbrirApp, ConexionFutbol, MisApps } from './Futbol'
import { actividadNueva, FilaActividad, useFicha } from './Contenido'
import { DibujarFirma } from './Firmas'
import { Salir } from './Cuenta'
import { abrirNuevo } from './Editor'
import { aviso, Boton, Campo, Elegir, ir, Municipio, SubirImagen, Texto } from './kit'

export type Nav = readonly (readonly [ruta: string, texto: string, icono: typeof Home, grupo?: string])[]
export const NAV_EQUIPO: Nav = [['', 'Mi día', Home], ['ventas', 'Ventas', Target, 'Clientes'], ['cartera', 'Cobros a clientes', HandCoins], ['clientes', 'Todos los clientes', Users], ['reuniones', 'Reuniones', Video], ['contenido', 'Calendario de redes', CalendarDays, 'Redes sociales'], ['guiones', 'Guiones', Clapperboard], ['marcas', 'Marcas y prompts', Palette], ['comisiones', 'Metas y comisiones', Trophy, 'Mis ingresos'], ['cobro', 'Mi cuenta de cobro', Receipt], ['documentos', 'Documentos', FileText, 'Herramientas'], ['apps', 'Apps y precios', AppWindow], ['perfil', 'Mi perfil', UserRound]]
const actual = (p: Persona) => { const l = periodos(p, hoy()); return l.findLast((x) => x.desde <= hoy()) ?? l[0] }
const rango = (x: { desde: string; hasta: string }) => `${fechaCorta(x.desde)} a ${fechaCorta(x.hasta)}`

export function InicioEquipo({ crear }: { crear: () => void }) {
  const { empresa, yo, actividades, clientesApp, apps, documentos } = useDatos(), p = yo!, f = hoy(), { abrir, ficha } = useFicha(), per = actual(p)
  const pend = actividades.filter((a) => (a.clase === 'publicacion' && !['publicada', 'programada'].includes(a.estado) && a.fecha <= sumarDias(f, 2)) || (a.clase === 'publicacion' && a.estado === 'programada' && a.fecha < f) || (a.clase === 'reunion' && a.estado === 'agendada' && a.fecha <= sumarDias(f, 7))).sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
  const seguir = seguimientosDeHoy(clientesApp), { ver, ficha: fichaCliente } = useCliente()
  const cobrar = clientesApp.map((c) => ({ c, n: nivelCobro(c, f, p.gracia) })).filter((x): x is { c: typeof x.c; n: NivelCobro } => !!x.n && x.n !== 'dia').sort((a, b) => a.c.corte!.localeCompare(b.c.corte!))
  const f2 = useFutbol(), fut = apps.find(esFutbol), escribir = fut && f2.estado === 'conectado' ? f2.resumen?.porEscribir ?? 0 : 0
  const n = (clase: Actividad['clase'], x: Partial<Actividad> = {}) => abrir(actividadNueva(empresa!.id, clase, x))
  return <div className="pagina inicio"><header className="saludo"><div><h1>Hola, {p.nombre.split(' ')[0]}</h1><p className="tenue sin">{fechaLarga(f)}</p></div><Boton v="primario" onClick={crear}><Plus size={18} />Crear documento</Boton></header>
    {documentos.filter((d) => esFirmable(d) && d.estado === 'emitido' && !d.firmas?.colaborador).map((d) => <section className="bloque contrato-hoy" key={d.id}><h2>Tu contrato está listo para firmar</h2><p>Léelo con calma y fírmalo con el dedo desde aquí.</p><div><Boton v="primario" onClick={() => ir('documento/' + d.id)}>Leer y firmar</Boton></div></section>)}
    {seguir.length || escribir ? <section><h2>Contactar hoy ({seguir.length + escribir})</h2><ul className="filas">{escribir && fut ? <li><button onClick={() => abrirFutbol('embudo.html')}><LogoApp a={fut} t={40} /><span className="f-prin libre"><b>{escribir} {escribir === 1 ? 'mensaje' : 'mensajes'} de venta por enviar</b><small>Interesados de BioFutbol, en su embudo</small></span><ChevronRight size={18} className="tenue" /></button></li> : null}{seguir.slice(0, 4).map((c) => <FilaSeguimiento key={c.id} c={c} ver={ver} />)}</ul>{seguir.length > 4 ? <p className="arriba"><a href="#/ventas">Ver todos</a></p> : null}</section> : null}
    {cobrar.length ? <section><h2>Cobrar ({cobrar.length})</h2><ul className="filas">{cobrar.slice(0, 4).map((x) => <FilaCobro key={x.c.id} c={x.c} n={x.n} ver={ver} />)}</ul>{cobrar.length > 4 ? <p className="arriba"><a href="#/cartera">Ver todos</a></p> : null}</section> : null}
    {pend.length ? <section><h2>Publicaciones y reuniones ({pend.length})</h2><ul className="filas">{pend.slice(0, 5).map((a) => <FilaActividad key={a.id} a={a} abrir={abrir} />)}</ul>{pend.length > 5 ? <p className="arriba"><a href="#/contenido">Ver el calendario</a></p> : null}</section> : null}
    {seguir.length || escribir || cobrar.length || pend.length ? null : <p className="al-dia"><Check size={20} />Estás al día. Buen momento para buscar interesados o planear publicaciones.</p>}
    <ResumenGanado p={p} per={per} />
    <div className="rapidos">{([['Ventas', Target, () => ir('ventas')], ['Publicación', CalendarDays, () => n('publicacion')], ['Reunión', Video, () => n('reunion')], ['Cuenta de cobro', Receipt, () => ir('cobro')]] as const).map(([t, I, k]) => <button key={t} onClick={k}><I size={24} color="var(--morado)" /><span>{t}</span></button>)}</div>
    <MisApps p={p} per={per} />
    {fichaCliente}{ficha}</div>
}

const estadoPeriodo = (p: Persona, x: Periodo): [string, string] => (p.pagados?.includes(x.desde) ? ['verde', 'Pagado'] : x.hasta >= hoy() ? ['azul', 'En curso'] : ['ambar', 'Por cobrar'])
export function Comisiones({ p }: { p: Persona }) {
  const todo = useDatos(), { pagos } = todo, l = periodos(p, hoy()), ahora = actual(p), [d, setD] = useState({ desde: ahora.desde, hasta: ahora.hasta }), R = resumen(p, pagos, d.desde, d.hasta), per = l.find((x) => x.desde === d.desde && x.hasta === d.hasta)
  return <div className="form"><div className="rejilla tres"><Campo label="Periodo"><Elegir valor={per?.desde ?? ''} alCambiar={(v) => { const x = l.find((y) => y.desde === v); if (x) setD({ desde: x.desde, hasta: x.hasta }) }} opciones={[...(per ? [] : [['', 'Fechas elegidas'] as [string, string]]), ...[...l].reverse().map((x) => [x.desde, `${x.inicial ? 'Primer mes, ' : ''}${rango(x)}`] as [string, string])]} /></Campo>
    <Campo label="Fecha de inicio"><Texto type="date" valor={d.desde} alCambiar={(desde) => desde && setD({ ...d, desde })} /></Campo><Campo label="Fecha de fin"><Texto type="date" valor={d.hasta} alCambiar={(hasta) => hasta && setD({ ...d, hasta })} /></Campo></div>
    <dl className="cifras"><div><dt>{!per ? 'Comisiones ganadas' : per.inicial ? 'Básico del mes' : 'Total ganado'}</dt><dd>{pesos(per ? ganancias(p, per, todo, hoy()).total : R.ganado)}</dd></div><div><dt>Comisión por ventas</dt><dd>{pesos(R.nuevos)}</dd></div><div><dt>Comisión por cobros</dt><dd>{pesos(R.recaudo)}</dd></div><div><dt>Por confirmar</dt><dd>{pesos(R.porConfirmar)}</dd></div></dl>
    {R.lista.length ? <ul className="filas">{R.lista.map((c) => <FilaPago key={c.pago.id} p={c.pago} />)}</ul> : <p className="vacio">No hay pagos de clientes en estas fechas.</p>}</div>
}
export function PaginaComisiones() {
  const todo = useDatos(), p = todo.yo!, per = actual(p)
  return <div className="pagina"><h1>Metas y comisiones</h1><Panel p={p} per={per} /><Simulador p={p} per={per} /><Puntualidad p={p} /><Cuenta p={p} g={ganancias(p, per, todo, hoy())} titulo="Así se calcula lo que llevas" /><p className="tenue sin">Cuentan solo los pagos que la empresa ya confirmó.</p><section><h2>Pagos de tus clientes</h2><Comisiones p={p} /></section></div>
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
    return <li key={x.desde} className="con-botones"><span className="f-prin libre"><b>{x.inicial ? 'Primer mes' : 'Básico y comisiones'}: {fechaLarga(x.desde)} a {fechaLarga(x.hasta)}</b><small>{pesos(total)} {p.pagados?.includes(x.desde) ? 'cobrados' : 'por cobrar'}{bonos ? `, con ${pesos(bonos)} en bonos y comisión adicional` : ''}{R.porConfirmar ? `, ${pesos(R.porConfirmar)} sin confirmar` : ''}. {n} {n === 1 ? 'actividad' : 'actividades'} en el informe.</small></span><span className={'estado e-' + k}>{t}</span>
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
    <section><h2>Mi firma</h2><p className="tenue">Sale solo en tus cuentas de cobro.</p><SubirImagen valor={p.firma ?? undefined} texto="Subir firma" alCambiar={(firma) => set({ firma: firma ?? null })} /><div><DibujarFirma alFirmar={(firma) => set({ firma })} /></div></section>
    <div className="fijo-abajo"><Boton v="primario" onClick={ok}>Guardar mis datos</Boton></div></div>
    <ConexionFutbol />{hayNube ? <section className="bloque"><h2>Mi cuenta</h2><p>Ingresaste como <b>{usuario}</b>.</p><div className="grupo-bot"><Boton onClick={clave}>Cambiar mi clave</Boton><Salir /></div></section> : null}</div>
}

const desdeCuanto = (a: AppPropia) => { const mes = a.planes.map((x) => x.mensual).filter(Boolean), uno = a.planes.map((x) => x.implementacion).filter(Boolean); return mes.length ? `Desde ${pesos(Math.min(...mes))} al mes` : uno.length ? `Desde ${pesos(Math.min(...uno))}` : 'Valor por definir' }
/** El dueño ve cada app completa, para editarla. Su equipo ve una lista corta y abre la que necesita. */
export function PaginaApps({ alEditar }: { alEditar?: (a: AppPropia) => void }) {
  const { apps, yo, clientesApp, pagos, empresa } = useDatos(), f = hoy(), mes = f.slice(0, 8) + '01'
  if (!apps.length) return <p className="vacio">{yo ? 'Aún no hay apps asignadas.' : 'Agrega tus apps con un clic: vienen con su logo, sus colores, sus planes y sus enlaces.'}</p>
  const cuerpo = (a: AppPropia) => { const m = metricas(clientesApp.filter((c) => c.appId === a.id), pagos.filter((x) => x.app === a.nombre), mes, f, f), enlaces = a.enlaces.filter((x) => /^https?:/.test(x.url)); return <div className="ficha-app-cuerpo">{a.descripcion ? <p>{a.descripcion}.</p> : null}
    {alEditar && (m.activos || m.interesados) ? <dl className="cifras"><div><dt>Clientes activos</dt><dd>{m.activos}</dd></div><div><dt>Recaudo mensual</dt><dd>{pesos(m.mensual)}</dd></div><div><dt>Nuevos este mes</dt><dd>{m.nuevos}</dd></div><div className={m.vencido ? 'mal' : ''}><dt>Vencido</dt><dd>{pesos(m.vencido)}</dd></div></dl> : null}
    {a.planes.length ? <ul className="planes">{a.planes.map((p) => <li key={p.id}><b>{p.nombre}</b><span>{p.mensual ? `${pesos(p.mensual)} ${p.porUnidad ? `al mes, por cada uno de los ${p.porUnidad}`.replace(/uno de los (ambulancias|sedes)/, 'una de las $1') : 'al mes'}` : p.implementacion ? `${pesos(p.implementacion)}, pago único` : 'Valor por definir'}</span><span>{p.mensual && p.implementacion ? `${pesos(p.implementacion)} de implementación` : ''}</span></li>)}</ul> : null}
    {a.nota ? <p className="tenue">{a.nota}</p> : null}
    <div className="grupo-bot"><AbrirApp a={a} /><Boton onClick={() => crearDocApp('cotizacion', a, undefined, empresa!)}><FileText size={16} />Cotizar</Boton>{alEditar ? enlaces.map((x) => <a className="btn btn-normal" key={x.t} href={x.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{x.t}</a>) : null}</div>
    {!alEditar && enlaces.length ? <ul className="enlaces-app">{enlaces.map((x) => <li key={x.t}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.t}<ExternalLink size={16} /></a></li>)}</ul> : null}</div> }
  if (!alEditar) return <div className="apps-lista">{apps.map((a) => <details key={a.id} name="apps" style={colorApp(a)}><summary><LogoApp a={a} t={44} /><span><b>{a.nombre}</b><small>{a.publico}</small><small className="desde">{desdeCuanto(a)}</small></span><ChevronDown size={20} /></summary>{cuerpo(a)}</details>)}</div>
  return <>{apps.map((a) => <section className="ficha-app" key={a.id} style={colorApp(a)}><header><LogoApp a={a} t={64} /><div><h2>{a.nombre}</h2><p>{a.publico}</p></div><Boton onClick={() => alEditar(a)}>Editar</Boton></header>{cuerpo(a)}</section>)}</>
}
export const Preparando = ({ texto, children }: { texto: string; children?: React.ReactNode }) => <main className="bienvenida"><h1>{texto}</h1>{children}<Salir /></main>
