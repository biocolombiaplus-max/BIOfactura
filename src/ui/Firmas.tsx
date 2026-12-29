/** Firmar con el dedo, y el paso a paso del contrato de una persona del equipo. */
import { useEffect, useRef, useState } from 'react'
import { Check, Eraser, MessageCircle, PenLine, Send } from 'lucide-react'
import type { Documento, Empresa, FirmaTrazo, Persona, Tercero } from '../domain/types'
import { enlaceWhatsapp } from '../domain/documentos'
import { empresaPublica } from '../domain/equipo'
import { ACEPTA, conTextoVigente, cuandoTexto, esFirmable, firmasValidas, huellaDe, textoAnterior, type Parte } from '../domain/firmas'
import { pendientes, variables } from '../domain/plantillas'
import { idTexto, nombreVisible } from '../domain/formato'
import { guardar, hayNube, leer, useDatos } from '../data/store'
import { terceroDePersona } from '../data/equipo'
import { aviso, Boton, ir, Modal } from './kit'

type Punto = [number, number]
const TINTA = '#1D2766'
function pintar(x: CanvasRenderingContext2D, trazos: Punto[][]) {
  x.lineCap = x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = x.fillStyle = TINTA
  for (const l of trazos) {
    x.beginPath()
    if (l.length < 3) { x.arc(l[0][0], l[0][1], 2, 0, 7); x.fill(); continue }
    x.moveTo(...l[0]); for (let i = 1; i < l.length - 1; i++) x.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2)
    x.lineTo(...l.at(-1)!); x.stroke()
  }
}
/** Recorta la firma y la deja sobre fondo transparente, para que salga limpia en el documento. */
function aImagen(trazos: Punto[][]) {
  const p = trazos.flat(), X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x0 = Math.min(...X) - 6, y0 = Math.min(...Y) - 6, w = Math.max(...X) - x0 + 6, h = Math.max(...Y) - y0 + 6, k = Math.min(3, 900 / w), c = document.createElement('canvas')
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k)
  const x = c.getContext('2d')!; x.scale(k, k); x.translate(-x0, -y0); pintar(x, trazos)
  return c.toDataURL('image/png')
}
const largo = (t: Punto[][]) => t.reduce((s, l) => s + l.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0), 0)
function Lienzo({ alCambiar }: { alCambiar: (img?: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), trazos = useRef<Punto[][]>([]), dedo = useRef<number>(undefined), [vacio, setVacio] = useState(true)
  const redibujar = () => { const c = ref.current!, k = devicePixelRatio || 1; c.width = c.clientWidth * k; c.height = c.clientHeight * k; const x = c.getContext('2d')!; x.scale(k, k); pintar(x, trazos.current) }
  useEffect(() => { const o = new ResizeObserver(redibujar); o.observe(ref.current!); return () => o.disconnect() }, [])
  const punto = (e: { clientX: number; clientY: number }): Punto => { const r = ref.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const fin = () => { if (dedo.current === undefined) return; dedo.current = undefined; alCambiar(largo(trazos.current) > 90 ? aImagen(trazos.current) : undefined) }
  return <div className="lienzo"><canvas ref={ref} aria-label="Espacio para firmar con el dedo" onPointerDown={(e) => { if (dedo.current !== undefined) return; e.preventDefault(); dedo.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); trazos.current.push([punto(e)]); setVacio(false); redibujar() }}
    onPointerMove={(e) => { if (dedo.current !== e.pointerId) return; const l = e.nativeEvent.getCoalescedEvents?.() ?? []; trazos.current.at(-1)!.push(...(l.length ? l : [e.nativeEvent]).map(punto)); redibujar() }} onPointerUp={fin} onPointerCancel={fin} />
    {vacio ? <span>Firma aquí con el dedo</span> : <button type="button" onClick={() => { trazos.current = []; setVacio(true); redibujar(); alCambiar(undefined) }}><Eraser size={16} />Borrar</button>}</div>
}
/** Para guardar la firma en Mi empresa o en Mi perfil sin escanearla. */
export function DibujarFirma({ alFirmar }: { alFirmar: (img: string) => void }) {
  const [ver, setVer] = useState(false), [img, setImg] = useState<string>()
  const cerrar = () => { setVer(false); setImg(undefined) }
  return <><Boton onClick={() => setVer(true)}><PenLine size={17} />Firmar con el dedo</Boton>{ver ? <Modal titulo="Tu firma" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" disabled={!img} onClick={() => { alFirmar(img!); cerrar() }}>Usar esta firma</Boton></>}><Lienzo alCambiar={setImg} /></Modal> : null}</>
}

function Firmar({ quien, nombre, documento, guardada, cerrar, listo }: { quien: Parte; nombre: string; documento: string; guardada?: string | null; cerrar: () => void; listo: (img: string) => Promise<void> }) {
  const [ok, setOk] = useState<string[]>([]), [img, setImg] = useState<string>(), [usar, setUsar] = useState(!!guardada), [ocupado, setOcupado] = useState(false), firma = usar ? guardada ?? undefined : img, falta = ACEPTA[quien].length - ok.length
  return <Modal grande titulo={quien === 'empresa' ? 'Firma de la empresa' : 'Firma del contrato'} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" disabled={ocupado} onClick={async () => { if (falta) return aviso('Marca todas las declaraciones para firmar.', true); if (!firma) return aviso('Falta tu firma.', true); setOcupado(true); try { await listo(firma) } catch (e) { aviso((e as Error).message, true); setOcupado(false) } }}><Check size={18} />Firmar contrato</Boton></>}><div className="form firmar">
    <p><b>{nombre}</b><br />{documento}</p>
    <fieldset className="declara"><legend>Al firmar declaro que:</legend>{ACEPTA[quien].map((t) => <label className="paso-ok" key={t}><input type="checkbox" checked={ok.includes(t)} onChange={() => setOk(ok.includes(t) ? ok.filter((x) => x !== t) : [...ok, t])} /><span>{t}</span></label>)}</fieldset>
    {usar ? <div className="firma-guardada"><img src={guardada!} alt="Tu firma guardada" /><button type="button" className="enlace" onClick={() => setUsar(false)}>Firmar con el dedo</button></div> : <><Lienzo alCambiar={setImg} />{guardada ? <button type="button" className="enlace" onClick={() => setUsar(true)}>Usar mi firma guardada</button> : null}</>}</div></Modal>
}

const DATO: Record<string, string> = { tercero_comparece: 'su nombre', tercero: 'su nombre', tercero_id: 'su cédula', tercero_ciudad: 'su ciudad', tercero_correo: 'su correo', tercero_telefono: 'su WhatsApp' }
/** Los datos de la persona como están hoy en su ficha. */
const alDia = (d: Documento, p?: Persona): Documento => { if (!p) return d; const id = terceroDePersona(p); return { ...d, terceroId: id, terceroSnap: leer().terceros.find((x) => x.id === id) } }

const Paso = ({ hecho, titulo, detalle }: { hecho: boolean; titulo: string; detalle: string }) => <li className={hecho ? 'si' : ''}><i>{hecho ? <Check size={15} /> : null}</i><span><b>{titulo}</b><small>{detalle}</small></span></li>
/** Primero firma la persona, en su app o en este celular. Al final firma la empresa y el contrato queda cerrado. */
export function FirmasContrato({ d, e, t, alCambiar }: { d: Documento; e: Empresa; t?: Tercero; alCambiar: (d: Documento) => void }) {
  const { yo, miembro, usuario, personas, empresa } = useDatos(), [firma, setFirma] = useState<Parte>(), [huella, setHuella] = useState(''), [seguro, setSeguro] = useState(false)
  useEffect(() => { let va = true; if (esFirmable(d)) void huellaDe(d, e, t).then((h) => { if (va) setHuella(h) }); return () => { va = false } }, [d, e, t])
  if (d.plantilla !== 'ops' || d.estado !== 'emitido') return null
  const p = yo ?? personas.find((x) => x.id === d.encargado || (x.terceroId && x.terceroId === d.terceroId)), nombre = t?.nombre ?? p?.nombre ?? '', corto = nombre.split(' ')[0]
  if (textoAnterior(d)) return yo || d.firmado ? null : <div className="bloque firma-dueno"><h2>Hay un texto nuevo para este contrato</h2><p>Agrega la autorización de imagen y voz, el uso en redes sin regalías, la confidencialidad con sanciones y la firma con el dedo. Conserva el número, los valores y las fechas. Si le escribiste cambios a mano, se reemplazan.</p>
    {seguro ? <div className="grupo-bot"><Boton v="primario" onClick={() => { const x = alDia(conTextoVigente(d), p), n = leer().apps.filter((a) => a.empresaId === d.empresaId).map((a) => a.nombre); alCambiar(guardar('documentos', { ...x, campos: { ...x.campos, ...(n.length ? { marcas: enLista(n) } : {}) } })); setSeguro(false); aviso('Contrato actualizado. Léelo antes de firmar.') }}>Sí, reemplazar</Boton><Boton onClick={() => setSeguro(false)}>No</Boton></div> : <Boton v="primario" onClick={() => setSeguro(true)}>Poner el texto nuevo</Boton>}</div>
  if (!huella) return null
  const v = firmasValidas(d, huella), suya = v.colaborador, mal = !!d.firmas?.colaborador && !suya, cambiado = !!d.encargado && p?.contrato?.id === d.id && p.contrato.huella !== huella
  const trazo = (quien: Parte, img: string, medio: FirmaTrazo['medio']): FirmaTrazo => ({ nombre: quien === 'empresa' ? e.representante || e.nombre : nombre, documento: quien === 'empresa' ? (e.cedulaRepresentante ? idTexto({ tipoId: '13', numeroId: e.cedulaRepresentante }) : idTexto(e)) : t ? idTexto(t) : '', trazo: img, cuando: new Date().toISOString(), huella, medio, ...(medio === 'cuenta' && usuario ? { cuenta: usuario } : {}), acepta: ACEPTA[quien] })
  const publico = { empresaSnap: empresaPublica(d.empresaSnap ?? empresa!) }
  const enviar = () => {
    guardar('personas', { ...p!, contrato: { id: d.id, huella } }); alCambiar(guardar('documentos', { ...d, ...publico, encargado: p!.id }))
    window.open(enlaceWhatsapp(p!.telefono, `Hola ${corto}. Tu contrato con *${nombreVisible(e)}* está listo para firmar.\n\nEntra a tu app, ábrelo desde Mi día, léelo completo y fírmalo con el dedo:\n${location.origin}\n\nSi tienes dudas, escríbeme antes de firmar.`), '_blank', 'noopener')
  }
  const listo = async (img: string) => {
    if (firma === 'colaborador') { alCambiar(guardar('documentos', { ...d, firmas: { colaborador: trazo('colaborador', img, yo ? 'cuenta' : 'presencial') } })); aviso(yo ? 'Contrato firmado. Ahora firma la empresa.' : `Listo la firma de ${corto}. Ahora firma tú.`) }
    else { alCambiar(guardar('documentos', { ...d, ...publico, ...(p ? { encargado: p.id } : {}), firmado: true, firmas: { ...d.firmas, empresa: trazo('empresa', img, hayNube ? 'cuenta' : 'presencial') } })); aviso('Contrato firmado por las dos partes') }
    setFirma(undefined)
  }
  const faltan = [...new Set(pendientes(d.cuerpo ?? '', variables(d, e, t)).map((k) => DATO[k] ?? (k.startsWith('empresa') ? 'los datos de Mi empresa' : 'un dato del contrato')))]
  const puede = !yo || !!miembro, enviado = !!d.encargado, conApp = hayNube && !!p?.uid && p.activo !== false
  return <div className="bloque firma-dueno"><h2>{d.firmado ? 'Contrato firmado' : 'Firmas'}</h2>
    <ol className="firmas-pasos"><Paso hecho={!!suya} titulo={yo ? 'Tu firma' : nombre} detalle={suya ? `Firmó el ${cuandoTexto(suya.cuando)}` : mal ? 'La firma ya no vale: el texto cambió' : enviado && !yo ? 'Enviado. Falta que firme' : 'Falta firmar'} /><Paso hecho={!!v.empresa} titulo={yo ? 'La empresa' : 'Tú, por la empresa'} detalle={v.empresa ? `Firmó el ${cuandoTexto(v.empresa.cuando)}` : 'Firma al final y el contrato queda cerrado'} /></ol>
    {d.firmado ? <p className="tenue">Ya no se puede cambiar. Descarga el PDF y guarda una copia.</p> : cambiado && !yo ? <p className="alerta">El texto no es el mismo que enviaste. No lo firmes: toca Editar, revísalo y envíalo otra vez.</p>
      : !suya && faltan.length ? yo ? <p className="alerta">Falta completar {enLista(faltan)}. Pídeselo a la empresa antes de firmar.</p> : <><p className="alerta">Antes de firmar falta {enLista(faltan)}.</p>{p ? <div className="grupo-bot"><Boton v="primario" onClick={() => ir('equipo/' + p.id)}>Completar su ficha</Boton><Boton onClick={() => { alCambiar(guardar('documentos', alDia(d, p))); aviso('Datos traídos de su ficha') }}>Ya los completé</Boton></div> : <p>Toca Editar para completarlo.</p>}</>
      : !suya ? yo ? puede ? <><p>Lee el contrato completo en la pestaña Documento. Si algo no es claro, pregunta antes de firmar.</p><Boton v="primario" onClick={() => setFirma('colaborador')}><PenLine size={17} />Firmar contrato</Boton></> : <p className="tenue">Solo se puede firmar con el usuario de {corto}, o desde tu administración con {corto} presente.</p>
        : <><div className="grupo-bot"><Boton v="primario" onClick={() => setFirma('colaborador')}><PenLine size={17} />{corto} firma en este celular</Boton>{conApp ? <Boton onClick={enviar}>{enviado ? <MessageCircle size={17} /> : <Send size={17} />}{enviado ? 'Recordarle por WhatsApp' : 'Enviarlo a su app'}</Boton> : null}</div>{conApp ? null : <p className="tenue">Para que firme desde su celular, primero crea su usuario y clave en Equipo.</p>}</>
      : yo ? <p className="tenue">Ya firmaste. Cuando firme la empresa puedes descargar tu copia.</p> : <Boton v="primario" onClick={() => setFirma('empresa')}><PenLine size={17} />Firmar por la empresa</Boton>}
    {firma ? <Firmar quien={firma} nombre={firma === 'empresa' ? e.representante || e.nombre : nombre} documento={trazo(firma, '', 'presencial').documento} guardada={firma === 'empresa' ? empresa?.firma : undefined} cerrar={() => setFirma(undefined)} listo={listo} /> : null}</div>
}
export const enLista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(l.at(-1)!) ? 'e' : 'y'} ${l.at(-1)}` : l[0])
