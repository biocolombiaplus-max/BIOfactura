import { useEffect, useMemo, useRef, useState } from 'react'
import { Ban, Copy, Download, FileCode2, Mail, MessageCircle, Minus, Package, Pencil, Plus, Trash2, Share2 } from 'lucide-react'
import type { Documento, Linea, Producto, Retencion, Tercero, TipoComercial } from '../domain/types'
import { r2, saldo, totales, totalLinea, usaValor, valorDoc } from '../domain/calculo'
import { bloqueado, borrable, colorDoc, CONVERSIONES, convertir, enlaceWhatsapp, META, nombreDoc, nuevoDocumento, pagoTexto, pideCobro, sinTercero } from '../domain/documentos'
import { admiteEntrega, camposEntrega, entregaInicial, filasEntrega, ladoEntrega } from '../domain/entrega'
import { CONCEPTOS, esElectronico, generarXml, MEDIOS_PAGO, validarFiscal } from '../domain/dian'
import { periodos } from '../domain/equipo'
import { fechaLarga, hoy, idTexto, nombreVisible, numero, pesos } from '../domain/formato'
import { avance, destino, fuentes } from '../domain/remision'
import { conLineas, conTabla, legalDesde, plantilla, PLANTILLAS, pendientes, preciosOcultos, valorNumero, valorSumaProductos, variables } from '../domain/plantillas'
import { borrar, emitir, guardar, useDatos } from '../data/store'
import { generarPdf, nombreArchivo } from '../pdf/generar'
import { aIva, detalleDe, EstadoEquipo, FichaProducto, FichaTercero, IVAS, productoNuevo, terceroNuevo } from './fichas'
import { Area, aviso, Boton, Buscador, Campo, descargar, Elegir, Foto, ir, Modal, Numero, Petalo, Texto, Volver } from './kit'
import { terceroDePersona } from '../data/equipo'
import { espacioDoc } from '../domain/espacios'
import { esFirmable, porFirmar } from '../domain/firmas'
import { FirmasContrato } from './Firmas'
import { admiteRotulo } from '../domain/rotulo'
import { RotulosCajas } from './Rotulos'
import { DatosEntrega, OrigenRemision, TraerProductos } from './Remision'
import { Vista } from './Vista'

/** Documentos recién creados que aún no tienen contenido: no ensucian la base hasta el primer cambio. */
const nuevos = new Map<string, Documento>()
export const abrirNuevo = (d: Documento) => { nuevos.set(d.id, d); ir('documento/' + d.id) }

/** Abre un documento numerado listo para editar. */
let aCorregir = ''
export const corregir = (id: string) => { aCorregir = id; ir('documento/' + id) }

/** Una remisión nueva empieza por elegir de dónde salen los productos. */
const porElegir = (d: Documento) => d.tipo === 'remision' && d.estado === 'borrador' && nuevos.has(d.id) && !d.lineas.length && !d.terceroId

export function Editor({ id }: { id: string }) {
  const { documentos } = useDatos()
  const d = documentos.find((x) => x.id === id) ?? nuevos.get(id)
  if (!d) return <section className="pagina"><h1>Este documento no existe</h1><p>Pudo ser eliminado o pertenece a otra empresa.</p><Boton v="primario" onClick={() => ir('')}>Volver al inicio</Boton></section>
  return <Hoja key={id} inicial={d} />
}

