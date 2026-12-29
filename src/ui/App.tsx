import { useEffect, useState } from 'react'
import { Building2, FileText, Home, ImagePlus, Package, Plus, ScrollText, Settings, ShieldCheck, Users, Menu, Trash2, AppWindow, HandCoins, Handshake, Target, UsersRound } from 'lucide-react'
import type { Documento, Producto, Tercero, TipoComercial } from '../domain/types'
import { r2, saldo, usaValor, valorDoc } from '../domain/calculo'
import { colorDoc, META, nombreDoc, nuevoDocumento, TIPOS_COMERCIALES } from '../domain/documentos'
import { fechaCorta, hoy, idTexto, municipio, nombreVisible, pesos } from '../domain/formato'
import { legalDesde, PLANTILLAS } from '../domain/plantillas'
import { abrirDemo, borrar, cargar, cerrarError, elegirEmpresa, hayNube, mirarComo, useDatos } from '../data/store'
import emblema from '../assets/emblema.svg?raw'
import { Dian, FormEmpresa, Respaldo, Restaurar } from './Ajustes'
import { Cuenta, EnEquipo, EstadoNube, Ingreso, Salir, useRed } from './Cuenta'
import { abrirNuevo, Editor, Estado } from './Editor'
import { FichaProducto, FichaTercero, productoNuevo, terceroNuevo } from './fichas'
import { CrearParaApp, PaginaClientes } from './Clientes'
import { PaginaContenido, PaginaLista } from './Contenido'
import { useEnlaceFutbol } from '../data/futbol'
import { ConexionFutbol, MisApps } from './Futbol'
import { AppsDueno, PaginaEquipo, PaginaPersona, PendientesEquipo } from './Equipo'
import { PaginaCartera, PaginaVentas } from './Ventas'
import { LogoMarca } from './marca'
import { InicioEquipo, NAV_EQUIPO, type Nav, PaginaApps, PaginaCobro, PaginaComisiones, PaginaPerfil, Preparando } from './Modulo'
import { Avisos, Boton, ir, Modal, Petalo, useRuta } from './kit'

const Emblema = ({ t = 34 }: { t?: number }) => <span className="emblema" style={{ width: t, height: t }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblema }} />
const NAV: Nav = [['', 'Inicio', Home], ['documentos', 'Documentos', FileText], ['contratos', 'Contratos y actas', ScrollText], ['contactos', 'Contactos', Users], ['productos', 'Productos', Package], ['ventas', 'Ventas', Target, 'Apps por suscripción'], ['cartera', 'Cobros a clientes', HandCoins], ['clientes', 'Clientes de apps', Handshake], ['apps', 'Mis apps', AppWindow], ['equipo', 'Mi equipo', UsersRound], ['dian', 'DIAN', ShieldCheck, 'Empresa'], ['ajustes', 'Mi empresa', Settings]]

