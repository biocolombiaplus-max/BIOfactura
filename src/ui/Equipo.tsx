/** Mi equipo: el dueño crea a la persona, su contrato y su acceso, confirma pagos, aprueba contenido y paga. */
import { useEffect, useRef, useState } from 'react'
import { Banknote, Check, Copy, Eye, KeyRound, Pencil, Plus, ScrollText, Trash2, TrendingUp, UserRound, WalletCards } from 'lucide-react'
import type { AppPropia, Empresa, Persona } from '../domain/types'
import { nuevoDocumento, enlaceWhatsapp } from '../domain/documentos'
import { appDe, CATALOGO, conPlanesVigentes, marcaDe, modeloDe, planesViejos } from '../domain/catalogoApps'
import { finEtapa, iniciales, personaNueva } from '../domain/equipo'
import { clausula, clausulaAlta } from '../domain/incentivos'
import { nombreVisible, numero, enLetras, fechaLarga, hoy, idTexto, pesos } from '../domain/formato'
import { legalDesde, plantilla } from '../domain/plantillas'
import { terceroDePersona } from '../data/equipo'
import { borrar, guardar, hayNube, leer, mirarComo, nube, useDatos } from '../data/store'
import reglas from '../../firestore.rules?raw'
import { configNube } from '../data/nube.config'
import { PagosPorConfirmar } from './Clientes'
import { Calendario, FilaActividad, useFicha } from './Contenido'
import { contratosDe, porFirmar } from '../domain/firmas'
import { enLista } from './Firmas'
import { abrirNuevo, Estado } from './Editor'
import { cambiarAccesoFutbol, crearAccesoFutbol, useFutbol } from '../data/futbol'
import { AccesoFutbol } from './Futbol'
import { Filas, recientes } from './Inicio'
import { espacioDoc } from '../domain/espacios'
import { ProgramaBonos } from './Incentivos'
import { LogoApp, LogoMarca } from './marca'
import { Comisiones, CuentasDeCobro, PaginaApps } from './Modulo'
import { Area, aviso, Boton, Campo, Elegir, ir, Modal, Municipio, Numero, SubirImagen, Texto } from './kit'

export function AvisoReglas() {
  const { reglasViejas } = useDatos()
  return reglasViejas ? <section className="alerta"><b>Falta un paso para activar el equipo.</b> Publica las reglas nuevas de seguridad en Firebase: copia el texto, abre la consola, reemplaza todo lo que hay y oprime “Publicar”. Después recarga esta página.
    <div className="grupo-bot arriba"><Boton v="primario" onClick={() => navigator.clipboard.writeText(reglas).then(() => aviso('Reglas copiadas'), () => aviso('No se pudo copiar.', true))}><Copy size={17} />Copiar reglas</Boton><a className="btn btn-normal" href={`https://console.firebase.google.com/project/${configNube?.projectId}/firestore/rules`} target="_blank" rel="noopener noreferrer">Abrir Firebase</a></div></section> : null
}

/** Persona recién creada: su página abre con el usuario y la clave listos para crear. */
let abrirAcceso = ''
const correoValido = (c?: string) => /^\S+@\S+\.\S+$/.test((c ?? '').trim())
const enCelular = () => matchMedia('(pointer:coarse)').matches

