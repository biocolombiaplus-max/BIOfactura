import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, Building2, HandCoins, Home, ImagePlus, Menu, Plus, Target, Trash2, UsersRound } from 'lucide-react'
import type { Producto, Tercero, TipoComercial } from '../domain/types'
import { r2, saldo, usaValor, valorDoc } from '../domain/calculo'
import { colorDoc, META, nombreDoc, nuevoDocumento, TIPOS_COMERCIALES } from '../domain/documentos'
import { idTexto, municipio, nombreVisible, pesos } from '../domain/formato'
import { APP, contactosBio, espacioDe, espacioDoc, type Espacio } from '../domain/espacios'
import { legalDesde, PLANTILLAS } from '../domain/plantillas'
import { abrirDemo, borrar, cargar, cerrarError, elegirEmpresa, hayNube, mirarComo, useDatos } from '../data/store'
import emblema from '../assets/emblema.svg?raw'
import { Dian, FormEmpresa, Respaldo, Restaurar } from './Ajustes'
import { Cuenta, EnEquipo, EstadoNube, Ingreso, Salir, useRed } from './Cuenta'
import { abrirNuevo, Editor } from './Editor'
import { FichaProducto, FichaTercero, productoNuevo, terceroNuevo } from './fichas'
import { CrearParaApp, PaginaClientes } from './Clientes'
import { PaginaContenido, PaginaGuiones, PaginaMarcas, PaginaReuniones } from './Contenido'
import { useEnlaceFutbol } from '../data/futbol'
import { ConexionFutbol } from './Futbol'
import { AppsDueno, PaginaEquipo, PaginaPersona } from './Equipo'
import { PaginaCartera, PaginaVentas } from './Ventas'
import { Cabecera, ESPACIOS, Filas, InicioApps, InicioBio, InicioCentral, nuevoDe, recientes } from './Inicio'
import { InicioEquipo, NAV_EQUIPO, type Nav, PaginaApps, PaginaCobro, PaginaComisiones, PaginaPerfil, Preparando } from './Modulo'
import { Avisos, Boton, ir, Modal, Petalo, useRuta, volver } from './kit'