export function App() {
  const m = useDatos(), ruta = useRuta(), [crear, setCrear] = useState(false), [menu, setMenu] = useState(false)
  useEffect(() => { void cargar() }, [])
  useEffect(() => { setCrear(false); setMenu(false) }, [ruta.join('/')])
  const red = useRed()
  useEnlaceFutbol()
  const error = m.error ? <div className="alerta" role="alert">{m.error} <button className="enlace" onClick={cerrarError}>Cerrar</button></div> : null
  if (hayNube && m.usuario === null) return <Ingreso error={error} />
  if (m.sinAcceso) return <Preparando texto="Tu acceso está desactivado"><p>Habla con el administrador de la empresa para activarlo de nuevo.</p></Preparando>
  if (!m.listo) return <div className="centro tenue">{error ?? (red ? 'Abriendo…' : 'Conéctate a internet para abrir tus datos por primera vez en este equipo.')}{m.usuario ? <p><Salir /></p> : null}</div>
  if (m.miembro && (!m.yo || !m.empresa)) return <Preparando texto="Estamos preparando tu módulo"><p>Aparece en cuanto el administrador abra BIOfactura con internet. Vuelve a entrar en unos minutos.</p></Preparando>
  if (!m.empresa) return <main className="bienvenida"><Emblema t={64} /><h1>Bienvenido a BIOfactura</h1><p>Registra tu empresa con los datos del RUT y empieza a cotizar. Si ya usabas BIOfactura, carga tu respaldo y aparece todo.</p><EnEquipo /><div className="grupo-bot"><Restaurar />{hayNube ? <Salir /> : <Boton onClick={() => void abrirDemo()}>Prefiero ver un ejemplo primero</Boton>}</div>{error}<FormEmpresa nueva /><Avisos /></main>
  const [a, b] = ruta, eq = !!m.yo
  return <div className="app">
    <nav className={'lateral' + (menu ? ' abierto' : '')} aria-label="Principal">
      <button className="marca" onClick={() => ir('')}><Emblema /><span>BIOfactura</span></button>
      <Boton v="primario" onClick={() => setCrear(true)}><Plus size={18} />Crear</Boton>
      <ul>{(eq ? NAV_EQUIPO : NAV).map(([r, t, I, g]) => <li key={r}>{g ? <span className="nav-grupo">{g}</span> : null}<a href={'#/' + r} aria-current={(a ?? '') === r ? 'page' : undefined}><I size={18} />{t}</a></li>)}</ul>
      {eq ? <p className="empresa-sel"><Building2 size={16} />{nombreVisible(m.empresa)}</p> : <label className="empresa-sel"><Building2 size={16} /><span className="oculto-visual">Empresa</span><select value={m.empresaId} onChange={(e) => { if (e.target.value === '+') ir('empresa-nueva'); else if (e.target.value === 'demo') void abrirDemo().then(() => ir('')); else { elegirEmpresa(e.target.value); ir('') } }}>
        {m.empresas.map((e) => <option key={e.id} value={e.id}>{nombreVisible(e)}{e.demo ? ' (ejemplo)' : ''}</option>)}
        {!hayNube && !m.empresas.some((e) => e.id === 'demo') ? <option value="demo">Ver empresa de ejemplo</option> : null}<option value="+">Agregar otra empresa…</option></select></label>}
      <EstadoNube />
    </nav>
    {menu ? <div className="telon" onClick={() => setMenu(false)} /> : null}
    <main key={m.empresaId + (m.yo?.id ?? '')}>{eq && !m.miembro ? <p className="viendo">Estás viendo el módulo de {m.yo!.nombre.split(' ')[0]}. <Boton onClick={() => { const id = m.yo!.id; mirarComo(); ir('equipo/' + id) }}>Volver a mi administración</Boton></p> : null}{error}{hayNube && !red ? <p className="alerta">Sin internet. Puedes seguir trabajando y se subirá al volver la conexión. Para numerar documentos necesitas estar conectado.</p> : null}
      {a === 'documento' ? <Editor id={b} /> : a === 'documentos' ? <Documentos tipo={b as TipoComercial} crear={() => setCrear(true)} /> : a === 'clientes' ? <PaginaClientes /> : a === 'ventas' ? <PaginaVentas /> : a === 'cartera' ? <PaginaCartera />
        : eq ? a === 'contenido' ? <PaginaContenido /> : a === 'guiones' ? <PaginaLista clase="guion" /> : a === 'reuniones' ? <PaginaLista clase="reunion" /> : a === 'comisiones' ? <PaginaComisiones /> : a === 'cobro' ? <PaginaCobro /> : a === 'perfil' ? <PaginaPerfil key={m.yo!.actualizado} /> : a === 'apps' ? <div className="pagina"><h1>Apps</h1><PaginaApps /></div> : a === 'contratos' ? <Contratos /> : <InicioEquipo crear={() => setCrear(true)} />
        : a === 'equipo' ? b ? <PaginaPersona key={b} id={b} /> : <PaginaEquipo /> : a === 'apps' ? <AppsDueno /> : a === 'contratos' ? <Contratos /> : a === 'contactos' ? <Contactos /> : a === 'productos' ? <Productos /> : a === 'dian' ? <Dian />
        : a === 'ajustes' ? <div className="pagina"><h1>Mi empresa</h1><FormEmpresa /><Cuenta /><ConexionFutbol /><Respaldo /></div> : a === 'empresa-nueva' ? <div className="pagina"><h1>Agregar empresa</h1><p className="tenue">Cada empresa tiene su logo, colores, contactos, productos y numeración.</p><FormEmpresa nueva /></div> : <Inicio crear={() => setCrear(true)} />}
    </main>
    <nav className="inferior" aria-label="Accesos rápidos"><a href="#/" aria-current={!a ? 'page' : undefined}><Home size={21} />Inicio</a>{eq ? <a href="#/ventas" aria-current={a === 'ventas' ? 'page' : undefined}><Target size={21} />Ventas</a> : <a href="#/documentos" aria-current={a === 'documentos' ? 'page' : undefined}><FileText size={21} />Documentos</a>}
      <button className="mas" aria-label="Crear documento" onClick={() => setCrear(true)}><Plus size={26} /></button>
      {eq ? <a href="#/cartera" aria-current={a === 'cartera' ? 'page' : undefined}><HandCoins size={21} />Cobros</a> : <a href="#/contactos" aria-current={a === 'contactos' ? 'page' : undefined}><Users size={21} />Contactos</a>}<button onClick={() => setMenu(true)}><Menu size={21} />Más</button></nav>
    {crear ? <Modal titulo="¿Qué quieres crear?" cerrar={() => setCrear(false)}>{eq ? <CrearParaApp cerrar={() => setCrear(false)} /> : null}<Crear cerrar={() => setCrear(false)} /></Modal> : null}
    <Avisos />
  </div>
}

