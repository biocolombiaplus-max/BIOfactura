/** Clientes de las apps: planes, fechas de pago, pagos reportados y documentos listos. */
import { useState } from 'react'
import { Check, MessageCircle, Plus, ArrowLeft } from 'lucide-react'
import type { AppPropia, ClienteApp, Documento, Empresa, Etapa, Linea, PagoApp } from '../domain/types'
import { colorDoc, META, nuevoDocumento } from '../domain/documentos'
import { camposApp, comision, diasPara, valorPlan } from '../domain/equipo'
import { marcaDe } from '../domain/catalogoApps'
import { fechaCorta, fechaLarga, hoy, numero, pesos, sumarMes } from '../domain/formato'
import { avanzarA, etapaDe, MOTIVOS, nivelCobro, PASOS, pasoDe } from '../domain/ventas'
import { legalDesde, plantilla } from '../domain/plantillas'
import { terceroDeCliente } from '../data/equipo'
import { borrar, guardar, leer, useDatos } from '../data/store'
import { actividadNueva, useFicha } from './Contenido'
import { abrirNuevo } from './Editor'
import { escribirCobro, escribirVenta } from './Ventas'
import { abrirFutbol, useFutbol } from '../data/futbol'
import { esFutbol } from '../domain/futbol'
import { FichaEnlazada } from './Futbol'
import { colorApp, ElegirApp, FiltroApps, LogoApp, NombreApp } from './marca'
import { Area, aviso, Boton, Campo, Elegir, ir, Modal, Municipio, Numero, Petalo, Texto } from './kit'

export const nuevoCliente = (e: Empresa, app?: AppPropia): ClienteApp => ({ id: crypto.randomUUID(), empresaId: e.id, creado: new Date().toISOString(), actualizado: '', appId: app?.id ?? '', planId: app?.planes[0]?.id, nombre: '', implementacion: 0, mensual: 0, estado: 'prospecto', etapa: 'nuevo', seguimiento: hoy(), captado: true, ...valorPlan(app, app?.planes[0]?.id) })

export function pago(c: ClienteApp, hoy: string): { t: string; k: string; dias?: number } {
  if (c.estado !== 'activo') return { perdido: { t: 'No se dio', k: 'gris' }, prospecto: { t: 'Interesado', k: 'gris' }, suspendido: { t: 'Suspendido', k: 'rojo' }, retirado: { t: 'Retirado', k: 'gris' } }[c.estado]
  if (!c.mensual && c.enlazado) return { t: 'Falta la mensualidad', k: 'ambar' }
  if (!c.mensual) return { t: 'Pago único', k: 'verde' }
  if (!c.corte) return { t: 'Sin fecha de pago', k: 'gris' }
  const d = diasPara(c.corte, hoy)
  return d < 0 ? { t: `Venció hace ${-d} ${d === -1 ? 'día' : 'días'}`, k: 'rojo', dias: d } : d === 0 ? { t: 'Paga hoy', k: 'ambar', dias: d } : d <= 5 ? { t: `Paga en ${d} ${d === 1 ? 'día' : 'días'}`, k: 'ambar', dias: d } : { t: `Al día, paga el ${fechaCorta(c.corte)}`, k: 'verde', dias: d }
}