type Poner = (p: Partial<Documento> | ((d: Documento) => Partial<Documento>)) => void
function Hoja({ inicial }: { inicial: Documento }) {
  const { empresa: actual, terceros, documentos, productos, yo, personas } = useDatos(), dueno = !yo
  const [d, setD] = useState<Documento>(() => (['orden_compra', 'legal'].includes(inicial.tipo) && inicial.estado === 'borrador' ? { ...inicial, mostrarImagenes: inicial.mostrarImagenes ?? true } : inicial)), [editando, setEditando] = useState(inicial.estado === 'borrador' || aCorregir === inicial.id), [panel, setPanel] = useState<'form' | 'pdf'>(inicial.estado === 'borrador' || aCorregir === inicial.id || (dueno && inicial.encargado && !inicial.firmado && inicial.estado === 'emitido' && (inicial.emisor || inicial.tipo === 'legal')) || (inicial.plantilla === 'ops' && !inicial.firmado && inicial.estado === 'emitido') ? 'form' : 'pdf')
  const [ficha, setFicha] = useState<Tercero>(), [confirmar, setConfirmar] = useState<'anular' | 'emitir'>(), [borrando, setBorrando] = useState(false), [rotulos, setRotulos] = useState(false), [ocupado, setOcupado] = useState(false), [traer, setTraer] = useState(() => porElegir(inicial) && (!!inicial.origenId || fuentes(documentos).length > 0))
  const pend = useRef<Documento>(undefined)
  const persistir = () => { if (pend.current) { guardar('documentos', pend.current); pend.current = undefined } }
  const set: Poner = (p) => setD((x) => { const y = { ...x, ...(typeof p === 'function' ? p(x) : p) }; pend.current = y; return y })
  useEffect(() => { const k = setTimeout(persistir, 500); return () => clearTimeout(k) }, [d])
  useEffect(() => { aCorregir = '' }, [])
  useEffect(() => { addEventListener('pagehide', persistir); return () => { removeEventListener('pagehide', persistir); persistir() } }, [])

  const fijo = d.estado !== 'borrador' && !editando
  // Si la otra persona firma o el dueño aprueba mientras está abierto, se muestra lo último. Nunca mientras se edita.
  useEffect(() => { if (fijo && !pend.current && inicial.actualizado > d.actualizado) setD(inicial) }, [inicial, fijo]) // eslint-disable-line
  // La cuenta de cobro del equipo sale a nombre de la persona: nunca toma datos de la empresa.
  const base = (fijo || d.emisor ? d.empresaSnap : undefined) ?? actual!
  // Los documentos emitidos antes de registrar las cuentas o la firma muestran las actuales.
  const e = useMemo(() => (d.emisor ? base : { ...base, ...(base.cuentas?.length ? {} : { cuentas: actual!.cuentas, notaPago: actual!.notaPago }), ...(base.firma || d.encargado ? {} : { firma: actual!.firma }) }), [base, actual, d.emisor, d.encargado])
  const t = (fijo || d.emisor ? d.terceroSnap : undefined) ?? terceros.find((x) => x.id === d.terceroId)
  const origen = documentos.find((x) => x.id === d.origenId)
  // En un borrador, los ítems sin foto propia toman la que tenga hoy el catálogo.
  const vista = useMemo<Documento>(() => (fijo ? d : { ...d, lineas: d.lineas.map((l) => ({ ...l, imagen: l.imagen ?? productos.find((p) => p.id === l.productoId)?.imagen })) }), [d, fijo, productos])
  const clave = useMemo(() => JSON.stringify([vista, t, { ...e, numeracion: 0 }, origen?.numero]), [vista, t, e, origen])
  const hacer = () => generarPdf(vista, e, t, origen)
  const color = colorDoc(d.tipo), nombre = nombreDoc(d), meta = d.tipo === 'legal' ? undefined : META[d.tipo]
  const errores = () => {
    if (esElectronico(d)) return validarFiscal(d, actual!, t)
    const m: string[] = []
    // Una cuenta de comisiones se cierra cuando termina el periodo: así no se queda ninguna por fuera.
    const per = yo && d.emisor ? periodos(yo, hoy()).find((x) => x.desde === d.periodo) : undefined
    if (per && !per.inicial && per.hasta >= hoy()) m.push(`Este periodo termina el ${fechaLarga(per.hasta)}. Tu borrador queda guardado; desde el día siguiente lo actualizas y lo terminas.`)
    if (!t && d.tipo !== 'orden_compra') m.push(meta?.tercero === 'proveedor' ? 'Elige el proveedor: escribe su nombre para buscarlo o crearlo.' : 'Elige el cliente o la otra parte: escribe su nombre para buscarlo o crearlo.')
    if (d.tipo === 'remision' && destino(d, t).otra && !d.entrega?.lugar?.trim()) m.push('Escribe la dirección de entrega o elige la del cliente.')
    if (usaValor(d) ? !(d.valor && d.valor > 0) : d.tipo !== 'legal' && !d.lineas.length) m.push(usaValor(d) ? 'Escribe el valor.' : 'Agrega al menos un ítem.')
    if (d.lineas.some((l) => !l.nombre.trim() || !(l.cantidad > 0))) m.push('Cada ítem necesita nombre y cantidad.')
    return m
  }
  // Tras el primer intento, la lista de faltantes se actualiza sola mientras se corrige.
  const [revisado, setRevisado] = useState(false), fallas = revisado && !fijo ? errores() : [], alerta = useRef<HTMLDivElement>(null)
  const pedirEmision = () => {
    const f = errores(); setRevisado(f.length > 0)
    if (f.length) {
      setPanel('form'); aviso(f.length > 1 ? `Faltan ${f.length} datos para terminar. Te los mostramos arriba.` : f[0], true)
      // La alerta está al inicio del formulario: se lleva a la vista aunque el usuario haya bajado.
      return void setTimeout(() => alerta.current?.scrollIntoView({ block: 'start' }), 60)
    }
    esElectronico(d) && d.estado === 'borrador' ? setConfirmar('emitir') : void finalizar()
  }
  const finalizar = async () => {
    setConfirmar(undefined); setOcupado(true)
    try { const era = d.estado; pend.current = undefined; const x = await emitir(vista); setD(era === 'aceptado' ? guardar('documentos', { ...x, estado: era }) : x); setEditando(false); setPanel('pdf'); aviso(`${nombre} ${x.numero} lista para enviar`.replace('lista', !meta?.femenino ? 'listo' : 'lista')) }
    catch (er) { aviso('No se pudo guardar: ' + (er as Error).message, true) } finally { setOcupado(false) }
  }
  const bajar = async () => { try { descargar(await hacer(), nombreArchivo(d, t)) } catch (er) { aviso('No se pudo crear el PDF: ' + (er as Error).message, true) } }
  // Con el proveedor oculto, el envío es para otra persona: ni su nombre ni sus datos de contacto salen.
  const para = sinTercero(d, t) ? undefined : t
  const mensaje = `Hola${para ? ' ' + (para.contacto || para.nombre) : ''}. Te comparto ${meta?.femenino === false ? 'el' : d.tipo === 'legal' ? 'el documento' : 'la'} ${nombre.toLowerCase()} ${d.numero ?? ''}${d.tipo === 'legal' || d.tipo === 'remision' ? '' : ` por ${pesos(valorDoc(d))}`}. Quedo atento a tus comentarios.\n${nombreVisible(e)}`
  const compartir = async () => {
    const f = new File([await hacer()], nombreArchivo(d, t), { type: 'application/pdf' })
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: mensaje }) } catch { /* cancelado */ } } else { descargar(f, f.name); aviso('PDF descargado. Adjúntalo donde quieras.') }
  }
  const whatsapp = async () => {
    window.open(enlaceWhatsapp(para?.telefono, mensaje), '_blank', 'noopener'); await bajar(); aviso('PDF descargado: adjúntalo en el chat de WhatsApp.')
  }
  const correo = async () => { await bajar(); location.href = `mailto:${para?.correo ?? ''}?subject=${encodeURIComponent(`${nombre} ${d.numero ?? ''}`)}&body=${encodeURIComponent(mensaje)}` }
  const xml = async () => { if (t) descargar(new Blob([await generarXml(d, e, t, origen)], { type: 'application/xml' }), nombreArchivo(d, t).replace(/pdf$/, 'xml')) }
  const pendiente = d.tipo === 'factura' ? saldo(d, documentos) : 0
  const pasarA = (tipo: TipoComercial) => abrirNuevo(tipo === 'remision' ? { ...nuevoDocumento(actual!, tipo), origenId: d.id } : convertir(d, tipo, actual!, tipo === 'recibo' ? pendiente : r2(valorDoc(d))))
  // El dueño firma o paga lo que preparó su equipo; desde ese momento la persona ya no lo puede cambiar.
  const autor = dueno ? personas.find((p) => p.id === d.encargado) : undefined
  const firmar = () => { setD(guardar('documentos', { ...d, firmado: true, empresaSnap: { ...(d.empresaSnap ?? actual!), firma: actual!.firma } })); aviso(`Firmado. ${autor?.nombre.split(' ')[0]} ya lo puede descargar.`) }
  const pagar = () => {
    const p = autor!, terceroId = terceroDePersona(p)
    guardar('documentos', { ...d, firmado: true }); guardar('personas', { ...p, terceroId, pagados: [...new Set([...(p.pagados ?? []), d.periodo!])] })
    abrirNuevo({ ...nuevoDocumento(actual!, 'egreso'), terceroId, valor: r2(valorDoc(d)), asunto: `Pago de cuenta de cobro ${d.numero}` })
  }
  const porEntregar = d.tipo === 'cotizacion' || d.tipo === 'factura' ? avance(d, documentos) : undefined
  const derivados = documentos.filter((x) => x.origenId === d.id)

  const lista = yo ? 'documentos' : { empresa: 'equipo', apps: 'documentos-apps', bio: d.tipo === 'legal' ? 'contratos' : 'documentos', inicio: '' }[espacioDoc(d)]
  return <div className={'editor ver-' + panel}>
    <div className="barra">
      <div className="titulo-doc"><Volver madre={lista} /><Petalo color={color} /><div><h1>{nombre} {d.numero ?? ''}</h1><small>{d.estado === 'borrador' ? 'Borrador, se guarda automáticamente' : <Estado d={d} />}</small></div></div>
      <div className="tabs" role="tablist"><button role="tab" aria-selected={panel === 'form'} onClick={() => setPanel('form')}>{fijo ? 'Opciones' : 'Editar'}</button><button role="tab" aria-selected={panel === 'pdf'} onClick={() => setPanel('pdf')}>Documento</button></div>
      {fijo && admiteRotulo(d) ? <Boton onClick={() => setRotulos(true)}><Package size={17} />Rótulos</Boton> : null}
      {fijo ? <Boton v="primario" onClick={bajar}><Download size={17} />Descargar PDF</Boton> : <Boton v="primario" disabled={ocupado} onClick={pedirEmision}>{d.numero ? 'Guardar cambios' : 'Terminar y numerar'}</Boton>}
    </div>
    <div className="lado">
      {fallas.length ? <div ref={alerta} className="alerta falta" role="alert"><b>Para terminar falta</b><ul>{fallas.map((f) => <li key={f}>{f}</li>)}</ul></div> : null}
      {fijo ? <div className="acciones">
        <div className="grupo-bot">
          <Boton v="normal" onClick={whatsapp}><MessageCircle size={17} />WhatsApp</Boton><Boton onClick={correo}><Mail size={17} />Correo</Boton><Boton onClick={compartir}><Share2 size={17} />Compartir</Boton>
          {pideCobro(d.tipo) && e.cuentas?.length ? <Boton onClick={() => navigator.clipboard.writeText(pagoTexto(e)).then(() => aviso('Datos de pago copiados. Pégalos en el chat.'), () => aviso('No se pudo copiar.', true))}><Copy size={17} />Copiar datos de pago</Boton> : null}
        </div>
        {admiteRotulo(d) ? <button type="button" className="rotulo-abrir" onClick={() => setRotulos(true)}><Package size={24} /><span><b>Rótulos para las cajas</b><small>Con logo, destinatario y avisos de manejo</small></span></button> : null}
        <FirmasContrato d={d} e={e} t={t} alCambiar={setD} />
        {autor && d.plantilla !== 'ops' && d.estado !== 'anulado' ? <div className="bloque firma-dueno"><p>{d.emisor ? 'Cuenta de cobro de' : 'Preparado por'} <b>{autor.nombre}</b>.</p>
          {d.emisor ? d.firmado ? <p className="tenue">Ya registraste este pago.</p> : <Boton v="primario" onClick={pagar}>Aprobar y registrar el pago</Boton> : d.tipo !== 'legal' ? null : d.firmado ? <p className="tenue">Ya lo firmaste. No se puede cambiar.</p> : actual!.firma ? <Boton v="primario" onClick={firmar}>Firmar y devolver</Boton> : <p className="tenue">Sube tu firma en Mi empresa para firmarlo desde aquí.</p>}</div> : null}
        {yo && d.tipo === 'legal' && d.plantilla !== 'ops' && d.estado !== 'anulado' ? <p className={d.firmado ? 'tenue' : 'alerta'}>{d.firmado ? 'Firmado por la empresa. Ya lo puedes enviar.' : 'Pendiente de la firma de la empresa. Aparece aquí cuando esté firmado.'}</p> : null}
        {d.tipo === 'factura' && d.estado === 'emitido' ? <p className="saldo"><span>Saldo por cobrar</span><b>{pesos(pendiente)}</b></p> : null}
        {d.tipo === 'cotizacion' && d.estado !== 'anulado' ? <Campo label="Respuesta del cliente"><Elegir valor={d.estado} alCambiar={(v) => setD(guardar('documentos', { ...d, estado: v as Documento['estado'] }))} opciones={[['emitido', 'Esperando respuesta'], ['aceptado', 'Aceptada'], ['rechazado', 'Rechazada']]} /></Campo> : null}
        {porEntregar?.entregado ? <p className="saldo"><span>{porEntregar.falta ? 'Falta por entregar' : 'Entregada completa'}</span><b>{porEntregar.falta ? `${numero(porEntregar.falta)} de ${numero(porEntregar.total)}` : numero(porEntregar.total)}</b></p> : null}
        {dueno && d.estado !== 'anulado' && CONVERSIONES[d.tipo] ? <><h2>Crear a partir de {meta?.femenino === false ? 'este' : 'esta'}</h2><div className="lista-acc">
          {CONVERSIONES[d.tipo]!.filter((x) => x !== 'recibo' || pendiente > 0).map((x) => <button key={x} onClick={() => pasarA(x)}><Petalo color={META[x].color} alto={20} />{META[x].nombre}</button>)}</div></> : null}
        {dueno && ['cotizacion', 'factura', 'remision'].includes(d.tipo) && d.estado !== 'anulado' ? <><h2>Contrato, acta o garantía</h2><Buscador etiqueta="Plantilla" placeholder="Buscar plantilla" opciones={PLANTILLAS.map((p) => ({ id: p.id, titulo: p.nombre, sub: p.ayuda }))} alElegir={(pid) => abrirNuevo(legalDesde(plantilla(pid)!, nuevoDocumento(actual!, 'legal'), d, t))} /></> : null}
        {derivados.length ? <><h2>Documentos relacionados</h2><div className="lista-acc">{derivados.map((x) => <button key={x.id} onClick={() => ir('documento/' + x.id)}><Petalo color={colorDoc(x.tipo)} alto={20} />{nombreDoc(x)} {x.numero ?? '(borrador)'}</button>)}</div></> : null}
        <h2>Más</h2><div className="lista-acc">
          {!bloqueado(d) && !d.firmado && !(yo && d.plantilla === 'ops') && d.estado !== 'anulado' ? <button onClick={() => { if (d.plantilla === 'ops' && (d.firmas || d.encargado)) { if (!confirm('Si lo editas, se quitan las firmas y hay que enviarlo a firmar otra vez. ¿Editar?')) return; setD(guardar('documentos', { ...d, firmas: undefined, encargado: undefined, elaboradoPor: undefined })) } setEditando(true); setPanel('form') }}><Pencil size={17} />Editar</button> : null}
          {d.emisor || (yo && d.plantilla === 'ops') ? null : <button onClick={() => { const n = nuevoDocumento(actual!, d.tipo); abrirNuevo({ ...d, encargado: undefined, elaboradoPor: undefined, firmado: undefined, firmas: undefined, id: n.id, creado: n.creado, actualizado: '', fecha: n.fecha, vence: n.vence, estado: 'borrador', numero: undefined, consecutivo: undefined, hora: undefined, terceroSnap: undefined, empresaSnap: undefined, rotulo: undefined, lineas: d.lineas.map((l) => ({ ...l, id: crypto.randomUUID(), serie: undefined, ...(d.tipo === 'remision' ? {} : { origenLinea: undefined }) })) }) }}><Copy size={17} />Duplicar</button>}
          {esElectronico(d) ? <button onClick={xml}><FileCode2 size={17} />XML para DIAN (sin firmar)</button> : null}
          {!bloqueado(d) && !(yo && (d.firmado || d.plantilla === 'ops')) && d.estado !== 'anulado' ? <button className="rojo" onClick={() => setConfirmar('anular')}><Ban size={17} />Anular</button> : null}
          {dueno && borrable(d) ? <button className="rojo" onClick={() => setBorrando(true)}><Trash2 size={17} />Eliminar</button> : null}
        </div>
        {bloqueado(d) ? <p className="tenue">Las facturas y notas emitidas no se editan. Si hay un error, corrígelo con una nota crédito o débito.</p> : null}
      </div>
        : <Formulario d={d} set={set} t={t} abrirFicha={setFicha} traer={() => setTraer(true)} />}
      {!fijo && d.estado === 'borrador' ? <Boton v="peligro" onClick={() => setBorrando(true)}><Trash2 size={16} />Eliminar borrador</Boton> : null}
    </div>
    <Vista crear={hacer} clave={clave} />
    {rotulos ? <RotulosCajas d={d} e={e} t={t} cerrar={() => setRotulos(false)} corregir={() => { setRotulos(false); setEditando(true); setPanel('form') }} alCambiar={setD} /> : null}
    {traer ? <TraerProductos d={d} poner={set} cerrar={(blanco) => { setTraer(false); if (blanco) return setD((x) => (x.lineas.length ? x : { ...x, origenId: undefined })); if (inicial.origenId && porElegir(d)) setTimeout(() => { if (!pend.current) history.back() }, 60) }} /> : null}
    {ficha ? <FichaTercero inicial={ficha} cerrar={() => setFicha(undefined)} alGuardar={(x) => set({ terceroId: x.id })} /> : null}
    {borrando ? <EliminarDocumento d={d} cerrar={() => setBorrando(false)} antes={() => { pend.current = undefined }} listo={() => ir(lista)} /> : null}
    {confirmar ? <Modal titulo={confirmar === 'emitir' ? `Emitir ${nombre.toLowerCase()}` : `Anular ${nombre.toLowerCase()}`} cerrar={() => setConfirmar(undefined)} pie={<><Boton onClick={() => setConfirmar(undefined)}>Cancelar</Boton>
      <Boton v="primario" onClick={() => { if (confirmar === 'emitir') return void finalizar(); setD(guardar('documentos', { ...d, estado: 'anulado' })); setConfirmar(undefined); aviso('Documento anulado') }}>{confirmar === 'emitir' ? 'Emitir' : 'Anular'}</Boton></>}>
      {confirmar === 'emitir' ? <><p>Recibirá un número consecutivo y ya no se podrá editar.</p><p className="alerta">La app todavía no transmite a la DIAN. Este PDF es de control interno: la factura electrónica válida debes expedirla en el servicio gratuito de la DIAN o con tu proveedor actual.</p></> : <p>Conservará su número y aparecerá como anulado.</p>}
    </Modal> : null}
  </div>
}