/** Lo que puede crear una persona del equipo. */
const PARA_EQUIPO = ['app', 'convenio_app', 'convenio', 'nda', 'datos', 'acta_inicio', 'presentacion']
const tiposDe = (equipo: boolean) => TIPOS_COMERCIALES.filter((t) => !equipo || t === 'cotizacion' || t === 'recibo')
const nuevoDe = (e: Parameters<typeof nuevoDocumento>[0], t: TipoComercial) => abrirNuevo(nuevoDocumento(e, t))
function Crear({ cerrar }: { cerrar: () => void }) {
  const { empresa, yo } = useDatos()
  return <>{yo ? <h2 className="sep">Para otros productos o servicios</h2> : null}<div className="crear-lista">{tiposDe(!!yo).map((t) => <button key={t} onClick={() => { cerrar(); nuevoDe(empresa!, t) }}><Petalo color={META[t].color} alto={30} /><span><b>{META[t].nombre}</b><small>{META[t].ayuda}</small></span></button>)}
    <button onClick={() => { cerrar(); ir('contratos') }}><Petalo color={colorDoc('legal')} alto={30} /><span><b>Contrato, convenio o acta</b><small>{PLANTILLAS.filter((p) => !yo || PARA_EQUIPO.includes(p.id)).length} plantillas listas para completar</small></span></button></div></>
}

function Filas({ docs, porSaldo }: { docs: Documento[]; porSaldo?: boolean }) {
  const { documentos, terceros } = useDatos()
  return <ul className="filas">{docs.map((d) => <li key={d.id}><a href={'#/documento/' + d.id}>{d.marca ? <LogoMarca m={d.marca} t={30} /> : <Petalo color={colorDoc(d.tipo)} />}
    <span className="f-prin"><b>{(d.terceroSnap ?? terceros.find((t) => t.id === d.terceroId))?.nombre ?? (d.tipo === 'orden_compra' ? 'Sin proveedor' : 'Sin contacto')}</b><small>{d.marca ? d.marca.nombre + ' · ' : ''}{nombreDoc(d)} {d.numero ?? ''} · {fechaCorta(d.fecha)}</small></span>
    <span className="f-val">{d.tipo !== 'legal' && d.tipo !== 'remision' ? <b>{pesos(porSaldo ? saldo(d, documentos) : valorDoc(d))}</b> : null}<Estado d={d} documentos={documentos} /></span></a></li>)}</ul>
}
const recientes = (l: Documento[]) => [...l].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))