export type DocApp = 'cotizacion' | 'app' | 'convenio_app' | 'recibo'
const lineasDe = (a: AppPropia, c: ClienteApp | undefined, e: Empresa): Linea[] => {
  const p = a.planes.find((x) => x.id === c?.planId) ?? a.planes[0], iva = e.responsableIva === 'si' ? 19 as const : 'EXC' as const
  const l = (nombre: string, detalle: string, unidad: string, cantidad: number, precio: number): Linea => ({ id: crypto.randomUUID(), nombre, detalle, unidad, cantidad, precio, descuento: 0, iva })
  const impl = c?.implementacion ?? p?.implementacion ?? 0, uni = p?.porUnidad ? c?.unidades || 1 : 1, mes = c ? c.mensual : p?.mensual ?? 0
  if (!mes && impl) return [l(p?.nombre ? `${a.nombre}: ${p.nombre}` : a.nombre, a.descripcion ? a.descripcion + '.' : '', 'Servicio', 1, impl)]
  return [...(impl ? [l(`Implementación de ${a.nombre}`, 'Pago único. Configuración inicial, carga de información y capacitación del equipo.', 'Servicio', 1, impl)] : []),
    l(`Suscripción mensual ${a.nombre}`, [p?.nombre && `Plan: ${p.nombre}${p.porUnidad && c?.unidades ? ` (${numero(c.unidades)} ${p.porUnidad})` : ''}.`, a.descripcion && a.descripcion + '.'].filter(Boolean).join('\n'), 'Mes', 1, c ? mes : mes * uni)]
}
/** Documento listo para la app elegida, con el cliente, el plan y los valores ya puestos. */
export function crearDocApp(tipo: DocApp, a: AppPropia, c: ClienteApp | undefined, e: Empresa) {
  const paso = { cotizacion: ['propuesta', 'Cotización'], app: ['cierre', 'Contrato'], convenio_app: ['cierre', 'Convenio'], recibo: undefined }[tipo] as [Etapa, string] | undefined
  if (c && paso) c = guardar('clientesApp', avanzarA(c, paso[0], hoy(), paso[1]))
  const marca = { ...marcaDe(a), publico: a.publico }
  const terceroId = c ? terceroDeCliente(c) : undefined, t = leer().terceros.find((x) => x.id === terceroId)
  if (tipo === 'recibo') return abrirNuevo({ ...nuevoDocumento(e, 'recibo'), marca, terceroId, valor: c?.mensual || c?.implementacion, asunto: c && !c.mensual ? `Pago de ${a.nombre}` : `Pago de suscripción de ${a.nombre}` })
  const elegido = a.planes.find((p) => p.id === c?.planId) ?? a.planes[0], unico = !(c ? c.mensual : elegido?.mensual)
  if (tipo === 'cotizacion') return abrirNuevo({ ...nuevoDocumento(e, 'cotizacion'), marca, entrega: undefined, terceroId, asunto: `${a.nombre} para ${c?.nombre ?? 'tu organización'}`, lineas: lineasDe(a, c, e), condiciones: unico ? 'El valor corresponde a un pago único.' : `${(c ?? elegido)?.implementacion ? 'La implementación se paga una sola vez y la suscripción, cada mes.' : 'La suscripción se paga cada mes.'}\nLa cotización incluye el primer mes de servicio.`, mostrarImagenes: false })
  const d = legalDesde(plantilla(tipo)!, nuevoDocumento(e, 'legal'), undefined, t)
  return abrirNuevo({ ...d, marca, campos: { ...d.campos, ...Object.fromEntries(Object.entries(camposApp(a, c)).filter(([k, v]) => k in d.campos! && v)) } } as Documento)
}
const DOCS: [DocApp, string, string, string][] = [['cotizacion', 'Cotización', 'Precio de implementación y mensualidad', META.cotizacion.color], ['app', 'Contrato', 'Uso de la app por suscripción', colorDoc('legal')], ['convenio_app', 'Convenio', 'Alianza o beneficio especial', colorDoc('legal')], ['recibo', 'Recibo de pago', 'Constancia del dinero recibido', META.recibo.color]]
/** Un paso a la vez: qué documento, de cuál app y, si esa app ya tiene clientes, para quién. */
export function CrearParaApp({ cerrar }: { cerrar: () => void }) {
  const { apps, clientesApp, empresa } = useDatos(), [tipo, setTipo] = useState<DocApp>(), [appId, setApp] = useState<string>()
  if (!apps.length) return <p>Todavía no hay apps registradas. El administrador las agrega en la sección Apps.</p>
  const a = apps.find((x) => x.id === appId), de = (id: string) => clientesApp.filter((c) => c.appId === id && !['retirado', 'perdido'].includes(c.estado))
  const listo = (t: DocApp, x: AppPropia, c?: ClienteApp) => { cerrar(); crearDocApp(t, x, c, empresa!) }
  const elegir = (t: DocApp, id: string) => { const x = apps.find((y) => y.id === id)!; if (de(id).length) setApp(id); else listo(t, x) }
  if (!tipo) return <div className="crear-lista">{DOCS.map(([k, t, s, color]) => <button key={k} onClick={() => { setTipo(k); if (apps.length === 1) elegir(k, apps[0].id) }}><Petalo color={color} alto={30} /><span><b>{t}</b><small>{s}</small></span></button>)}</div>
  const volver = () => { if (a && apps.length > 1) return setApp(undefined); setApp(undefined); setTipo(undefined) }
  return <div className="form"><div className="paso-crear"><button type="button" className="icono" aria-label="Volver" autoFocus onClick={volver}><ArrowLeft size={20} /></button>{a ? <LogoApp a={a} t={32} /> : null}<b>{DOCS.find(([k]) => k === tipo)![1]}{a ? ` de ${a.nombre}` : ''}</b></div>
    {a ? <section><h3 className="pregunta">¿Para quién?</h3><ul className="filas">{de(a.id).map((c) => <li key={c.id}><button onClick={() => listo(tipo, a, c)}><span className="inicial">{c.nombre[0]}</span><span className="f-prin libre"><b>{c.nombre}</b><small>{c.estado === 'prospecto' ? pasoDe(c).nombre : 'Cliente'}</small></span></button></li>)}<li><button onClick={() => listo(tipo, a)}><span className="inicial"><Plus size={18} /></span><span className="f-prin libre"><b>Otra persona</b><small>La escribes en el documento</small></span></button></li></ul></section>
      : <ElegirApp alCambiar={(id) => elegir(tipo, id)} />}</div>
}