function FichaPersona({ inicial, cerrar }: { inicial: Persona; cerrar: () => void }) {
  const { personas } = useDatos(), [p, setP] = useState(inicial), set = (x: Partial<Persona>) => setP({ ...p, ...x })
  const nueva = !inicial.actualizado, [paso, setPaso] = useState(0), [reviso, setReviso] = useState(false), caja = useRef<HTMLDivElement>(null)
  const malNombre = reviso && !p.nombre.trim() ? 'Escribe el nombre.' : undefined
  const malCorreo = reviso && !!p.correo?.trim() && !correoValido(p.correo) ? 'Revisa el correo: no parece completo.' : undefined
  const pasar = (n: number) => {
    setReviso(true)
    if (n && (!p.nombre.trim() || (p.correo?.trim() && !correoValido(p.correo)))) { setPaso(0); caja.current?.parentElement?.scrollTo(0, 0); return false }
    setPaso(n); caja.current?.parentElement?.scrollTo(0, 0); return true
  }
  const ok = () => {
    if (!pasar(paso || 1)) return
    const libre = (s: string) => !personas.some((x) => x.id !== p.id && x.serie === s)
    let serie = (p.serie || iniciales(p.nombre) || 'EQ').toUpperCase(); for (let i = 2; !libre(serie); i++) serie = serie.replace(/\d+$/, '') + i
    const vigente = personas.find((x) => x.id === p.id)
    // La persona pudo cambiar su cuenta o su firma mientras este formulario estaba abierto.
    guardar('personas', { ...p, nombre: p.nombre.trim(), correo: p.correo?.trim(), serie, ...(vigente ? { banco: vigente.banco, firma: vigente.firma } : {}) }); aviso(nueva ? 'Listo. Ahora crea su usuario y clave' : 'Guardado')
    if (nueva) abrirAcceso = p.id
    cerrar(); ir('equipo/' + p.id)
  }
  const PASOS = ['Datos', 'Pago'], EJEMPLO = 500000
  return <Modal grande titulo={nueva ? 'Agregar al equipo' : 'Editar ficha'} cerrar={cerrar} pie={nueva
    ? <><Boton onClick={() => (paso ? pasar(0) : cerrar())}>{paso ? 'Atrás' : 'Cancelar'}</Boton><Boton v="primario" onClick={() => (paso ? ok() : pasar(1))}>{paso ? <><Check size={18} />Guardar</> : 'Continuar'}</Boton></>
    : <><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}><Check size={18} />Guardar</Boton></>}>
    <div className="form ficha-p" ref={caja}>
      <div className="ficha-p-pasos" role="group" aria-label="Secciones">{PASOS.map((t, i) => <button type="button" key={t} aria-current={paso === i ? 'step' : undefined} onClick={() => pasar(i)}><i>{nueva && i < paso ? <Check size={14} /> : i + 1}</i>{t}</button>)}</div>
      {paso === 0 ? <>
        <div className="ficha-p-quien"><span className="inicial">{iniciales(p.nombre) || <UserRound size={26} />}</span><div><b>{p.nombre.trim() || 'Nombre de la persona'}</b><small>{p.cargo || 'Servicio que presta'}</small></div></div>
        <section><h2><UserRound size={18} />Quién es</h2><div className="rejilla">
          <Campo label="Nombre completo" ancho error={malNombre}><Texto valor={p.nombre} alCambiar={(nombre) => set({ nombre })} autoFocus={!enCelular()} autoComplete="off" autoCapitalize="words" aria-invalid={!!malNombre} /></Campo>
          <Campo label="Servicio que presta" ancho><Texto valor={p.cargo} alCambiar={(cargo) => set({ cargo })} /></Campo>
          <Campo label="Cédula"><Texto inputMode="numeric" autoComplete="off" valor={p.numeroId} alCambiar={(v) => set({ numeroId: v.replace(/\D/g, '') })} /></Campo>
          <Campo label="Ciudad"><Municipio valor={p.municipio} alCambiar={(municipio) => set({ municipio })} /></Campo>
          <Campo label="Dirección" ancho><Texto autoComplete="off" valor={p.direccion} alCambiar={(direccion) => set({ direccion })} /></Campo></div></section>
        <section><h2><KeyRound size={18} />Contacto y acceso</h2><div className="rejilla">
          <Campo label="WhatsApp" ancho ayuda="Aquí le envías su usuario y su clave."><Texto type="tel" autoComplete="off" valor={p.telefono} alCambiar={(telefono) => set({ telefono })} /></Campo>
          <Campo label="Correo" ancho error={malCorreo} ayuda="Con este correo entra a la app."><Texto type="email" autoComplete="off" autoCapitalize="none" valor={p.correo} alCambiar={(correo) => set({ correo })} aria-invalid={!!malCorreo} /></Campo></div></section>
      </> : <>
        <section><h2><Banknote size={18} />Pago fijo</h2><div className="rejilla">
          <Campo label="Básico de cada mes" ancho><Numero prefijo="$" valor={p.basico} alCambiar={(basico) => set({ basico })} /></Campo>
          <Campo label="Empieza"><Texto type="date" valor={p.inicio} alCambiar={(inicio) => inicio && set({ inicio })} /></Campo>
          <Campo label="Termina (opcional)"><Texto type="date" valor={p.fin} alCambiar={(fin) => set({ fin: fin || undefined })} /></Campo>
          <Campo label="Etapa inicial, sin comisiones" ancho ayuda={p.diasEtapa ? `Hasta el ${fechaLarga(finEtapa(p))} recibe solo el básico.` : 'Gana comisiones desde el primer día.'}><Numero sufijo="días" valor={p.diasEtapa} alCambiar={(diasEtapa) => set({ diasEtapa })} /></Campo></div></section>
        <section><h2><TrendingUp size={18} />Comisión por clientes nuevos</h2><div className="rejilla">
          <Campo label="Del primer pago del cliente" ancho><Numero sufijo="%" valor={p.pctNuevo} alCambiar={(pctNuevo) => set({ pctNuevo })} /></Campo>
          <Campo label="Si en el mes vende más de"><Numero prefijo="$" valor={p.metaAlta ?? 0} alCambiar={(metaAlta) => set({ metaAlta, pctAlto: p.pctAlto ?? 0 })} /></Campo>
          <Campo label="Gana sobre el resto"><Numero sufijo="%" valor={p.pctAlto ?? 0} alCambiar={(pctAlto) => set({ pctAlto })} /></Campo></div></section>
        <section><h2><WalletCards size={18} />Comisión por mensualidades cobradas</h2><div className="rejilla">
          <Campo label="Si pagan a tiempo"><Numero sufijo="%" valor={p.pctRecaudo} alCambiar={(pctRecaudo) => set({ pctRecaudo })} /></Campo>
          <Campo label="Si pagan tarde"><Numero sufijo="%" valor={p.pctTarde ?? p.pctRecaudo} alCambiar={(pctTarde) => set({ pctTarde })} /></Campo>
          <Campo label="Hasta cuántos días tarde cuenta" ancho ayuda="Después de esos días, esa mensualidad no da comisión."><Numero sufijo="días" valor={p.gracia} alCambiar={(gracia) => set({ gracia })} /></Campo></div></section>
        <section className="ficha-p-res"><h2>Así queda</h2><dl><div><dt>Fijo cada mes</dt><dd>{pesos(p.basico)}</dd></div><div><dt>Por un cliente nuevo que paga <span>{pesos(EJEMPLO)}</span></dt><dd>{pesos(Math.round(EJEMPLO * p.pctNuevo / 100))}</dd></div><div><dt>Por una mensualidad de <span>{pesos(EJEMPLO)}</span> a tiempo</dt><dd>{pesos(Math.round(EJEMPLO * p.pctRecaudo / 100))}</dd></div></dl></section>
        <section><Campo label="Iniciales para sus documentos" ayuda={inicial.actualizado ? 'No se pueden cambiar.' : `Sus cotizaciones saldrán como COT-${p.serie || iniciales(p.nombre) || 'XX'}-0001.`}><Texto valor={p.serie || iniciales(p.nombre)} disabled={!!inicial.actualizado} maxLength={4} alCambiar={(s) => set({ serie: s.replace(/[^A-Za-z]/g, '').toUpperCase() })} /></Campo></section>
      </>}
    </div></Modal>
}