const Emblema = ({ t = 34 }: { t?: number }) => <span className="emblema" style={{ width: t, height: t }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblema }} />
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
  if (m.miembro && (!m.yo || !m.empresa)) return <Preparando texto="Estamos preparando tu módulo"><p>Aparece en cuanto el administrador abra la app con internet. Vuelve a entrar en unos minutos.</p></Preparando>
  if (!m.empresa) return <main className="bienvenida"><Emblema t={64} /><h1>Bienvenido a {APP}</h1><p>Registra tu empresa con los datos del RUT y empieza a cotizar. Si ya usabas la app, carga tu respaldo y aparece todo.</p><EnEquipo /><div className="grupo-bot"><Restaurar />{hayNube ? <Salir /> : <Boton onClick={() => void abrirDemo()}>Prefiero ver un ejemplo primero</Boton>}</div>{error}<FormEmpresa nueva /><Avisos /></main>
  const [a, b] = ruta, eq = !!m.yo, esp: Espacio = eq ? 'inicio' : espacioDe(a, a === 'documento' ? m.documentos.find((d) => d.id === b) : undefined)
  // A dónde se vuelve si se entró directo a esta página. En el inicio no hay a dónde volver.
  const interna = a === 'guiones' || a === 'marcas' ? 'contenido' : a === 'equipo' && b ? 'equipo' : a === 'empresa-nueva' ? 'ajustes' : undefined, madre = a ? interna ?? '' : undefined
  const item = ([r, t, I]: Nav[number]) => <li key={r}><a href={'#/' + r} aria-current={((!eq && (a === 'guiones' || a === 'marcas') ? 'contenido' : a) ?? '') === r ? 'page' : undefined}><I size={18} />{t}</a></li>
  return <div className="app">
    <nav className={'lateral' + (menu ? ' abierto' : '')} aria-label="Principal">
      <button className="marca" onClick={() => ir('')}><Emblema /><span>{APP}</span></button>
      <Boton v="primario" onClick={() => setCrear(true)}><Plus size={18} />Crear</Boton>
      {eq ? <ul>{NAV_EQUIPO.map((x) => <Fragment key={x[0]}>{x[3] ? <li className="nav-grupo">{x[3]}</li> : null}{item(x)}</Fragment>)}</ul>
        : <div className="nav-espacios"><ul>{item(['', 'Inicio', Home])}</ul>{(['bio', 'apps', 'empresa'] as const).map((k) => { const { nombre, lema, icono: I, nav } = ESPACIOS[k]; return <section key={k} data-espacio={k} className={esp === k ? 'aqui' : ''}><a className="nav-espacio" href={'#/' + nav[0][0]}><span className="ico"><I size={18} /></span><span><b>{nombre}</b>{k === 'empresa' ? null : <small>{lema}</small>}</span></a><ul>{nav.map(item)}</ul></section> })}</div>}
      {eq ? <p className="empresa-sel"><Building2 size={16} />{nombreVisible(m.empresa)}</p> : <label className="empresa-sel"><Building2 size={16} /><span className="oculto-visual">Empresa</span><select value={m.empresaId} onChange={(e) => { if (e.target.value === '+') ir('empresa-nueva'); else if (e.target.value === 'demo') void abrirDemo().then(() => ir('')); else { elegirEmpresa(e.target.value); ir('') } }}>
        {m.empresas.map((e) => <option key={e.id} value={e.id}>{nombreVisible(e)}{e.demo ? ' (ejemplo)' : ''}</option>)}
        {!hayNube && !m.empresas.some((e) => e.id === 'demo') ? <option value="demo">Ver empresa de ejemplo</option> : null}<option value="+">Agregar otra empresa…</option></select></label>}
      <EstadoNube />
    </nav>
    {menu ? <div className="telon" onClick={() => setMenu(false)} /> : null}
    {a === 'documento' ? null : <Cabecera espacio={esp} madre={madre} ruta={a === 'guiones' || a === 'marcas' ? 'contenido' : a ?? ''} abrirMenu={() => setMenu(true)} menu={<Emblema t={32} />} />}
    <main key={m.empresaId + (m.yo?.id ?? '')} data-espacio={esp}>{eq && !m.miembro ? <p className="viendo">Estás viendo el módulo de {m.yo!.nombre.split(' ')[0]}. <Boton onClick={() => { const id = m.yo!.id; mirarComo(); ir('equipo/' + id) }}>Volver a mi administración</Boton></p> : null}{error}{hayNube && !red ? <p className="alerta">Sin internet. Puedes seguir trabajando y se subirá al volver la conexión. Para numerar documentos necesitas estar conectado.</p> : null}
      {interna ? <button type="button" className="enlace volver-pc" onClick={() => volver(interna)}><ArrowLeft size={17} />Volver</button> : null}
      {a === 'documento' ? <Editor id={b} /> : a === 'documentos' || (!eq && a === 'documentos-apps') ? <Documentos key={a} de={eq ? undefined : a === 'documentos' ? 'bio' : 'apps'} tipo={b as TipoComercial} crear={() => setCrear(true)} /> : a === 'clientes' ? <PaginaClientes /> : a === 'ventas' ? <PaginaVentas /> : a === 'cartera' ? <PaginaCartera />
        : eq ? a === 'contenido' ? <PaginaContenido /> : a === 'guiones' ? <PaginaGuiones /> : a === 'marcas' ? <PaginaMarcas /> : a === 'reuniones' ? <PaginaReuniones /> : a === 'comisiones' ? <PaginaComisiones /> : a === 'cobro' ? <PaginaCobro /> : a === 'perfil' ? <PaginaPerfil key={m.yo!.actualizado} /> : a === 'apps' ? <div className="pagina"><h1>Apps</h1><PaginaApps /></div> : <InicioEquipo crear={() => setCrear(true)} />
        : a === 'equipo' ? b ? <PaginaPersona key={b} id={b} /> : <PaginaEquipo /> : a === 'apps' ? <AppsDueno /> : a === 'contratos' ? <Contratos /> : a === 'contactos' ? <Contactos /> : a === 'productos' ? <Productos /> : a === 'dian' ? <Dian />
        : a === 'ajustes' ? <div className="pagina"><h1>Mi empresa</h1><FormEmpresa /><Cuenta /><ConexionFutbol /><Respaldo /></div> : a === 'empresa-nueva' ? <div className="pagina"><h1>Agregar empresa</h1><p className="tenue">Cada empresa tiene su logo, colores, contactos, productos y numeración.</p><FormEmpresa nueva /></div> : a === 'contenido' ? <PaginaContenido /> : a === 'guiones' ? <PaginaGuiones /> : a === 'marcas' ? <PaginaMarcas /> : a === 'bio' ? <InicioBio /> : a === 'suscripciones' ? <InicioApps /> : <InicioCentral />}
    </main>
    <nav className="inferior" aria-label="Accesos rápidos"><Abajo a="" I={Home} t={eq ? 'Mi día' : 'Inicio'} si={eq ? !a : esp === 'inicio'} />{eq ? <Abajo a="ventas" I={Target} t="Ventas" si={a === 'ventas'} /> : <Abajo a="bio" I={ESPACIOS.bio.icono} t="BIO Colombia" si={esp === 'bio'} />}
      <button className="mas" aria-label="Crear" onClick={() => setCrear(true)}><Plus size={26} /></button>
      {eq ? <><Abajo a="cartera" I={HandCoins} t="Cobros" si={a === 'cartera'} /><button onClick={() => setMenu(true)}><Menu size={22} />Más</button></> : <><Abajo a="suscripciones" I={ESPACIOS.apps.icono} t="Apps" si={esp === 'apps'} /><Abajo a="equipo" I={UsersRound} t="Equipo" si={esp === 'empresa'} /></>}</nav>
    {crear ? <Modal titulo="¿Qué quieres crear?" cerrar={() => setCrear(false)}>{eq ? null : <>{esp === 'apps' ? null : <section data-espacio="bio"><TituloEspacio de="bio" /><Crear cerrar={() => setCrear(false)} /></section>}</>}{!eq && (esp === 'bio' || !m.apps.length) ? null : <section data-espacio="apps">{eq ? null : <TituloEspacio de="apps" />}<CrearParaApp cerrar={() => setCrear(false)} /></section>}</Modal> : null}
    <Avisos />
  </div>
}