function RegistrarPago({ c, cerrar }: { c: ClienteApp; cerrar: () => void }) {
  const { apps, pagos, yo, personas } = useDatos(), primero = !pagos.some((p) => p.clienteId === c.id), clase = primero && c.captado ? 'nuevo' as const : 'mensualidad' as const
  const [p, setP] = useState<PagoApp>(() => ({ id: crypto.randomUUID(), empresaId: c.empresaId, creado: new Date().toISOString(), actualizado: '', encargado: c.encargado, clienteId: c.id, cliente: c.nombre, app: apps.find((a) => a.id === c.appId)?.nombre ?? '', clase, valor: c.mensual + (primero ? c.implementacion : 0), fecha: hoy(), corte: c.corte ?? hoy(), confirmado: false }))
  const persona = yo ?? personas.find((x) => x.id === c.encargado), g = persona ? comision(p, persona) : undefined
  const ok = () => {
    if (!p.valor) return aviso('Escribe el valor recibido.', true)
    if (p.fecha > hoy()) return aviso('La fecha del pago no puede ser futura.', true)
    guardar('pagos', { ...p, confirmado: !yo }); guardar('clientesApp', { ...c, estado: 'activo', corte: c.mensual ? sumarMes(p.corte) : undefined, etapa: undefined, seguimiento: undefined, motivo: undefined })
    aviso(yo ? 'Pago reportado. La empresa lo confirma.' : 'Pago registrado'); cerrar()
  }
  return <Modal titulo={`Pago de ${c.nombre}`} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}>{yo ? 'Reportar pago' : 'Registrar pago'}</Boton></>}><div className="form">
    <div className="rejilla"><Campo label="Valor recibido"><Numero prefijo="$" valor={p.valor} alCambiar={(valor) => setP({ ...p, valor })} /></Campo><Campo label="Fecha en que pagó"><Texto type="date" valor={p.fecha} alCambiar={(fecha) => fecha && setP({ ...p, fecha })} /></Campo><Campo label={!c.mensual ? 'Fecha del servicio' : primero ? 'Desde cuándo corre el primer mes' : 'Fecha de corte que paga'}><Texto type="date" valor={p.corte} alCambiar={(corte) => corte && setP({ ...p, corte })} /></Campo></div>
    {g ? <p className={g.valor ? 'gana' : 'tenue'}>{g.valor ? <>Comisión: <b>{pesos(g.valor)}</b> ({numero(g.pct)} %, {g.motivo.toLowerCase()})</> : `Este pago no genera comisión. ${g.motivo}.`}</p> : null}
    {c.mensual ? <p className="tenue">La próxima fecha de pago queda para el {fechaLarga(sumarMes(p.corte))}.</p> : null}</div></Modal>
}