/** Confirma y elimina. Dice qué documento es y qué cambia al quitarlo. */
export function EliminarDocumento({ d, cerrar, antes, listo }: { d: Documento; cerrar: () => void; antes?: () => void; listo?: () => void }) {
  const { terceros } = useDatos(), n = nombreDoc(d), quien = d.terceroSnap?.nombre ?? terceros.find((t) => t.id === d.terceroId)?.nombre
  const ojo = d.firmado && d.plantilla === 'ops' ? 'Ya lo firmaron las dos partes. Descarga primero el PDF: es tu prueba del acuerdo.' : d.tipo === 'recibo' && d.origenId && d.estado !== 'anulado' ? 'La factura que paga volverá a quedar por cobrar.' : d.encargado ? 'También desaparece de la app de tu equipo.' : d.tipo === 'remision' && d.origenId && d.estado !== 'anulado' ? 'Sus productos vuelven a quedar pendientes por entregar.' : ''
  return <Modal titulo="Eliminar documento" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={() => { antes?.(); nuevos.delete(d.id); borrar('documentos', d.id); aviso('Documento eliminado'); cerrar(); listo?.() }}>Eliminar</Boton></>}>
    <p><b>{n}{d.numero ? ` ${d.numero}` : ', borrador'}</b>{quien ? <><br />{quien}</> : null}</p>{ojo ? <p className="alerta">{ojo}</p> : null}<p>No se puede deshacer.{d.numero ? ' Su número no se vuelve a usar.' : ''}</p></Modal>
}