function Inicio({ crear }: { crear: () => void }) {
  const { empresa: e, documentos, productos, terceros } = useDatos(), f = hoy(), mes = f.slice(0, 7)
  const fact = documentos.filter((d) => d.tipo === 'factura' && d.estado === 'emitido')
  const suma = (l: number[]) => r2(l.reduce((s, x) => s + x, 0))
  const nc = documentos.filter((d) => d.tipo === 'nota_credito' && d.estado === 'emitido' && d.fecha.startsWith(mes))
  const porCobrar = fact.map((d) => ({ d, s: saldo(d, documentos) })).filter((x) => x.s > 0).sort((a, b) => (a.d.vence ?? '').localeCompare(b.d.vence ?? ''))
  const vencido = porCobrar.filter((x) => x.d.vence && x.d.vence < f), abiertas = documentos.filter((d) => d.tipo === 'cotizacion' && d.estado === 'emitido')
  const pasos: [boolean, string, string][] = [[!!e!.logo, 'Sube tu logo', 'ajustes'], [!!e!.banco || !!e!.cuentas?.length, 'Agrega tus datos bancarios', 'ajustes'], [productos.length > 0, 'Registra tu primer producto o servicio', 'productos'], [terceros.length > 0, 'Registra tu primer cliente', 'contactos']]
  const faltan = pasos.filter((p) => !p[0]), resp = localStorage.getItem('respaldo'), sinResp = documentos.length > 4 && (!resp || Date.now() - Date.parse(resp) > 7 * 864e5)
  return <div className="pagina inicio">
    <header className="saludo"><h1>{nombreVisible(e!)}</h1><Boton v="primario" onClick={crear}><Plus size={18} />Crear documento</Boton></header>
    <div className="rapidos">{(['cotizacion', 'factura', 'orden_compra', 'recibo'] as TipoComercial[]).map((t) => <button key={t} onClick={() => nuevoDe(e!, t)}><Petalo color={META[t].color} alto={34} /><span>{META[t].nombre}</span></button>)}<button onClick={() => ir('contratos')}><Petalo color={colorDoc('legal')} alto={34} /><span>Contrato</span></button></div>
    <dl className="cifras"><div><dt>Facturado este mes</dt><dd>{pesos(suma([...fact.filter((d) => d.fecha.startsWith(mes)).map(valorDoc), ...nc.map((d) => -valorDoc(d))]))}</dd></div><div><dt>Por cobrar</dt><dd>{pesos(suma(porCobrar.map((x) => x.s)))}</dd></div><div className={vencido.length ? 'mal' : ''}><dt>Vencido</dt><dd>{pesos(suma(vencido.map((x) => x.s)))}</dd></div><div><dt>Cotizaciones por responder</dt><dd>{pesos(suma(abiertas.map(valorDoc)))}</dd></div></dl>
    {faltan.length ? <section className="bloque"><h2>Para que tus documentos salgan completos</h2><ul className="pasos">{faltan.map(([, t, r]) => <li key={t}><a href={'#/' + r}>{t}</a></li>)}</ul></section> : null}
    <PendientesEquipo /><EnEquipo /><MisApps />
    {sinResp && !hayNube ? <p className="alerta">{resp ? 'Llevas más de una semana sin respaldo.' : 'Aún no has descargado un respaldo.'} <a href="#/ajustes">Descargar respaldo</a></p> : null}
    {porCobrar.length ? <section><h2>Por cobrar</h2><Filas porSaldo docs={porCobrar.slice(0, 5).map((x) => x.d)} /></section> : null}
    <section><h2>Últimos documentos</h2>{documentos.length ? <Filas docs={recientes(documentos).slice(0, 8)} /> : <p className="vacio">Aquí verás lo que vayas creando. Empieza con una cotización.</p>}</section>
  </div>
}

