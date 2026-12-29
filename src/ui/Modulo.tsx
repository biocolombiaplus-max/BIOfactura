/** Módulo de la persona del equipo: su día, sus comisiones, su cuenta de cobro, sus apps y su perfil. */
import { useState } from 'react'
import { AppWindow, BadgePercent, CalendarDays, Clapperboard, ExternalLink, FileText, HandCoins, Home, Plus, Receipt, UserRound, Users, Video } from 'lucide-react'
import type { Actividad, Persona } from '../domain/types'
import { totales } from '../domain/calculo'
import { cuentaDeCobro, diasPara, finEtapa, informe, periodos, porCobrar, resumen, type Periodo } from '../domain/equipo'
import { fechaCorta, fechaLarga, hoy, idTexto, pesos, sumarDias } from '../domain/formato'
import { guardar, hayNube, nube, useDatos } from '../data/store'
import { FilaPago, pago } from './Clientes'
import { actividadNueva, FilaActividad, useFicha } from './Contenido'
import { Salir } from './Cuenta'
import { abrirNuevo } from './Editor'
import { aviso, Boton, Campo, Elegir, ir, Municipio, SubirImagen, Texto } from './kit'

export const NAV_EQUIPO = [['', 'Mi día', Home], ['contenido', 'Calendario de redes', CalendarDays], ['guiones', 'Guiones', Clapperboard], ['reuniones', 'Reuniones', Video], ['clientes', 'Clientes', Users], ['documentos', 'Documentos', FileText], ['comisiones', 'Mis comisiones', BadgePercent], ['cobro', 'Cuenta de cobro', Receipt], ['apps', 'Apps', AppWindow], ['perfil', 'Mi perfil', UserRound]] as const
const actual = (p: Persona) => { const l = periodos(p, hoy()); return l.findLast((x) => x.desde <= hoy()) ?? l[0] }
const rango = (x: { desde: string; hasta: string }) => `${fechaCorta(x.desde)} a ${fechaCorta(x.hasta)}`

export function InicioEquipo({ crear }: { crear: () => void }) {
  const { empresa, yo, actividades, clientesApp, pagos } = useDatos(), p = yo!, f = hoy(), { abrir, ficha } = useFicha(), per = actual(p), R = resumen(p, pagos, per.desde, per.hasta)
  const pend = actividades.filter((a) => (a.clase === 'publicacion' && !['publicada', 'programada'].includes(a.estado) && a.fecha <= sumarDias(f, 2)) || (a.clase === 'publicacion' && a.estado === 'programada' && a.fecha < f) || (a.clase === 'reunion' && a.estado === 'agendada' && a.fecha <= sumarDias(f, 7))).sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
  const cobrar = clientesApp.filter((c) => c.estado === 'activo' && c.corte && diasPara(c.corte, f) <= 5).sort((a, b) => a.corte!.localeCompare(b.corte!))
  const n = (clase: Actividad['clase'], x: Partial<Actividad> = {}) => abrir(actividadNueva(empresa!.id, clase, x))
  return <div className="pagina inicio"><header className="saludo"><div><h1>Hola, {p.nombre.split(' ')[0]}</h1><p className="tenue sin">{fechaLarga(f)}</p></div><Boton v="primario" onClick={crear}><Plus size={18} />Crear documento</Boton></header>
    <div className="rapidos">{([['Publicación', CalendarDays, () => n('publicacion')], ['Guion', Clapperboard, () => n('guion')], ['Reunión', Video, () => n('reunion')], ['Clientes', Users, () => ir('clientes')], ['Cuenta de cobro', Receipt, () => ir('cobro')]] as const).map(([t, I, k]) => <button key={t} onClick={k}><I size={24} color="var(--morado)" /><span>{t}</span></button>)}</div>
    <dl className="cifras"><div><dt>{per.inicial ? 'Honorario de la etapa' : 'Comisiones ganadas'}</dt><dd>{pesos(per.inicial ? p.basico : R.ganado)}</dd></div><div><dt>Por confirmar</dt><dd>{pesos(R.porConfirmar)}</dd></div><div><dt>Clientes activos</dt><dd>{clientesApp.filter((c) => c.estado === 'activo').length}</dd></div><div><dt>Periodo</dt><dd className="menor">{rango(per)}</dd></div></dl>
    <section><h2>Para hoy y los próximos días</h2>{pend.length ? <ul className="filas">{pend.map((a) => <FilaActividad key={a.id} a={a} abrir={abrir} />)}</ul> : <p className="vacio">No tienes pendientes. Buen momento para planear publicaciones de la semana.</p>}</section>
    {cobrar.length ? <section><h2>Pagos para recordar</h2><ul className="filas">{cobrar.map((c) => { const x = pago(c, f); return <li key={c.id}><a href="#/clientes"><HandCoins size={22} color="var(--morado)" /><span className="f-prin"><b>{c.nombre}</b><small>{x.dias! < 0 && -x.dias! > p.gracia ? 'Ya pasó el plazo de la comisión' : `Si paga hasta el ${fechaCorta(sumarDias(c.corte!, p.gracia))} ganas ${pesos(c.mensual * p.pctRecaudo / 100)}`}</small></span><span className="f-val"><b>{pesos(c.mensual)}</b><span className={'estado e-' + x.k}>{x.t}</span></span></a></li> })}</ul></section> : null}
    {ficha}</div>
}