const LETRAS: Record<number, string> = { 0.5: 'cero coma cinco', 1: 'uno', 5: 'cinco', 10: 'diez', 15: 'quince', 20: 'veinte' }
const conLetra = (n: number) => (LETRAS[n] ?? enLetras(n).replace(/ pesos.*$/i, '').toLowerCase())
export function crearContratoOps(p: Persona) {
  const m = leer(), e = m.empresas.find((x) => x.id === p.empresaId)!, terceroId = terceroDePersona(p), t = leer().terceros.find((x) => x.id === terceroId), marcas = m.apps.filter((a) => a.empresaId === e.id).map((a) => a.nombre)
  const d = legalDesde(plantilla('ops')!, nuevoDocumento(e, 'legal'), undefined, t)
  abrirNuevo({ ...d, campos: { ...d.campos, ...(marcas.length ? { marcas: enLista(marcas) } : {}), inicio: p.inicio, etapa: `${conLetra(p.diasEtapa)} (${p.diasEtapa}) días calendario`, honorarios: String(p.basico), pct_nuevo: `${conLetra(p.pctNuevo)} por ciento (${p.pctNuevo}%)`, pct_alto: clausulaAlta(p, conLetra), pct_recaudo: `${conLetra(p.pctRecaudo)} por ciento (${numero(p.pctRecaudo)}%)`, pct_tarde: `${conLetra(p.pctTarde ?? p.pctRecaudo)} por ciento (${numero(p.pctTarde ?? p.pctRecaudo)}%)`, gracia: `${conLetra(p.gracia)} (${p.gracia}) días calendario`, incentivos: clausula(p.incentivos?.at(-1)?.activo ? p.incentivos.at(-1) : undefined, p.gracia) } })
}