export const Estado = ({ d, documentos }: { d: Documento; documentos?: Documento[] }) => {
  const fem = d.tipo !== 'legal' && META[d.tipo].femenino
  let [k, x]: [string, string] = { borrador: ['gris', 'Borrador'], emitido: ['azul', d.tipo === 'cotizacion' ? 'Por responder' : fem ? 'Emitida' : 'Emitido'], aceptado: ['verde', 'Aceptada'], rechazado: ['rojo', 'Rechazada'], anulado: ['rojo', fem ? 'Anulada' : 'Anulado'] }[d.estado] as [string, string]
  if (documentos && d.tipo === 'factura' && d.estado === 'emitido') { const s = saldo(d, documentos); [k, x] = s <= 0 ? ['verde', 'Pagada'] : d.vence && d.vence < hoy() ? ['rojo', 'Vencida'] : ['ambar', 'Por cobrar'] }
  if (d.emisor && d.estado === 'emitido') [k, x] = d.firmado ? ['verde', 'Pagada'] : ['ambar', 'Por pagar']
  if (d.tipo === 'legal' && d.encargado && d.estado === 'emitido') [k, x] = d.firmado ? ['verde', 'Firmado'] : ['ambar', 'Por firmar']
  if (esFirmable(d) && d.estado === 'emitido') [k, x] = d.firmado ? ['verde', 'Firmado'] : ['ambar', porFirmar(d) || d.firmas?.colaborador ? 'Falta la firma de la empresa' : 'Por firmar']
  return <span className={'estado e-' + k}>{x}</span>
}