const contiene = (q: string, ...s: (string | undefined)[]) => { const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return n(s.join(' ')).includes(n(q)) }
const Buscar = ({ q, set, que }: { q: string; set: (s: string) => void; que: string }) => <input type="search" className="buscar" aria-label={`Buscar ${que}`} placeholder={`Buscar ${que}`} value={q} onChange={(e) => set(e.target.value)} />

function Documentos({ tipo, crear }: { tipo?: TipoComercial; crear: () => void }) {
  const { documentos, empresa, yo } = useDatos(), [q, setQ] = useState('')
  const l = recientes(documentos.filter((d) => (yo || !d.emisor) && (tipo ? d.tipo === tipo : true) && contiene(q, d.numero, d.terceroSnap?.nombre, d.asunto, nombreDoc(d))))
  const vigentes = l.filter((d) => d.estado !== 'borrador' && d.estado !== 'anulado')
  return <div className="pagina"><header className="saludo"><h1>{tipo ? META[tipo].plural : 'Documentos'}</h1><Boton v="primario" onClick={() => (yo && tipo === 'cuenta_cobro' ? ir('cobro') : tipo ? nuevoDe(empresa!, tipo) : crear())}><Plus size={18} />{tipo ? `Crear ${META[tipo].nombre.toLowerCase()}` : 'Crear documento'}</Boton></header>
    <div className="filtros"><a href="#/documentos" aria-current={!tipo ? 'true' : undefined}>Todos</a>{(yo ? [...tiposDe(true), 'cuenta_cobro' as const] : TIPOS_COMERCIALES).map((t) => <a key={t} href={'#/documentos/' + t} aria-current={tipo === t ? 'true' : undefined}>{META[t].plural}</a>)}</div>
    <Buscar q={q} set={setQ} que="por cliente, número o asunto" />
    {l.length ? <Filas docs={l} /> : <p className="vacio">{q ? 'Ningún documento coincide con la búsqueda.' : 'Todavía no hay documentos aquí.'}</p>}
    {tipo && vigentes.length && tipo !== 'remision' ? <p className="tenue">{vigentes.length} vigentes por {pesos(r2(vigentes.reduce((s, d) => s + (usaValor(d) ? d.valor ?? 0 : valorDoc(d)), 0)))}</p> : null}</div>
}

function Contratos() {
  const { empresa, documentos, yo } = useDatos(), lista = PLANTILLAS.filter((p) => !yo || PARA_EQUIPO.includes(p.id)), hechos = recientes(documentos.filter((d) => d.tipo === 'legal'))
  return <div className="pagina"><h1>Contratos, convenios y actas</h1><p className="tenue">Elige una plantilla, completa los datos y descarga. Si partes de una cotización, el cliente, los ítems y el valor se llenan solos. Son modelos generales: pide a tu abogado que los revise antes de usarlos en negocios importantes.</p>
    {[...new Set(lista.map((p) => p.grupo))].map((g) => <section key={g}><h2>{g}</h2><div className="crear-lista">{lista.filter((p) => p.grupo === g).map((p) => <button key={p.id} onClick={() => abrirNuevo(legalDesde(p, nuevoDocumento(empresa!, 'legal')))}><Petalo color={colorDoc('legal')} alto={28} /><span><b>{p.nombre}</b><small>{p.ayuda}</small></span></button>)}</div></section>)}
    {hechos.length ? <section><h2>Creados</h2><Filas docs={hechos} /></section> : null}</div>
}