const claveNueva = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(12)); return [...r].map((x, i) => (i && i % 4 === 0 ? '-' : '') + a[x % a.length]).join('') }
/** Va con el enlace en la primera línea útil: WhatsApp muestra ahí el logo de la empresa. */
const bienvenida = (p: Persona, e?: Empresa) => `Hola ${p.nombre.split(' ')[0]}. Te damos la bienvenida al equipo de *${e ? nombreVisible(e) : 'la empresa'}*.\n\nAquí está tu app de trabajo y cómo ponerla en tu celular y en tu computador:\n${location.origin}/equipo`
function Acceso({ p }: { p: Persona }) {
  const futbol = useFutbol(), [conFutbol, setConFutbol] = useState(true), puede = futbol.estado === 'conectado' && !!futbol.propietario
  const { reglasViejas, empresa } = useDatos(), [abierto, setAbierto] = useState(abrirAcceso === p.id), [correo, setCorreo] = useState(p.correo ?? ''), [clave, setClave] = useState(claveNueva), [ocupado, setOcupado] = useState(false), [listo, setListo] = useState<string>()
  useEffect(() => { abrirAcceso = '' }, [])
  const hacer = async (f: () => Promise<void>) => { setOcupado(true); try { await f() } catch (e) { aviso((e as Error).message, true) } finally { setOcupado(false) } }
  const crear = () => hacer(async () => {
    if (!correoValido(correo)) throw new Error('Escribe el correo con el que va a ingresar.')
    if (clave.length < 10) throw new Error('Usa una clave de al menos 10 caracteres.')
    const uid = await (await nube()).crearAcceso(p.id, correo, clave)
    // BioFutbol queda enlazada: ahí entra sola desde aquí, sin otra clave.
    const futbolUid = puede && conFutbol ? await crearAccesoFutbol({ uid, nombre: p.nombre, correo, telefono: p.telefono ?? '' }).catch((e) => { aviso('Su acceso quedó listo, pero BioFutbol no: ' + (e as Error).message, true); return undefined }) : undefined
    guardar('personas', { ...p, uid, correoAcceso: correo.trim(), activo: true, ...(futbolUid ? { futbolUid, futbolPase: true } : {}) }); setListo(`${bienvenida(p, empresa)}\n\n*Usuario:* ${correo.trim()}\n*Clave temporal:* ${clave}\n\nCámbiala en Mi perfil la primera vez que entres.`); setAbierto(false)
  })
  const cambiar = (activo: boolean) => hacer(async () => { await (await nube()).cambiarAcceso(p.uid!, activo); if (p.futbolUid) await cambiarAccesoFutbol(p.futbolUid, activo).catch(() => aviso('En BioFutbol no se pudo cambiar. Hazlo desde su equipo comercial.', true)); guardar('personas', { ...p, activo }); aviso(activo ? 'Acceso activado' : 'Acceso retirado') })
  return <section className="bloque"><h2>Usuario y clave</h2>
    {listo ? <><p className="datos-acceso">{listo}</p><p className="tenue">Guárdala ahora: por seguridad la clave no se vuelve a mostrar.</p><div className="grupo-bot"><Boton v="primario" onClick={() => navigator.clipboard.writeText(listo).then(() => aviso('Copiado'))}><Copy size={17} />Copiar</Boton><Boton onClick={() => window.open(enlaceWhatsapp(p.telefono, listo), '_blank', 'noopener')}>Enviar por WhatsApp</Boton></div></>
      : !hayNube ? <p className="tenue">El acceso con usuario y clave funciona en la versión en la nube.</p>
      : p.uid ? <><p>Ingresa con <b>{p.correoAcceso}</b>. <span className={'estado ' + (p.activo ? 'e-verde' : 'e-rojo')}>{p.activo ? 'Acceso activo' : 'Acceso retirado'}</span></p><div className="grupo-bot"><Boton v="primario" onClick={() => window.open(enlaceWhatsapp(p.telefono, `${bienvenida(p, empresa)}\n\nEntra con tu usuario: ${p.correoAcceso}`), '_blank', 'noopener')}>Enviar guía por WhatsApp</Boton><Boton disabled={ocupado} onClick={() => hacer(async () => { await (await nube()).recuperar(p.correoAcceso!); aviso('Se envió un correo para cambiar la clave.') })}>Enviar cambio de clave</Boton><Boton disabled={ocupado} onClick={() => cambiar(!p.activo)}>{p.activo ? 'Retirar acceso' : 'Activar acceso'}</Boton></div></>
      : abierto && !reglasViejas ? <div className="form"><p className="tenue">Revisa el correo y toca <b>Crear acceso</b>. Después le envías todo por WhatsApp.</p><div className="rejilla"><Campo label="Correo con el que ingresa"><Texto type="email" autoComplete="off" autoCapitalize="none" valor={correo} alCambiar={setCorreo} /></Campo><Campo label="Clave temporal"><Texto autoComplete="off" autoCapitalize="none" valor={clave} alCambiar={setClave} /></Campo></div>{puede ? <label className="check"><input type="checkbox" checked={conFutbol} onChange={(e) => setConFutbol(e.target.checked)} />También atiende clubes en BioFutbol, sin otra clave</label> : null}<div className="grupo-bot"><Boton v="primario" disabled={ocupado} onClick={crear}>{ocupado ? 'Creando…' : 'Crear acceso'}</Boton><Boton onClick={() => setAbierto(false)}>Cancelar</Boton></div></div>
      : <><p className="tenue">Verá solo su módulo de las apps: sus clientes, documentos, calendario y comisiones. No ve nada de BIO Colombia: ni equipos, ni precios, ni clientes, ni documentos.</p><Boton v="primario" disabled={reglasViejas} onClick={() => setAbierto(true)}><KeyRound size={17} />Crear usuario y clave</Boton></>}
  </section>
}