function Formulario({ d, set, t, abrirFicha, traer }: { d: Documento; set: Poner; t?: Tercero; abrirFicha: (t: Tercero) => void; traer: () => void }) {
  const { empresa, terceros, documentos } = useDatos(), e = empresa!
  const legal = d.tipo === 'legal', rol = legal ? undefined : META[d.tipo as TipoComercial].tercero, valor = usaValor(d), p = plantilla(d.plantilla)
  const nota = d.tipo === 'nota_credito' || d.tipo === 'nota_debito'
  const opciones = terceros.filter((x) => !rol || x.rol === rol || x.rol === 'ambos').sort((a, b) => a.nombre.localeCompare(b.nombre)).map((x) => ({ id: x.id, titulo: x.nombre, sub: idTexto(x) }))
  const facturas = documentos.filter((x) => x.tipo === 'factura' && x.estado === 'emitido' && (d.tipo !== 'recibo' || !d.terceroId || x.terceroId === d.terceroId))
  const campo = (k: string, v: string) => set({ campos: { ...d.campos, [k]: v } })
  const faltan = legal ? pendientes(d.cuerpo ?? '', variables(d, e, t)) : []
  const RET: [Retencion['tipo'], string][] = [['fuente', 'Retefuente %'], ['iva', 'ReteIVA %'], ['ica', 'ReteICA por mil']]
  return <div className="form">
    {d.tipo === 'remision' ? <OrigenRemision d={d} abrir={traer} /> : null}
    {d.emisor ? <section><h2>Informe de actividades</h2><p className="tenue">Se armó con lo que registraste en la app. Puedes ajustar el texto, un renglón por actividad.</p>
      {(d.informe ?? []).map((s, i) => <Campo key={s.titulo} label={s.titulo}><Area valor={s.items.join('\n')} alCambiar={(v) => set((x) => ({ informe: x.informe!.map((y, k) => (k === i ? { ...y, items: v.split('\n') } : y)) }))} /></Campo>)}</section>
    : <section><h2>{d.tipo === 'orden_compra' ? 'Proveedor (opcional)' : rol === 'proveedor' ? 'Proveedor' : legal ? 'Otra parte' : 'Cliente'}</h2>
      <Buscador etiqueta="Contacto" placeholder="Buscar o crear" valor={t?.nombre} opciones={opciones} alElegir={(id) => set({ terceroId: id })} crear={(q) => abrirFicha(terceroNuevo(e.id, rol ?? 'cliente', q))} />
      {t ? <p className="tenue">{[idTexto(t) || 'Sin identificación', t.correo, t.telefono].filter(Boolean).join(' · ')} <button type="button" className="enlace" onClick={() => abrirFicha(t)}>Completar datos</button>{d.tipo === 'orden_compra' ? <> <button type="button" className="enlace" onClick={() => set({ terceroId: undefined })}>Quitar</button></> : null}</p> : d.tipo === 'orden_compra' ? <p className="tenue">Sin proveedor, ese dato no aparece en el documento.</p> : null}
      {d.tipo === 'orden_compra' && t ? <Interruptor texto="Ocultar el proveedor en el PDF" valor={d.ocultarTercero} set={(ocultarTercero) => set({ ocultarTercero })} /> : null}
    </section>}
    {d.tipo === 'remision' ? <DatosEntrega d={d} set={set} t={t} completar={abrirFicha} /> : null}
    {nota || d.tipo === 'recibo' ? <section><Campo label={nota ? 'Factura que corrige' : 'Factura que paga (opcional)'}><Elegir valor={d.origenId} alCambiar={(id) => {
      const f = facturas.find((x) => x.id === id)
      set({ origenId: id || undefined, ...(f ? { terceroId: f.terceroId, ...(nota ? { lineas: f.lineas.map((l) => ({ ...l, id: crypto.randomUUID() })), retenciones: f.retenciones } : { valor: saldo(f, documentos), asunto: `Pago de factura ${f.numero}` }) } : {}) })
    }} opciones={[['', nota ? 'Elige una factura' : 'Ninguna'], ...facturas.map((f) => [f.id, `${f.numero} · ${f.terceroSnap?.nombre ?? ''} · ${pesos(valorDoc(f))}`] as [string, string])]} /></Campo>
      {nota ? <Campo label="Motivo"><Elegir valor={d.concepto} alCambiar={(concepto) => set({ concepto })} opciones={Object.entries(CONCEPTOS[d.tipo as 'nota_credito'])} /></Campo> : null}</section> : null}
    {valor ? <section className="rejilla"><Campo label="Valor"><Numero prefijo="$" valor={d.valor} alCambiar={(v) => set({ valor: v })} /></Campo><Campo label="Medio de pago"><Elegir valor={d.medioPago} alCambiar={(medioPago) => set({ medioPago })} opciones={Object.entries(MEDIOS_PAGO)} /></Campo><Campo label="Concepto" ancho><Texto valor={d.asunto} alCambiar={(asunto) => set({ asunto })} /></Campo></section> : null}
    {!valor && !legal ? <section><Campo label="Asunto (opcional)"><Texto valor={d.asunto} alCambiar={(asunto) => set({ asunto })} placeholder="Dotación de equipos para laboratorio" /></Campo></section> : null}
    {!valor && !legal ? <Lineas d={d} set={set} /> : null}
    {legal && conTabla(d) ? <Lineas d={d} set={(x) => set((y) => conLineas(y, typeof x === 'function' ? x(y) : x))} /> : null}
    {legal ? <section><h2>Datos del documento</h2><div className="rejilla">{p?.campos.filter((c) => !(t?.tipoPersona === 'natural' && c.k.startsWith('firmante'))).map((c) => <Campo key={c.k} label={c.k === 'objeto' && d.lineas.length && d.plantilla !== 'convenio' ? c.label + ' (opcional: ya está en la tabla)' : c.label} ancho={c.largo}>{c.tipo === 'valor' ? <Numero prefijo="$" valor={Number(d.campos?.[c.k] || 0)} alCambiar={(v) => campo(c.k, String(Math.round(v)))} /> : c.largo ? <Area valor={d.campos?.[c.k]} alCambiar={(v) => campo(c.k, v)} filas={2} /> : <Texto type={c.tipo === 'fecha' ? 'date' : 'text'} valor={d.campos?.[c.k]} alCambiar={(v) => campo(c.k, v)} placeholder={c.k === 'ciudad' ? variables(d, e, t).ciudad : ''} />}</Campo>)}</div>
      {faltan.length ? <p className="tenue">Los datos vacíos salen como una línea para completar a mano ({faltan.length}).</p> : null}</section> : null}
    <section className="rejilla"><Campo label="Fecha"><Texto type="date" valor={d.fecha} alCambiar={(fecha) => fecha && set({ fecha })} /></Campo>
      {['cotizacion', 'factura', 'orden_compra', 'cuenta_cobro'].includes(d.tipo) ? <Campo label={d.tipo === 'cotizacion' ? 'Válida hasta' : d.tipo === 'orden_compra' ? 'Entregar antes de' : 'Vence'}><Texto type="date" valor={d.vence} alCambiar={(vence) => set({ vence })} /></Campo> : null}
      {d.tipo === 'factura' ? <><Campo label="Forma de pago"><Elegir valor={d.formaPago} alCambiar={(v) => set({ formaPago: v as 'contado' })} opciones={[['contado', 'Contado'], ['credito', 'Crédito']]} /></Campo><Campo label="Medio de pago"><Elegir valor={d.medioPago} alCambiar={(medioPago) => set({ medioPago })} opciones={Object.entries(MEDIOS_PAGO)} /></Campo></> : null}</section>
    {!valor && !legal ? <section><Campo label="Condiciones"><Area valor={d.condiciones} alCambiar={(condiciones) => set({ condiciones })} /></Campo></section> : null}
    {admiteEntrega(d) && (d.tipo !== 'remision' || Object.entries(d.entrega ?? {}).some(([k, v]) => k !== 'lugar' && v?.trim())) ? <CondicionesEntrega d={d} set={set} t={t} /> : null}
    {!legal ? <section><Campo label="Observaciones"><Area valor={d.notas} alCambiar={(notas) => set({ notas })} filas={2} /></Campo></section> : null}
    {(empresa!.firma || d.empresaSnap?.firma) && p?.firmas !== 'tercero' && !esFirmable(d) ? <section><Interruptor texto="Incluir mi firma" valor={!d.sinFirma} set={(v) => set({ sinFirma: !v })} /></section> : null}
    {!valor ? <details open={d.tipo === 'cotizacion'}><summary>{legal ? 'Editar el texto completo' : 'Más opciones'}</summary><div>
      {legal ? <><Campo label="Título"><Texto valor={d.titulo} alCambiar={(titulo) => set({ titulo })} /></Campo><Campo label="Texto" ayuda="“## ” inicia una cláusula y “- ” una viñeta. Lo que está entre {{llaves}} se reemplaza por los datos."><Area filas={22} valor={d.cuerpo} alCambiar={(cuerpo) => set({ cuerpo })} /></Campo></> : null}
      {d.tipo === 'cotizacion' ? <Interruptor texto="Portada premium" valor={d.portada} set={(portada) => set({ portada })} /> : null}
      {!legal ? <Interruptor texto="Mostrar fotos de los productos" valor={d.mostrarImagenes} set={(mostrarImagenes) => set({ mostrarImagenes })} /> : null}
      {pideCobro(d.tipo) && empresa!.cuentas?.length ? <Interruptor texto="Mostrar datos para el pago" valor={!d.ocultarPago} set={(v) => set({ ocultarPago: !v })} /> : null}
      {d.tipo === 'cotizacion' ? <Interruptor texto="Agregar fichas con foto grande" valor={d.fichas} set={(fichas) => set({ fichas })} /> : null}
      {d.tipo === 'factura' ? <Campo label="Orden de compra del cliente"><Texto valor={d.ordenCompra} alCambiar={(ordenCompra) => set({ ordenCompra })} /></Campo> : null}
      {d.tipo === 'factura' || nota ? <div className="rejilla tres">{RET.map(([tipo, l]) => <Campo key={tipo} label={l}><Numero valor={d.retenciones.find((r) => r.tipo === tipo)?.tarifa} alCambiar={(tarifa) => set({ retenciones: [...d.retenciones.filter((r) => r.tipo !== tipo), ...(tarifa ? [{ tipo, tarifa }] : [])] })} /></Campo>)}</div> : null}
    </div></details> : null}
  </div>
}
function CondicionesEntrega({ d, set, t }: { d: Documento; set: Poner; t?: Tercero }) {
  const { empresa, yo } = useDatos(), e = empresa!, lado = ladoEntrega(d), hay = filasEntrega(d).length > 0, [abierta, setAbierta] = useState(hay)
  const guardarBase = () => {
    // El lugar cambia con cada cliente; las demás condiciones se repiten.
    const { lugar: _, ...base } = d.entrega ?? {}
    guardar('empresas', { ...e, entregaBase: { ...e.entregaBase, [lado]: { ...e.entregaBase?.[lado], ...base } } }); aviso('Guardadas. Las próximas ' + (lado === 'compra' ? 'órdenes de compra' : 'cotizaciones') + ' las traerán listas.')
  }
  return <section><h2>Entrega e instalación</h2>
    {!abierta && !hay ? <div className="grupo-bot"><Boton onClick={() => { set({ entrega: entregaInicial(d, e, t) }); setAbierta(true) }}><Plus size={17} />Agregar condiciones</Boton></div> : <>
      <p className="tenue">Ajusta el texto a lo que acordaste. Lo que dejes vacío no sale en el documento.</p>
      <div className="rejilla">{camposEntrega(d).map((c) => <Campo key={c.k} label={c.label} ancho={c.largo}>{c.largo ? <Area valor={d.entrega?.[c.k]} alCambiar={(v) => set((x) => ({ entrega: { ...x.entrega, [c.k]: v } }))} filas={2} /> : <Texto valor={d.entrega?.[c.k]} alCambiar={(v) => set((x) => ({ entrega: { ...x.entrega, [c.k]: v } }))} placeholder={c.k === 'plazo' ? '30 días calendario desde el anticipo' : 'Dirección y ciudad'} />}</Campo>)}</div>
      <div className="grupo-bot">{hay && !yo ? <Boton onClick={guardarBase}>Usar siempre estas condiciones</Boton> : null}<Boton v="peligro" onClick={() => { set({ entrega: {} }); setAbierta(false) }}>Quitar</Boton></div></>}
  </section>
}