const Abajo = ({ a, I, t, si }: { a: string; I: typeof Home; t: string; si: boolean }) => <a href={'#/' + a} aria-current={si ? 'page' : undefined}><I size={22} />{t}</a>
function TituloEspacio({ de }: { de: 'bio' | 'apps' }) { const { nombre, lema, icono: I } = ESPACIOS[de]; return <h3 className="titulo-espacio"><span className="ico"><I size={18} /></span><span>{nombre}<small>{lema}</small></span></h3> }

/** En las apps, y para una persona del equipo, solo hay cotizaciones, recibos y contratos. */
const DE_APPS: TipoComercial[] = ['cotizacion', 'recibo']
function Crear({ cerrar }: { cerrar: () => void }) {
  const { empresa } = useDatos()
  return <div className="crear-lista">{TIPOS_COMERCIALES.map((t) => <button key={t} onClick={() => { cerrar(); nuevoDe(empresa!, t) }}><Petalo color={META[t].color} alto={30} /><span><b>{META[t].nombre}</b><small>{META[t].ayuda}</small></span></button>)}
    <button onClick={() => { cerrar(); ir('contratos') }}><Petalo color={colorDoc('legal')} alto={30} /><span><b>Contrato, convenio o acta</b><small>{PLANTILLAS.length} plantillas listas para completar</small></span></button></div>
}