export function PaginaEquipo() {
  const { personas, empresa, pagos, actividades, documentos } = useDatos(), [f, setF] = useState<Persona>(), contratos = recientes(documentos.filter((d) => d.tipo === 'legal' && espacioDoc(d) === 'empresa'))
  const pend = (p: Persona) => [[pagos.filter((x) => x.encargado === p.id && !x.confirmado).length, 'pagos por confirmar'], [actividades.filter((x) => x.encargado === p.id && x.estado === 'revision').length, 'publicaciones por aprobar'], [documentos.filter((d) => d.encargado === p.id && !d.firmado && d.estado === 'emitido' && (d.emisor || d.tipo === 'legal')).length, 'documentos por firmar o pagar']].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(', ')
  return <div className="pagina"><header className="saludo"><h1>Mi equipo</h1><Boton v="primario" onClick={() => setF(personaNueva(empresa!.id, hoy()))}><Plus size={18} />Agregar persona</Boton></header><AvisoReglas />
    {personas.length ? <ul className="filas">{personas.map((p) => <li key={p.id}><a href={'#/equipo/' + p.id}><span className="inicial">{p.nombre[0]}</span><span className="f-prin"><b>{p.nombre}</b><small>{pend(p) || p.cargo}</small></span>{pend(p) ? <span className="estado e-ambar">Pendiente</span> : null}</a></li>)}</ul> : <p className="vacio">Agrega a quien te presta servicios. Desde aquí creas su contrato, su usuario y su clave, y revisas sus comisiones.</p>}
    {contratos.length ? <section><h2>Contratos del equipo</h2><Filas borrar docs={contratos} /></section> : null}
    {f ? <FichaPersona inicial={f} cerrar={() => setF(undefined)} /> : null}</div>
}
export function PaginaPersona({ id }: { id: string }) {
  const { personas, actividades, documentos } = useDatos(), p = personas.find((x) => x.id === id), [editar, setEditar] = useState(false), { abrir, ficha } = useFicha()
  if (!p) return <div className="pagina"><h1>Esta persona no existe</h1><Boton onClick={() => ir('equipo')}>Volver</Boton></div>
  const revisar = actividades.filter((a) => a.encargado === p.id && a.estado === 'revision').sort((a, b) => a.fecha.localeCompare(b.fecha)), firmar = documentos.filter((d) => d.encargado === p.id && d.plantilla !== 'ops' && !d.emisor && porFirmar(d)), suyos = recientes(contratosDe(documentos, p))
  return <div className="pagina ancha"><header className="saludo"><div><h1>{p.nombre}</h1><p className="tenue sin">{[p.cargo, idTexto({ tipoId: '13', numeroId: p.numeroId }), p.telefono].filter(Boolean).join(' · ')}</p></div></header><AvisoReglas />
    <div className="grupo-bot"><Boton v="primario" onClick={() => crearContratoOps(p)}><ScrollText size={17} />Crear contrato</Boton><Boton onClick={() => { mirarComo(p.id); ir('') }}><Eye size={17} />Ver su módulo</Boton><Boton onClick={() => setEditar(true)}><Pencil size={17} />Editar datos y condiciones</Boton></div>
    <Acceso p={p} /><AccesoFutbol key={p.uid} p={p} /><PagosPorConfirmar de={p.id} />
    {suyos.length ? <section><h2>Su contrato</h2><ul className="filas">{suyos.map((d) => <li key={d.id}><a href={'#/documento/' + d.id}><span className="f-prin"><b>{d.numero ?? 'Borrador'}</b><small>{d.titulo}</small></span><Estado d={d} /></a></li>)}</ul></section> : null}
    {firmar.length ? <section><h2>Contratos por firmar</h2><ul className="filas">{firmar.map((d) => <li key={d.id}><a href={'#/documento/' + d.id}><span className="f-prin"><b>{d.titulo}</b><small>{d.numero}, {d.terceroSnap?.nombre}</small></span></a></li>)}</ul></section> : null}
    {revisar.length ? <section><h2>Publicaciones por aprobar</h2><ul className="filas">{revisar.map((a) => <FilaActividad key={a.id} a={a} abrir={abrir} />)}</ul></section> : null}
    <ProgramaBonos p={p} /><section><h2>Comisiones</h2><Comisiones p={p} /></section><section><h2>Cuentas de cobro</h2><CuentasDeCobro p={p} /></section><section><h2>Calendario de redes</h2><Calendario de={p.id} /></section>
    {editar ? <FichaPersona inicial={p} cerrar={() => setEditar(false)} /> : null}{ficha}</div>
}