export function FichaCliente({ inicial, cerrar, pagarYa }: { inicial: ClienteApp; cerrar: () => void; pagarYa?: boolean }) {
  const { apps, clientesApp, pagos, empresa, yo, personas } = useDatos(), [c, setC] = useState(inicial), [pagar, setPagar] = useState(!!pagarYa), { abrir: ver, ficha } = useFicha()
  const existe = clientesApp.some((x) => x.id === c.id), app = apps.find((a) => a.id === c.appId), plan = app?.planes.find((p) => p.id === c.planId), suyos = pagos.filter((p) => p.clienteId === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const set = (p: Partial<ClienteApp>) => setC((x) => { const y = { ...x, ...p }; if ('planId' in p || 'unidades' in p || 'appId' in p) Object.assign(y, valorPlan(apps.find((a) => a.id === y.appId), y.planId, y.unidades)); return y })
  const guarda = () => { if (!c.nombre.trim()) { aviso('Escribe el nombre del cliente.', true); return undefined } if (!c.appId) { aviso('Elige la app.', true); return undefined } const vigente = clientesApp.find((x) => x.id === c.id); const g = guardar('clientesApp', { ...c, nombre: c.nombre.trim(), terceroId: vigente?.terceroId ?? c.terceroId }); setC(g); return g }
  const doc = (k: DocApp) => { const g = guarda(); if (g && app) crearDocApp(k, app, g, empresa!) }
  const mio = yo ?? personas.find((x) => x.id === c.encargado), nivel = nivelCobro(c, hoy(), mio?.gracia ?? 3)
  const escribir = () => { const g = guarda(); if (!g) return; if (g.estado === 'prospecto') escribirVenta(g); else if (nivel) escribirCobro(g, nivel); const v = leer().clientesApp.find((x) => x.id === g.id); if (v) setC(v) }
  const futbol = useFutbol()
  if (inicial.enlazado) return <FichaEnlazada c={clientesApp.find((x) => x.id === c.id) ?? c} cerrar={cerrar} estado={pago(clientesApp.find((x) => x.id === c.id) ?? c, hoy())} pagos={suyos.length ? <section><h2>Pagos</h2><ul className="filas">{suyos.map((p) => <FilaPago key={p.id} p={p} />)}</ul></section> : null} />
  if (pagar) return <RegistrarPago c={c} cerrar={cerrar} />
  if (ficha) return ficha
  if (!existe && esFutbol(app) && futbol.estado === 'conectado') return <Modal titulo="Nuevo cliente de BioFutbol" cerrar={cerrar} pie={<><Boton onClick={() => set({ appId: '' })}>Elegir otra app</Boton><Boton v="primario" onClick={() => { cerrar(); abrirFutbol('embudo.html') }}>Abrir el embudo</Boton></>}><p>Los interesados de BioFutbol se agregan en su embudo de ventas. Cuando el club pague, aparece aquí solo, con su comisión.</p></Modal>
  return <Modal grande titulo={existe ? c.nombre : 'Nuevo cliente'} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cerrar</Boton><Boton v="primario" onClick={() => { if (guarda()) { aviso('Cliente guardado'); cerrar() } }}>Guardar</Boton></>}><div className="form">
    {existe ? <section className="bloque de-app" style={colorApp(app)}><div className="saludo"><span className="titulo-app"><LogoApp a={app} t={44} /><NombreApp a={app} /></span><span className={'estado e-' + pago(c, hoy()).k}>{pago(c, hoy()).t}</span><b>{c.mensual ? `${pesos(c.mensual)} al mes` : pesos(c.implementacion)}</b></div>
      <div className="grupo-bot"><Boton v="primario" onClick={() => { if (guarda()) setPagar(true) }}><Check size={17} />Registrar pago</Boton>{c.estado === 'prospecto' || nivel ? <Boton onClick={escribir}><MessageCircle size={17} />{nivel ? 'Recordar pago' : 'Escribir por WhatsApp'}</Boton> : null}<Boton onClick={() => { const g = guarda(); if (g) setC(guardar('clientesApp', avanzarA(g, 'demo', hoy(), 'Reunión agendada'))); ver(actividadNueva(c.empresaId, 'reunion', { titulo: c.estado === 'prospecto' ? `Demostración de ${app?.nombre ?? 'la app'}` : 'Capacitación inicial', clienteId: c.id, appId: c.appId, encargado: c.encargado })) }}>Agendar reunión</Boton></div>
      <div className="grupo-bot">{DOCS.map(([k, t]) => <Boton key={k} onClick={() => doc(k)}>{t}</Boton>)}</div></section> : null}
    {existe ? null : <ElegirApp titulo="¿Qué app le interesa?" valor={c.appId} alCambiar={(appId) => set({ appId, planId: apps.find((a) => a.id === appId)?.planes[0]?.id })} />}{app?.nota ? <p className="tenue">{app.nota}</p> : null}
    <div className="rejilla">
      {existe ? <Campo label="App"><Elegir valor={c.appId} alCambiar={(appId) => set({ appId, planId: apps.find((a) => a.id === appId)?.planes[0]?.id })} opciones={[['', 'Elige'], ...apps.map((a) => [a.id, a.nombre] as [string, string])]} /></Campo> : null}
      <Campo label="Cliente, club o empresa"><Texto valor={c.nombre} alCambiar={(nombre) => set({ nombre })} autoFocus={!existe} /></Campo>
      <Campo label="Persona de contacto"><Texto valor={c.contacto} alCambiar={(contacto) => set({ contacto })} /></Campo><Campo label="WhatsApp"><Texto type="tel" valor={c.telefono} alCambiar={(telefono) => set({ telefono })} /></Campo>
      <Campo label="Correo"><Texto type="email" valor={c.correo} alCambiar={(correo) => set({ correo })} /></Campo><Campo label="NIT o cédula, sin dígito"><Texto inputMode="numeric" valor={c.numeroId} alCambiar={(v) => set({ numeroId: v.replace(/\D/g, '') })} /></Campo>
      <Campo label="Ciudad"><Municipio valor={c.municipio} alCambiar={(municipio) => set({ municipio })} /></Campo><Campo label="Estado"><Elegir valor={c.estado} alCambiar={(v) => set({ estado: v as ClienteApp['estado'] })} opciones={[['prospecto', 'Interesado'], ['activo', 'Activo'], ['suspendido', 'Suspendido'], ['retirado', 'Retirado'], ['perdido', 'No se dio']]} /></Campo>
      {c.estado === 'prospecto' ? <><Campo label="Paso de la venta"><Elegir valor={etapaDe(c)} alCambiar={(etapa) => set({ etapa: etapa as Etapa })} opciones={PASOS.map((p) => [p.id, p.nombre])} /></Campo><Campo label="Próximo contacto"><Texto type="date" valor={c.seguimiento} alCambiar={(seguimiento) => set({ seguimiento: seguimiento || undefined })} /></Campo></> : null}
      {c.estado === 'perdido' ? <Campo label="Por qué no se dio"><Elegir valor={c.motivo} alCambiar={(motivo) => set({ motivo })} opciones={[['', 'Elige'], ...MOTIVOS.map((m) => [m, m] as [string, string])]} /></Campo> : null}
      {app?.planes.length ? <Campo label="Plan" ancho={!plan?.porUnidad}><Elegir valor={c.planId} alCambiar={(planId) => set({ planId })} opciones={[['', 'Precio especial'], ...app.planes.map((p) => [p.id, p.nombre] as [string, string])]} /></Campo> : null}
      {plan?.porUnidad ? <Campo label={`Cantidad de ${plan.porUnidad}`}><Numero valor={c.unidades} alCambiar={(unidades) => set({ unidades })} /></Campo> : null}
      <Campo label="Implementación, pago único"><Numero prefijo="$" valor={c.implementacion} alCambiar={(implementacion) => setC({ ...c, implementacion })} /></Campo><Campo label="Valor mensual"><Numero prefijo="$" valor={c.mensual} alCambiar={(mensual) => setC({ ...c, mensual })} /></Campo>
      {c.estado === 'prospecto' ? null : <Campo label="Próxima fecha de pago"><Texto type="date" valor={c.corte} alCambiar={(corte) => set({ corte: corte || undefined })} /></Campo>}
      {!yo && personas.length ? <Campo label="A cargo de"><Elegir valor={c.encargado} alCambiar={(encargado) => set({ encargado })} opciones={[['', 'Nadie del equipo'], ...personas.map((p) => [p.id, p.nombre] as [string, string])]} /></Campo> : null}
      <Campo label="Notas" ancho><Area filas={2} valor={c.notas} alCambiar={(notas) => set({ notas })} /></Campo></div>
    <label className="check"><input type="checkbox" checked={!!c.captado} disabled={!!suyos.length} onChange={(e) => set({ captado: e.target.checked })} />{yo ? 'Es un cliente nuevo que conseguí yo' : 'Lo consiguió la persona a cargo'}</label>
    {c.historial?.length ? <details><summary>Historial de contactos</summary><div><ul className="historial">{[...c.historial].reverse().map((h, i) => <li key={i}><b>{fechaCorta(h.f)}</b> {h.t}</li>)}</ul></div></details> : null}
    {suyos.length ? <section><h2>Pagos</h2><ul className="filas">{suyos.map((p) => <FilaPago key={p.id} p={p} />)}</ul></section> : null}
  </div></Modal>
}
export const FilaPago = ({ p }: { p: PagoApp }) => {
  const { yo, personas } = useDatos(), persona = yo ?? personas.find((x) => x.id === p.encargado), g = persona ? comision(p, persona) : undefined
  const a = useDatos().apps.find((x) => x.nombre === p.app)
  return <li className="fila-pago"><LogoApp a={a} /><span className="f-prin"><b>{p.cliente}</b><small>{p.app}, {pesos(p.valor)} el {fechaCorta(p.fecha)}. {g?.motivo}{g?.pct ? ` (${numero(g.pct)} %)` : ''}</small></span><span className="f-val"><b>{g ? pesos(g.valor) : ''}</b><span className={'estado ' + (p.confirmado ? 'e-verde' : 'e-ambar')}>{p.confirmado ? 'Confirmado' : 'Por confirmar'}</span></span></li>
}
/** El dueño confirma que el dinero sí llegó; desde ahí cuenta para la comisión. */
export function PagosPorConfirmar({ de }: { de?: string }) {
  const [enPesos, setEnPesos] = useState<PagoApp>(), { pagos, clientesApp } = useDatos(), l = pagos.filter((p) => !p.confirmado && (!de || p.encargado === de))
  if (!l.length) return null
  const llego = (p: PagoApp) => { guardar('pagos', { ...p, confirmado: true }); aviso('Pago confirmado') }
  const rechazar = (p: PagoApp) => { if (p.enlazado) { if (confirm(`Se abre ${p.cliente} en BioFutbol. Borra allá el pago y desaparece de aquí solo.`)) abrirFutbol('cliente.html?id=' + p.enlazado); return } if (!confirm(`¿El pago de ${p.cliente} no llegó? Se borra el reporte y vuelve su fecha de pago anterior.`)) return; const c = clientesApp.find((x) => x.id === p.clienteId); if (c && c.corte === sumarMes(p.corte)) guardar('clientesApp', { ...c, corte: p.corte }); if (c && !pagos.some((x) => x.clienteId === c.id && x.id !== p.id)) guardar('clientesApp', { ...c, corte: undefined, estado: 'prospecto', etapa: 'cierre', seguimiento: hoy() }); borrar('pagos', p.id) }
  return <section><h2>Pagos por confirmar</h2><ul className="filas">{l.map((p) => <li key={p.id} className="con-botones"><FilaPagoCuerpo p={p} /><div className="grupo-bot"><Boton v="primario" onClick={() => (p.original ? setEnPesos(p) : llego(p))}><Check size={17} />Sí llegó</Boton><Boton onClick={() => rechazar(p)}>No llegó</Boton></div></li>)}</ul>{enPesos ? <Modal titulo={`Pago de ${enPesos.cliente}`} cerrar={() => setEnPesos(undefined)} pie={<><Boton onClick={() => setEnPesos(undefined)}>Cancelar</Boton><Boton v="primario" disabled={!enPesos.valor} onClick={() => { llego(enPesos); setEnPesos(undefined) }}>Confirmar pago</Boton></>}><div className="form"><p>El club pagó <b>{enPesos.original!.moneda} {numero(enPesos.original!.valor)}</b>. Escribe cuánto recibiste en pesos: sobre ese valor sale la comisión.</p><Campo label="Recibido en pesos" ayuda="Viene calculado con el dólar oficial del día en que se leyó."><Numero prefijo="$" valor={enPesos.valor} alCambiar={(valor) => setEnPesos({ ...enPesos, valor })} /></Campo></div></Modal> : null}</section>
}
const FilaPagoCuerpo = ({ p }: { p: PagoApp }) => {
  const { personas, pagos } = useDatos(), persona = personas.find((x) => x.id === p.encargado), g = persona ? comision(p, persona) : undefined, repetido = p.clase === 'nuevo' && pagos.some((x) => x.id !== p.id && x.clienteId === p.clienteId && x.clase === 'nuevo')
  return <span className="f-prin libre"><b>{p.cliente}: {pesos(p.valor)}</b><small>{p.app}, pagó el {fechaCorta(p.fecha)}, corte del {fechaCorta(p.corte)}. {g ? (g.valor ? `Comisión de ${pesos(g.valor)} (${numero(g.pct)} %, ${g.motivo.toLowerCase()})` : `Sin comisión: ${g.motivo.toLowerCase()}`) : ''}{repetido ? '. Atención: este cliente ya tiene un pago como cliente nuevo' : ''}</small></span>
}