const contiene = (q: string, ...s: (string | undefined)[]) => { const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return n(s.join(' ')).includes(n(q)) }
const Buscar = ({ q, set, que }: { q: string; set: (s: string) => void; que: string }) => <input type="search" className="buscar" aria-label={`Buscar ${que}`} placeholder={`Buscar ${que}`} value={q} onChange={(e) => set(e.target.value)} />

function Documentos({ de, tipo, crear }: { de?: Espacio; tipo?: TipoComercial; crear: () => void }) {
  const { documentos, empresa, yo } = useDatos(), [q, setQ] = useState('')
  const l = recientes(documentos.filter((d) => (!de || espacioDoc(d) === de) && (tipo ? d.tipo === tipo : true) && contiene(q, d.numero, d.terceroSnap?.nombre, d.asunto, nombreDoc(d))))
  const base = de === 'apps' ? '#/documentos-apps' : '#/documentos'
  const vigentes = l.filter((d) => d.estado !== 'borrador' && d.estado !== 'anulado')
  return <div className="pagina"><header className="saludo"><h1>{tipo ? META[tipo].plural : 'Documentos'}</h1><Boton v="primario" onClick={() => (yo && tipo === 'cuenta_cobro' ? ir('cobro') : tipo && de === 'bio' ? nuevoDe(empresa!, tipo) : crear())}><Plus size={18} />{tipo ? `Crear ${META[tipo].nombre.toLowerCase()}` : 'Crear documento'}</Boton></header>
    <div className="filtros"><a href={base} aria-current={!tipo ? 'true' : undefined}>Todos</a>{(yo ? [...DE_APPS, 'cuenta_cobro' as const] : de === 'apps' ? DE_APPS : TIPOS_COMERCIALES).map((t) => <a key={t} href={`${base}/${t}`} aria-current={tipo === t ? 'true' : undefined}>{META[t].plural}</a>)}</div>
    <Buscar q={q} set={setQ} que="por cliente, número o asunto" />
    {l.length ? <Filas borrar docs={l} /> : <p className="vacio">{q ? 'Ningún documento coincide con la búsqueda.' : 'Todavía no hay documentos aquí.'}</p>}
    {tipo && vigentes.length && tipo !== 'remision' ? <p className="tenue">{vigentes.length} vigentes por {pesos(r2(vigentes.reduce((s, d) => s + (usaValor(d) ? d.valor ?? 0 : valorDoc(d)), 0)))}</p> : null}</div>
}

function Contratos() {
  const { empresa, documentos } = useDatos(), lista = PLANTILLAS, hechos = recientes(documentos.filter((d) => d.tipo === 'legal' && espacioDoc(d) === 'bio'))
  return <div className="pagina"><h1>Contratos, convenios y actas</h1><p className="tenue">Elige una plantilla, completa los datos y descarga. Si partes de una cotización, el cliente, los ítems y el valor se llenan solos. Son modelos generales: pide a tu abogado que los revise antes de usarlos en negocios importantes.</p>
    {[...new Set(lista.map((p) => p.grupo))].map((g) => <section key={g}><h2>{g}</h2><div className="crear-lista">{lista.filter((p) => p.grupo === g).map((p) => <button key={p.id} onClick={() => abrirNuevo(legalDesde(p, nuevoDocumento(empresa!, 'legal')))}><Petalo color={colorDoc('legal')} alto={28} /><span><b>{p.nombre}</b><small>{p.ayuda}</small></span></button>)}</div></section>)}
    {hechos.length ? <section><h2>Creados</h2><Filas borrar docs={hechos} /></section> : null}</div>
}

function Contactos() {
  const { terceros: todos, empresa, documentos, clientesApp, personas } = useDatos(), terceros = contactosBio(todos, documentos, clientesApp, personas), [q, setQ] = useState(''), [f, setF] = useState<Tercero>()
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