function FichaApp({ inicial, cerrar }: { inicial: AppPropia; cerrar: () => void }) {
  const { clientesApp } = useDatos(), [a, setA] = useState(inicial), set = (x: Partial<AppPropia>) => setA({ ...a, ...x }), enUso = clientesApp.some((c) => c.appId === a.id)
  const plan = (id: string, x: object) => set({ planes: a.planes.map((p) => (p.id === id ? { ...p, ...x } : p)) }), enlace = (i: number, x: object) => set({ enlaces: a.enlaces.map((l, k) => (k === i ? { ...l, ...x } : l)) })
  return <Modal grande titulo={inicial.actualizado ? a.nombre : 'Nueva app'} cerrar={cerrar} pie={<>{inicial.actualizado && !enUso ? <Boton v="peligro" className="izq" onClick={() => { if (confirm(`¿Eliminar ${a.nombre}?`)) { borrar('apps', a.id); cerrar() } }}>Eliminar</Boton> : null}<Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={() => { if (!a.nombre.trim()) return aviso('Escribe el nombre.', true); guardar('apps', { ...a, enlaces: a.enlaces.filter((l) => l.t.trim() && /^https?:\/\//.test(l.url)) }); aviso('App guardada'); cerrar() }}>Guardar</Boton></>}><div className="form">
    <div className="rejilla"><Campo label="Nombre"><Texto valor={a.nombre} alCambiar={(nombre) => set({ nombre })} /></Campo><Campo label="Para quién es"><Texto valor={a.publico} alCambiar={(publico) => set({ publico })} /></Campo></div>
    <section><h2>Logo y colores</h2><div className="grupo-bot centrado"><LogoApp a={a} t={64} /><SubirImagen valor={a.logo} texto="Cambiar logo" alCambiar={(logo) => set({ logo })} /><Campo label="Principal"><input type="color" value={marcaDe(a).color} onChange={(e) => set({ color: e.target.value })} /></Campo><Campo label="Fondo oscuro"><input type="color" value={marcaDe(a).color2} onChange={(e) => set({ color2: e.target.value })} /></Campo></div></section><Campo label="Qué hace"><Area filas={2} valor={a.descripcion} alCambiar={(descripcion) => set({ descripcion })} /></Campo>
    <section><h2>Planes</h2>{a.planes.map((p) => <article className="linea" key={p.id}><div className="linea-top"><Texto aria-label="Nombre del plan" valor={p.nombre} alCambiar={(nombre) => plan(p.id, { nombre })} /><button type="button" className="icono" aria-label={`Quitar ${p.nombre}`} onClick={() => set({ planes: a.planes.filter((x) => x.id !== p.id) })}><Trash2 size={16} /></button></div><div className="rejilla tres"><Campo label="Implementación"><Numero prefijo="$" valor={p.implementacion} alCambiar={(implementacion) => plan(p.id, { implementacion })} /></Campo><Campo label="Mensual"><Numero prefijo="$" valor={p.mensual} alCambiar={(mensual) => plan(p.id, { mensual })} /></Campo><Campo label="Se cobra por"><Elegir valor={p.porUnidad} alCambiar={(porUnidad) => plan(p.id, { porUnidad: porUnidad || undefined })} opciones={[['', 'Valor fijo'], ['socios', 'Cada socio'], ['usuarios', 'Cada usuario'], ['sedes', 'Cada sede'], ['ambulancias', 'Cada ambulancia'], ['asesores', 'Cada asesor']]} /></Campo></div></article>)}
      <button type="button" className="enlace" onClick={() => set({ planes: [...a.planes, { id: crypto.randomUUID(), nombre: '', implementacion: 0, mensual: 0 }] })}><Plus size={15} />Agregar plan</button></section>
    <section><h2>Enlaces para administrarla</h2>{a.enlaces.map((l, i) => <div className="rejilla" key={i}><Texto aria-label="Nombre del enlace" valor={l.t} alCambiar={(t) => enlace(i, { t })} /><Texto aria-label="Dirección" type="url" valor={l.url} alCambiar={(url) => enlace(i, { url })} /></div>)}
      <button type="button" className="enlace" onClick={() => set({ enlaces: [...a.enlaces, { t: '', url: 'https://' }] })}><Plus size={15} />Agregar enlace</button></section></div></Modal>
}
export function AppsDueno() {
  const { apps, empresa } = useDatos(), [f, setF] = useState<AppPropia>(), faltan = CATALOGO.filter((m) => !apps.some((a) => modeloDe(a)?.marca === m.marca)), agregar = (l: typeof CATALOGO) => { l.forEach((m) => guardar('apps', appDe(m, empresa!.id))); aviso(l.length > 1 ? 'Apps agregadas' : `${l[0].nombre} agregada`) }
  return <div className="pagina"><header className="saludo"><h1>Mis apps</h1><Boton v="primario" onClick={() => setF({ id: crypto.randomUUID(), empresaId: empresa!.id, creado: new Date().toISOString(), actualizado: '', nombre: '', enlaces: [], planes: [] })}><Plus size={18} />Agregar otra app</Boton></header><AvisoReglas />
    {apps.filter(planesViejos).map((a) => <p className="alerta" key={a.id}>{a.nombre} tiene los precios de antes, por socio. Tus clientes ya registrados conservan su valor. <button type="button" className="enlace" onClick={() => { guardar('apps', conPlanesVigentes(a)); aviso('Precios actualizados') }}>Poner los precios nuevos</button></p>)}
    {faltan.length ? <section className="bloque"><div className="saludo"><div><h2>Listas para agregar</h2><p className="tenue sin">Con su logo, colores, planes y enlaces. Las que agregues también las ve tu equipo.</p></div>{faltan.length > 1 ? <Boton onClick={() => agregar(faltan)}>Agregar las {faltan.length}</Boton> : null}</div>
      <div className="elegir-app">{faltan.map((m) => <button type="button" key={m.marca} style={{ '--app': m.color } as React.CSSProperties} aria-label={`Agregar ${m.nombre}`} onClick={() => agregar([m])}><LogoMarca m={{ nombre: m.nombre, logo: m.marca, color: m.color }} t={40} /><span><b>{m.nombre}</b><small>{m.publico}</small></span><Plus size={18} /></button>)}</div></section> : null}
    <PaginaApps alEditar={setF} />{f ? <FichaApp key={f.id} inicial={f} cerrar={() => setF(undefined)} /> : null}</div>
}