const ORDEN = ['activo', 'prospecto', 'suspendido', 'perdido', 'retirado']
export function PaginaClientes() {
  const { clientesApp, apps, empresa, yo } = useDatos(), [f, setF] = useState<ClienteApp>(), [app, setApp] = useState(''), [q, setQ] = useState(''), dia = hoy(), plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const l = clientesApp.filter((c) => (!app || c.appId === app) && plano([c.nombre, c.contacto, c.telefono].join(' ')).includes(plano(q))).sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || (a.corte ?? '9').localeCompare(b.corte ?? '9')), activos = l.filter((c) => c.estado === 'activo')
  return <div className="pagina"><header className="saludo"><h1>Clientes de las apps</h1><Boton v="primario" disabled={!apps.length} onClick={() => setF(nuevoCliente(empresa!, apps.find((x) => x.id === app) ?? (apps.length === 1 ? apps[0] : undefined)))}><Plus size={18} />Crear cliente</Boton></header>
    {yo ? null : <PagosPorConfirmar />}
    {activos.length ? <dl className="cifras"><div><dt>Activos</dt><dd>{activos.length}</dd></div><div><dt>Recaudo mensual</dt><dd>{pesos(activos.reduce((s, c) => s + c.mensual, 0))}</dd></div><div><dt>Interesados</dt><dd>{l.filter((c) => c.estado === 'prospecto').length}</dd></div><div className={activos.some((c) => c.corte && c.corte < dia) ? 'mal' : ''}><dt>Con pago vencido</dt><dd>{activos.filter((c) => c.corte && c.corte < dia).length}</dd></div></dl> : null}
    <FiltroApps valor={app} alCambiar={setApp} />
    {clientesApp.length > 5 ? <input type="search" className="buscar" aria-label="Buscar clientes" placeholder="Buscar clientes" value={q} onChange={(e) => setQ(e.target.value)} /> : null}
    {l.length ? <ul className="filas">{l.map((c) => { const p = pago(c, dia), a = apps.find((x) => x.id === c.appId); return <li key={c.id}><button onClick={() => setF(c)}><LogoApp a={a} t={40} /><span className="f-prin"><b>{c.nombre}</b><small><NombreApp a={a} />{[c.contacto, c.telefono].filter(Boolean).map((x) => ' · ' + x)}</small></span><span className="f-val"><b>{pesos(c.mensual || c.implementacion)}</b><span className={'estado e-' + p.k}>{c.estado === 'prospecto' ? pasoDe(c).nombre : p.t}</span></span></button></li> })}</ul> : <p className="vacio">{q ? 'Ningún cliente coincide con la búsqueda.' : apps.length ? 'Registra el primer interesado. Desde su ficha salen la cotización, el contrato, el convenio, el recibo y los recordatorios de pago.' : <>Primero hay que registrar una app. {<button className="enlace" onClick={() => ir('apps')}>Ir a Apps</button>}</>}</p>}
    {f ? <FichaCliente key={f.id} inicial={f} cerrar={() => setF(undefined)} /> : null}</div>
}