const estadoPeriodo = (p: Persona, x: Periodo): [string, string] => (p.pagados?.includes(x.desde) ? ['verde', 'Pagado'] : x.hasta >= hoy() ? ['azul', 'En curso'] : ['ambar', 'Por cobrar'])
export function Comisiones({ p }: { p: Persona }) {
  const { pagos } = useDatos(), l = periodos(p, hoy()), ahora = actual(p), [d, setD] = useState({ desde: ahora.desde, hasta: ahora.hasta }), R = resumen(p, pagos, d.desde, d.hasta), per = l.find((x) => x.desde === d.desde && x.hasta === d.hasta)
  return <div className="form"><div className="rejilla tres"><Campo label="Periodo"><Elegir valor={per?.desde ?? ''} alCambiar={(v) => { const x = l.find((y) => y.desde === v); if (x) setD({ desde: x.desde, hasta: x.hasta }) }} opciones={[...(per ? [] : [['', 'Fechas elegidas'] as [string, string]]), ...[...l].reverse().map((x) => [x.desde, `${x.inicial ? 'Etapa inicial, ' : ''}${rango(x)}`] as [string, string])]} /></Campo>
    <Campo label="Fecha de inicio"><Texto type="date" valor={d.desde} alCambiar={(desde) => desde && setD({ ...d, desde })} /></Campo><Campo label="Fecha de fin"><Texto type="date" valor={d.hasta} alCambiar={(hasta) => hasta && setD({ ...d, hasta })} /></Campo></div>
    <dl className="cifras"><div><dt>{per?.inicial ? 'Honorario fijo' : 'Total ganado'}</dt><dd>{pesos(per?.inicial ? p.basico : R.ganado)}</dd></div><div><dt>Clientes nuevos</dt><dd>{pesos(R.nuevos)}</dd></div><div><dt>Recaudo a tiempo</dt><dd>{pesos(R.recaudo)}</dd></div><div><dt>Por confirmar</dt><dd>{pesos(R.porConfirmar)}</dd></div></dl>
    {R.lista.length ? <ul className="filas">{R.lista.map((c) => <FilaPago key={c.pago.id} p={c.pago} />)}</ul> : <p className="vacio">No hay pagos de clientes en estas fechas.</p>}</div>
}
export function PaginaComisiones() {
  const { yo } = useDatos(), p = yo!
  return <div className="pagina"><h1>Mis comisiones</h1><p className="tenue sin">Hasta el {fechaLarga(finEtapa(p))}: honorario fijo de {pesos(p.basico)}. Después: {p.pctNuevo} % del primer pago de cada cliente nuevo que consigas y {p.pctRecaudo} % de cada mensualidad pagada en su fecha o hasta {p.gracia} días después.</p><Comisiones p={p} /></div>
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
    const R = resumen(p, pagos, x.desde, x.hasta), total = (x.inicial ? p.basico : 0) + porCobrar(p, x, todo).reduce((s, c) => s + c.valor, 0), d = hechas(x), [k, t] = estadoPeriodo(p, x), n = informe(p, todo, x.desde, x.hasta).reduce((s, y) => s + y.items.length, 0)
    return <li key={x.desde} className="con-botones"><span className="f-prin libre"><b>{x.inicial ? 'Etapa inicial' : 'Comisiones'}: {fechaLarga(x.desde)} a {fechaLarga(x.hasta)}</b><small>{pesos(total)} {p.pagados?.includes(x.desde) ? 'cobrados' : 'por cobrar'}{R.porConfirmar ? `, ${pesos(R.porConfirmar)} sin confirmar` : ''}. {n} actividades en el informe.</small></span><span className={'estado e-' + k}>{t}</span>
      <div className="grupo-bot">{d ? <Boton onClick={() => ir('documento/' + d.id)}>{d.numero ? `Ver ${d.numero}` : 'Abrir borrador'} ({pesos(totales(d.lineas).total)})</Boton> : null}{yo && !d?.firmado ? <Boton v={d ? 'normal' : 'primario'} onClick={() => generar(x)}>{d ? 'Actualizar con lo último' : 'Generar cuenta de cobro'}</Boton> : null}</div></li>
  })}</ul>
}
export function PaginaCobro() {
  const { yo } = useDatos(), p = yo!, falta = [!p.numeroId && 'cédula', !p.banco?.numero && 'cuenta bancaria', !p.firma && 'firma'].filter(Boolean)
  return <div className="pagina"><h1>Cuenta de cobro</h1><p className="tenue sin">Un clic y queda lista: toma tus honorarios, tus comisiones confirmadas y todo lo que registraste en la app. Al terminarla, la empresa la recibe para pagarla.</p>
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

export function PaginaApps({ editar }: { editar?: React.ReactNode }) {
  const { apps, yo } = useDatos()
  return <>{apps.map((a) => <section className="bloque" key={a.id}><h2>{a.nombre}</h2>{a.descripcion ? <p className="tenue">{a.descripcion}.</p> : null}
    <div className="grupo-bot">{a.enlaces.filter((x) => /^https?:/.test(x.url)).map((x) => <a className="btn btn-normal" key={x.t} href={x.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{x.t}</a>)}</div>
    {a.planes.length ? <ul className="planes">{a.planes.map((p) => <li key={p.id}><b>{p.nombre}</b><span>{pesos(p.implementacion)} de implementación</span><span>{pesos(p.mensual)} {p.porUnidad ? `por cada uno de los ${p.porUnidad}, al mes` : 'al mes'}</span></li>)}</ul> : null}</section>)}
    {!apps.length ? <p className="vacio">{yo ? 'Aún no hay apps asignadas.' : 'Registra las apps que vendes por suscripción, con sus planes y enlaces.'}</p> : null}{editar}</>
}
export const Preparando = ({ texto, children }: { texto: string; children?: React.ReactNode }) => <main className="bienvenida"><h1>{texto}</h1>{children}<Salir /></main>