const Interruptor = ({ texto, valor, set }: { texto: string; valor?: boolean; set: (b: boolean) => void }) => <label className="check"><input type="checkbox" checked={!!valor} onChange={(x) => set(x.target.checked)} />{texto}</label>

function Lineas({ d, set }: { d: Documento; set: Poner }) {
  const { empresa, productos, yo } = useDatos(), e = empresa!, [ficha, setFicha] = useState<Producto>(), [elegir, setElegir] = useState(false)
  const compra = d.tipo === 'orden_compra', sinIva = e.responsableIva === 'no' && !compra, legal = d.tipo === 'legal', sinPrecio = d.tipo === 'remision' || (legal && preciosOcultos(d) && d.plantilla !== 'comodato')
  const agregar = (p: Producto) => set((d) => ({ lineas: [...d.lineas, { id: crypto.randomUUID(), productoId: p.id, codigo: p.codigo, nombre: p.nombre, detalle: detalleDe(p), unidad: p.unidad, cantidad: 1, precio: compra ? p.costo ?? 0 : p.precio, descuento: 0, iva: sinIva ? 'EXC' : p.iva, imagen: p.imagen, condicion: p.condicion, condicionNota: p.condicionNota }] }))
  const libre = () => set((d) => ({ lineas: [...d.lineas, { id: crypto.randomUUID(), nombre: '', unidad: 'Unidad', cantidad: 1, precio: 0, descuento: 0, iva: sinIva ? 'EXC' : 19 }] }))
  /** Suma o resta uno desde la lista. Si el producto ya está, cambia su cantidad y no repite el renglón. */
  const contar = (p: Producto, n: 1 | -1) => { const l = d.lineas.findLast((x) => x.productoId === p.id); if (!l) return n > 0 ? agregar(p) : undefined; if (l.cantidad + n > 0) cambiar(l.id, { cantidad: l.cantidad + n }); else set((d) => ({ lineas: d.lineas.filter((x) => x.id !== l.id) })) }
  const cambiar = (id: string, x: Partial<Linea>) => set((d) => ({ lineas: d.lineas.map((l) => (l.id === id ? { ...l, ...x } : l)) }))
  const T = totales(d.lineas, d.retenciones), pactado = valorNumero(d.campos?.valor), suma = Math.round(T.total)
  return <section><div className="saludo"><h2>Productos y servicios{d.lineas.length ? ` (${d.lineas.length})` : ''}</h2>{d.lineas.length && !(yo && !productos.length) ? <Boton onClick={() => setElegir(true)}><Plus size={18} />Agregar</Boton> : null}</div>
    {legal && !d.lineas.length ? <p className="tenue">Elige los productos de tu catálogo: salen en el documento con foto y características.</p> : null}
    {d.lineas.map((l, i) => <article className="linea" key={l.id}>
      <div className="linea-top">{d.mostrarImagenes ? <Foto chica valor={l.imagen ?? productos.find((p) => p.id === l.productoId)?.imagen} alCambiar={(imagen) => cambiar(l.id, { imagen: imagen ?? '' })} /> : null}<Texto aria-label={`Nombre del ítem ${i + 1}`} valor={l.nombre} alCambiar={(nombre) => cambiar(l.id, { nombre })} /><button type="button" className="icono" aria-label={`Quitar ${l.nombre}`} onClick={() => set({ lineas: d.lineas.filter((x) => x.id !== l.id) })}><Trash2 size={17} /></button></div>
      <div className="linea-num">
        <Campo label="Cantidad"><Numero valor={l.cantidad} alCambiar={(cantidad) => cambiar(l.id, { cantidad })} /></Campo>
        {!sinPrecio ? <><Campo label="Precio"><Numero prefijo="$" valor={l.precio} alCambiar={(precio) => cambiar(l.id, { precio })} /></Campo>
          <Campo label="Dto. %"><Numero valor={l.descuento} alCambiar={(x) => cambiar(l.id, { descuento: Math.min(x, 100) })} /></Campo>
          {!sinIva || l.iva !== 'EXC' ? <Campo label="IVA"><Elegir valor={String(l.iva)} alCambiar={(v) => cambiar(l.id, { iva: aIva(v) })} opciones={IVAS} /></Campo> : null}</> : null}
      </div>
      {l.unidad !== 'Servicio' ? <EstadoEquipo x={l} set={(c) => cambiar(l.id, c)} /> : null}
      {d.tipo === 'remision' ? <Campo label="Serie o lote (opcional)"><Texto valor={l.serie} alCambiar={(serie) => cambiar(l.id, { serie })} placeholder="Sepáralas con comas si son varias" /></Campo> : null}
      <details><summary>Descripción{!sinPrecio ? <b>{pesos(totalLinea(l).base)}</b> : null}</summary><Area valor={l.detalle} alCambiar={(detalle) => cambiar(l.id, { detalle })} /></details>
    </article>)}
    <div className="agregar-linea">{yo && !productos.length ? null : <Boton className="agregar-otro" onClick={() => setElegir(true)}><Plus size={20} />{d.lineas.length ? 'Agregar otro producto o servicio' : 'Agregar producto o servicio'}</Boton>}
      <button type="button" className="enlace" onClick={libre}><Plus size={15} />Escribir un ítem libre</button></div>
    {!sinPrecio ? <dl className="sumas"><div><dt>Subtotal</dt><dd>{pesos(T.subtotal)}</dd></div>{T.iva ? <div><dt>IVA</dt><dd>{pesos(T.iva)}</dd></div> : null}<div className="gran"><dt>Total</dt><dd>{pesos(T.total)}</dd></div>{T.retenido ? <div><dt>Neto con retenciones</dt><dd>{pesos(T.neto)}</dd></div> : null}</dl> : null}
    {legal && d.lineas.length && valorSumaProductos(d) && suma > 0 && pactado !== suma ? <p className="alerta">El valor del documento es {pesos(pactado)} y los productos suman {pesos(suma)}. <button type="button" className="enlace" onClick={() => set((x) => ({ campos: { ...x.campos, valor: String(suma) } }))}>Usar {pesos(suma)}</button></p> : null}
    {legal && d.lineas.length ? <><Interruptor texto="Mostrar fotos" valor={d.mostrarImagenes} set={(mostrarImagenes) => set({ mostrarImagenes })} /><Interruptor texto="Mostrar precios en la tabla" valor={!preciosOcultos(d)} set={(v) => set({ ocultarPrecios: !v })} /></> : null}
    {elegir ? <ElegirProductos productos={productos} lineas={d.lineas} precio={(p) => (sinPrecio ? '' : pesos(compra ? p.costo ?? 0 : p.precio))} contar={contar} crear={yo ? undefined : (q) => setFicha(productoNuevo(e.id, q))} cerrar={() => setElegir(false)} /> : null}
    {ficha ? <FichaProducto inicial={ficha} cerrar={() => setFicha(undefined)} alGuardar={agregar} /> : null}
  </section>
}
/** El catálogo con fotos: se agregan varios productos seguidos, sin salir de la lista. */
function ElegirProductos({ productos, lineas, precio, contar, crear, cerrar }: { productos: Producto[]; lineas: Linea[]; precio: (p: Producto) => string; contar: (p: Producto, n: 1 | -1) => void; crear?: (q: string) => void; cerrar: () => void }) {
  const [q, setQ] = useState(''), plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), partes = plano(q).split(/\s+/).filter(Boolean)
  const l = productos.filter((p) => { const t = plano([p.nombre, p.codigo, p.categoria, p.marca, p.modelo].join(' ')); return partes.every((x) => t.includes(x)) }).sort((a, b) => a.nombre.localeCompare(b.nombre))
  return <Modal grande titulo="Agregar productos" cerrar={cerrar} pie={<Boton v="primario" onClick={cerrar}>{lineas.length ? `Listo, ${lineas.length} ${lineas.length === 1 ? 'producto' : 'productos'}` : 'Cerrar'}</Boton>}><div className="form elegir-prod">
    <div className="busca-prod"><Texto type="search" aria-label="Buscar en el catálogo" placeholder="Buscar por nombre, marca o código" valor={q} alCambiar={setQ} />{crear ? <Boton onClick={() => crear(q.trim())}><Plus size={17} />{l.length ? 'Crear uno nuevo' : q.trim() ? `Crear “${q.trim()}”` : 'Crear uno nuevo'}</Boton> : null}</div>
    {l.length ? <ul className="filas">{l.map((p) => { const n = lineas.findLast((x) => x.productoId === p.id)?.cantidad ?? 0; return <li key={p.id} className={n ? 'puesto' : ''}><button type="button" onClick={() => contar(p, 1)} aria-label={`Agregar ${p.nombre}`}>{p.imagen ? <img src={p.imagen} alt="" loading="lazy" /> : <span className="sin-foto"><Package size={22} /></span>}<span className="f-prin libre"><b>{p.nombre}</b><small>{[precio(p), p.condicion === 'usado' ? 'Usado' : ''].filter(Boolean).join(' · ')}</small></span>{n ? null : <i className="mas-prod"><Plus size={20} /></i>}</button>
      {n ? <span className="cuenta-prod"><button type="button" aria-label={`Quitar uno de ${p.nombre}`} onClick={() => contar(p, -1)}>{n > 1 ? <Minus size={18} /> : <Trash2 size={17} />}</button><b aria-live="polite">{n}</b><button type="button" aria-label={`Sumar uno de ${p.nombre}`} onClick={() => contar(p, 1)}><Plus size={18} /></button></span> : null}</li> })}</ul>
      : <p className="vacio">{q ? 'No hay productos con ese nombre.' : 'Tu catálogo está vacío. Crea el primero.'}</p>}</div></Modal>
}