function Contactos() {
  const { terceros, empresa, documentos } = useDatos(), [q, setQ] = useState(''), [f, setF] = useState<Tercero>()
  const l = terceros.filter((t) => contiene(q, t.nombre, t.numeroId, t.correo)).sort((a, b) => a.nombre.localeCompare(b.nombre))
  const deuda = (t: Tercero) => r2(documentos.filter((d) => d.tipo === 'factura' && d.terceroId === t.id).reduce((s, d) => s + saldo(d, documentos), 0))
  return <div className="pagina"><header className="saludo"><h1>Clientes y proveedores</h1><Boton v="primario" onClick={() => setF(terceroNuevo(empresa!.id, 'cliente'))}><Plus size={18} />Crear contacto</Boton></header>
    {terceros.length ? <Buscar q={q} set={setQ} que="contactos" /> : null}
    {l.length ? <ul className="filas">{l.map((t) => { const s = deuda(t); return <li key={t.id}><button onClick={() => setF(t)}><span className="inicial">{t.nombre[0]}</span><span className="f-prin"><b>{t.nombre}</b><small>{[idTexto(t), municipio(t.municipio)?.nombre, t.telefono].filter(Boolean).join(' · ')}</small></span><span className="f-val">{s > 0 ? <b>{pesos(s)}</b> : null}<small>{s > 0 ? 'por cobrar' : { cliente: 'Cliente', proveedor: 'Proveedor', ambos: 'Cliente y proveedor' }[t.rol]}</small></span></button></li> })}</ul> : <p className="vacio">{q ? 'Ningún contacto coincide.' : 'Crea tu primer cliente. También puedes hacerlo mientras armas una cotización.'}</p>}
    {f ? <FichaTercero key={f.id} inicial={f} cerrar={() => setF(undefined)} /> : null}</div>
}

function Productos() {
  const { productos, empresa } = useDatos(), [q, setQ] = useState(''), [f, setF] = useState<Producto>(), [quitar, setQuitar] = useState<Producto>()
  const l = productos.filter((p) => contiene(q, p.nombre, p.codigo, p.categoria, p.marca)).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nombre.localeCompare(b.nombre))
  return <div className="pagina"><header className="saludo"><h1>Productos y servicios</h1><Boton v="primario" onClick={() => setF(productoNuevo(empresa!.id))}><Plus size={18} />Crear producto</Boton></header>
    {productos.length ? <Buscar q={q} set={setQ} que="productos" /> : <p className="vacio">Registra tus equipos, software y servicios de marketing. Quedan listos para agregarlos a cualquier documento con un clic.</p>}
    {[...new Set(l.map((p) => p.categoria))].map((c) => <section key={c}><h2>{c}</h2><ul className="catalogo">{l.filter((p) => p.categoria === c).map((p) => <li key={p.id}><button onClick={() => setF(p)}><span className="cat-foto">{p.imagen ? <img src={p.imagen} alt="" /> : <ImagePlus size={26} aria-label="Sin foto" />}</span><b>{p.nombre}</b><small>{[p.marca, p.modelo].filter(Boolean).join(' · ') || p.codigo || p.unidad}</small><span className="cat-precio">{pesos(p.precio)}<small>{empresa!.responsableIva === 'no' ? '' : p.iva === 'EXC' ? ' excluido de IVA' : ` + IVA ${p.iva}%`}</small></span></button><button className="icono" aria-label={`Eliminar ${p.nombre}`} onClick={() => setQuitar(p)}><Trash2 size={16} /></button></li>)}</ul></section>)}
    {f ? <FichaProducto key={f.id} inicial={f} cerrar={() => setF(undefined)} /> : null}
    {quitar ? <Modal titulo="Eliminar producto" cerrar={() => setQuitar(undefined)} pie={<><Boton onClick={() => setQuitar(undefined)}>Cancelar</Boton><Boton v="primario" onClick={() => { borrar('productos', quitar.id); setQuitar(undefined) }}>Eliminar</Boton></>}><p>Se eliminará “{quitar.nombre}” del catálogo. Los documentos que ya lo incluyen no cambian.</p></Modal> : null}</div>
}
