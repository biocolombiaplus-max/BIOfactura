/** Redes: calendario, producción guiada, guiones y marcas. Lo usa la persona del equipo; el dueño planea, ve y aprueba lo mismo. */
import { useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarPlus, Check, Copy, Download, ExternalLink, MessageCircle, Pencil, Plus, Share2, Sparkles, Trash2, Wand2 } from 'lucide-react'
import type { Actividad, AppPropia, Marketing, Red } from '../domain/types'
import { marcaDe } from '../domain/catalogoApps'
import { enlaceWhatsapp } from '../domain/documentos'
import { REDES } from '../domain/equipo'
import { fechaCorta, fechaLarga, hoy, numero, sumarDias, sumarMes } from '../domain/formato'
import { armar, ESTILOS, guionTexto, LLAMADO, temasDe } from '../domain/guiones'
import { cobertura, conRespuesta, DIAS, diaSemana, emparejar, esVideo, FORMATOS, leerRespuesta, lunesDe, nombreFormato, PASOS_DISENO, PASOS_VIDEO, planear, promptGuion, PROMPTS, promptVisual, ritmo } from '../domain/redes'
import { borrar, guardar, useDatos } from '../data/store'
import { logoUrl } from '../data/marcas'
import { colorApp, ElegirApp, FiltroApps, LogoApp } from './marca'
import { Teleprompter } from './Teleprompter'
import { Area, aviso, Boton, Campo, descargar, Elegir, Foto, ir, Modal, Numero, Texto } from './kit'

export const ESTADOS: Record<Actividad['clase'], [string, string, string][]> = {
  publicacion: [['idea', 'Por producir', 'gris'], ['diseno', 'En producción', 'gris'], ['revision', 'Por aprobar', 'ambar'], ['cambios', 'Con cambios', 'rojo'], ['aprobada', 'Lista para publicar', 'azul'], ['programada', 'Programada', 'azul'], ['publicada', 'Publicada', 'verde']],
  reunion: [['agendada', 'Agendada', 'azul'], ['realizada', 'Realizada', 'verde'], ['cancelada', 'Cancelada', 'rojo']],
  guion: [['borrador', 'Borrador', 'gris'], ['listo', 'Listo', 'verde']],
}
const POR_HACER = ['idea', 'diseno', 'cambios']
export const Sello = ({ a }: { a: Actividad }) => { const e = ESTADOS[a.clase].find((x) => x[0] === a.estado); return e ? <span className={'estado e-' + e[2]}>{e[1]}</span> : null }
export const actividadNueva = (empresaId: string, clase: Actividad['clase'], p: Partial<Actividad> = {}): Actividad => ({ id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', clase, titulo: '', fecha: hoy(), estado: ESTADOS[clase][0][0], ...(clase === 'publicacion' ? { redes: ['facebook', 'instagram'] as Red[], formato: 'reel', hora: '18:00' } : clase === 'reunion' ? { hora: '10:00', duracion: 45 } : { formato: 'reel' }), ...p })
const copiar = (t: string, ok: string) => navigator.clipboard.writeText(t).then(() => aviso(ok), () => aviso('No se pudo copiar. Selecciona el texto y cópialo.', true))
const abrir = (u: string) => window.open(u, '_blank', 'noopener')
const textoPublicacion = (a: Actividad) => [a.texto?.trim(), a.hashtags?.trim()].filter(Boolean).join('\n\n')
const fotoArchivo = async (a: Actividad) => new File([await (await fetch(a.imagen!)).blob()], `publicacion-${a.fecha}.jpg`, { type: 'image/jpeg' })

/** Prompt listo para usar: se copia y se abre la herramienta. Se puede ajustar antes, sin cambiar la plantilla. */
function Prompt({ titulo, ayuda, base, con }: { titulo: string; ayuda: string; base: string; con: [string, string][] }) {
  const [t, setT] = useState<string>(), v = t ?? base
  return <article className="prompt"><header><Wand2 size={19} /><div><h3>{titulo}</h3><p>{ayuda}</p></div></header>
    <details><summary>Ver o ajustar el prompt</summary><div><Area filas={10} valor={v} alCambiar={setT} />{t !== undefined && t !== base ? <button type="button" className="enlace" onClick={() => setT(undefined)}>Volver al original</button> : null}</div></details>
    <div className="grupo-bot"><Boton v="primario" onClick={() => void copiar(v, 'Prompt copiado')}><Copy size={17} />Copiar prompt</Boton>{con.map(([n, u]) => <Boton key={n} onClick={() => { void copiar(v, `Prompt copiado: pégalo en ${n}`); abrir(u) }}><ExternalLink size={16} />{n}</Boton>)}</div></article>
}
const TEXTO: [string, string][] = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']]
function Pegar({ usar, boton }: { usar: (t: string) => void; boton: string }) {
  const [t, setT] = useState(''), [falla, setFalla] = useState('')
  const ok = (x: string) => { try { usar(x); setT(''); setFalla('') } catch (e) { setFalla((e as Error).message) } }
  return <div className="pegar"><Campo label="Pega aquí la respuesta completa"><Area filas={3} valor={t} alCambiar={(x) => { setT(x); setFalla('') }} placeholder="La app la lee y acomoda cada parte en su lugar" /></Campo>{falla ? <p className="alerta" role="alert">{falla}</p> : null}<div><Boton v="primario" disabled={!t.trim()} onClick={() => ok(t)}><Sparkles size={17} />{boton}</Boton></div></div>
}

type Pestana = 'guion' | 'prompts' | 'publicar' | 'datos'
/** Publicación o guion. Abre en lo que toca hacer: producir, publicar o llenar los datos. */
function FichaPieza({ inicial, cerrar, abrirOtra }: { inicial: Actividad; cerrar: () => void; abrirOtra?: (a: Actividad) => void }) {
  const { apps, actividades, personas, yo } = useDatos(), [a, setA] = useState(inicial), [quitar, setQuitar] = useState(false), [editar, setEditar] = useState(false), [leer, setLeer] = useState(false)
  const pub = a.clase === 'publicacion', app = apps.find((x) => x.id === a.appId), esc = a.escenas ?? [], video = esVideo(a.formato), existe = actividades.some((x) => x.id === a.id), nombre = pub ? 'publicación' : 'guion'
  const [ver, setVer] = useState<Pestana>(!inicial.titulo ? 'datos' : ['aprobada', 'programada', 'publicada'].includes(inicial.estado) ? 'publicar' : 'guion')
  const set = (p: Partial<Actividad>) => setA((x) => ({ ...x, ...p }))
  const guarda = (p: Partial<Actividad> = {}, msg = 'Guardado') => {
    const x = { ...a, ...p }
    if (!x.titulo.trim()) { setVer('datos'); aviso('Escribe un título.', true); return false }
    if (pub && !x.redes?.length) { setVer('datos'); aviso('Elige al menos una red social.', true); return false }
    setA(guardar('actividades', x)); if (msg) aviso(msg); return true
  }
  // Marcar pasos o pegar una respuesta se guarda solo si la pieza ya existe.
  const suave = (p: Partial<Actividad>) => { set(p); if (existe) guardar('actividades', { ...a, ...p }) }
  const paso = (t: string) => suave({ hechos: a.hechos?.includes(t) ? a.hechos.filter((x) => x !== t) : [...(a.hechos ?? []), t], ...(a.estado === 'idea' ? { estado: 'diseno' } : {}) })
  const listas = video ? PASOS_VIDEO : PASOS_DISENO, total = listas.flatMap(([, l]) => l), van = total.filter((t) => a.hechos?.includes(t)).length
  const cambiar = (id: string, p: object) => set({ escenas: esc.map((x) => (x.id === id ? { ...x, ...p } : x)) })
  const compartir = async () => {
    const text = textoPublicacion(a); await navigator.clipboard.writeText(text).catch(() => undefined)
    const files = a.imagen ? [await fotoArchivo(a)] : undefined
    try { await navigator.share(files && navigator.canShare?.({ files }) ? { files, text } : { text }) } catch (e) { if ((e as Error).name !== 'AbortError') aviso('No se pudo compartir. El texto quedó copiado.', true) }
  }
  const revisa = !!(a.encargado || yo), dueno = !yo
  const sigue: [string, () => void] | undefined = !pub ? esc.length ? ['Llevar al calendario', () => { if (guarda({ estado: 'listo' }, 'Guion listo')) abrirOtra?.(actividadNueva(a.empresaId, 'publicacion', { titulo: a.titulo, texto: a.texto, hashtags: a.hashtags, formato: a.formato, appId: a.appId, escenas: esc, tema: a.tema, estilo: a.estilo, promptImagen: a.promptImagen, promptVideo: a.promptVideo, guionId: a.id, encargado: a.encargado })) }] : undefined
    : !a.titulo.trim() ? undefined : POR_HACER.includes(a.estado) ? (revisa && !dueno ? ['Enviar a aprobación', () => { if (guarda({ estado: 'revision', comentario: '' }, 'Enviada para aprobación')) cerrar() }] : ['Está lista', () => { if (guarda({ estado: 'aprobada' }, 'Lista para publicar')) setVer('publicar') }])
    : a.estado === 'revision' ? (dueno ? ['Aprobar', () => { if (guarda({ estado: 'aprobada', comentario: '' }, 'Publicación aprobada')) cerrar() }] : undefined)
    : a.estado === 'aprobada' ? ['Ya quedó programada', () => { if (guarda({ estado: 'programada' }, 'Marcada como programada')) cerrar() }] : a.estado === 'programada' ? ['Ya se publicó', () => void guarda({ estado: 'publicada' }, 'Publicada. Mañana anota los resultados.')] : undefined
  const tabs: [Pestana, string][] = [['guion', video ? 'Guion' : 'Diseño'], ['prompts', 'Prompts'], ...(pub ? [['publicar', 'Publicar'] as [Pestana, string]] : []), ['datos', 'Datos']]
  return <Modal grande titulo={existe ? a.titulo || nombre : pub ? 'Nueva publicación' : 'Nuevo guion'} cerrar={cerrar} pie={quitar ? <><span className="crece">¿Eliminar? No se puede deshacer.</span><Boton onClick={() => setQuitar(false)}>No</Boton><Boton v="primario" onClick={() => { borrar('actividades', a.id); cerrar() }}>Eliminar</Boton></> : <>{existe ? <button type="button" className="icono izq" aria-label={`Eliminar ${nombre}`} onClick={() => setQuitar(true)}><Trash2 size={19} /></button> : null}<Boton v={sigue ? 'normal' : 'primario'} onClick={() => { if (guarda()) cerrar() }}>Guardar</Boton>{sigue ? <Boton v="primario" onClick={sigue[1]}>{sigue[0]}</Boton> : null}</>}>
    <div className="form pieza" style={app ? colorApp(app) : undefined}>
      <div className="pieza-cab"><LogoApp a={app} t={38} /><p><b>{[app?.nombre, nombreFormato(a.formato)].filter(Boolean).join(' · ')}</b><small>{pub ? `${DIAS[diaSemana(a.fecha) - 1]} ${fechaLarga(a.fecha).replace(/ de \d{4}$/, '')}, ${a.hora}` : a.tema}</small></p><Sello a={a} /></div>
      <div className="tabs" role="group" aria-label="Secciones">{tabs.map(([k, t]) => <button type="button" key={k} aria-pressed={ver === k} onClick={() => setVer(k)}>{t}</button>)}</div>
      {a.comentario && a.estado === 'cambios' ? <p className="alerta"><b>Cambios pedidos:</b> {a.comentario}</p> : null}
      {pub && dueno && a.estado === 'revision' ? <section className="bloque"><h2>¿Apruebas esta publicación?</h2>{a.material ? <p><a href={a.material} target="_blank" rel="noopener noreferrer">Ver el video o diseño</a></p> : <p className="tenue">No trae enlace al video o diseño.</p>}<Campo label="Qué debe cambiar"><Area filas={2} valor={a.comentario} alCambiar={(comentario) => set({ comentario })} /></Campo><div><Boton onClick={() => { if (!a.comentario?.trim()) return aviso('Escribe qué debe cambiar.', true); if (guarda({ estado: 'cambios' }, 'Cambios pedidos')) cerrar() }}>Pedir cambios</Boton></div></section> : null}
      {ver === 'guion' ? <>
        {!esc.length ? <section className="vacio"><p>{a.titulo ? 'Todavía no tiene guion.' : 'Elige la app y el tema en Datos.'}</p><Boton v="primario" onClick={() => setVer(a.titulo ? 'prompts' : 'datos')}>{a.titulo ? 'Crearlo con IA' : 'Ir a Datos'}</Boton></section> : editar ? <>
          {esc.map((x, i) => <article className="linea" key={x.id}><div className="linea-top"><b className="crece">{video ? 'Escena' : 'Imagen'} {i + 1}</b><button type="button" className="icono" aria-label={`Quitar ${i + 1}`} onClick={() => set({ escenas: esc.filter((y) => y.id !== x.id) })}><Trash2 size={16} /></button></div>
            <Campo label="Qué se ve"><Area filas={1} valor={x.visual} alCambiar={(visual) => cambiar(x.id, { visual })} /></Campo><Campo label={video ? 'Cómo grabarlo' : 'Cómo diseñarlo'}><Area filas={1} valor={x.toma} alCambiar={(toma) => cambiar(x.id, { toma })} /></Campo><Campo label={video ? 'Qué se dice' : 'Qué se escribe'}><Area filas={1} valor={x.voz} alCambiar={(voz) => cambiar(x.id, { voz })} /></Campo><Campo label="Texto grande en pantalla"><Texto valor={x.pantalla} alCambiar={(pantalla) => cambiar(x.id, { pantalla })} /></Campo></article>)}
          <div className="grupo-bot"><Boton onClick={() => set({ escenas: [...esc, { id: crypto.randomUUID(), visual: '', voz: '' }] })}><Plus size={17} />Agregar {video ? 'escena' : 'imagen'}</Boton><Boton v="primario" onClick={() => { setEditar(false); suave({}) }}><Check size={17} />Terminar de editar</Boton></div>
        </> : <>
          <div className="grupo-bot">{video ? <Boton v="primario" onClick={() => setLeer(true)}>Abrir teleprompter</Boton> : null}<Boton onClick={() => void copiar(guionTexto(a.titulo, esc), 'Guion copiado')}><Copy size={17} />Copiar</Boton><Boton onClick={() => setEditar(true)}><Pencil size={16} />Editar</Boton></div>
          <ol className="escenas">{esc.map((x, i) => <li key={x.id}><span className="esc-n">{i + 1}{x.segundos ? <small>{x.segundos} s</small> : null}</span><div><blockquote>{x.voz}</blockquote>{x.pantalla ? <p className="esc-pantalla">{x.pantalla}</p> : null}<p><b>Se ve:</b> {x.visual}</p>{x.toma ? <p><b>{video ? 'Cómo grabarlo' : 'Cómo diseñarlo'}:</b> {x.toma}</p> : null}</div></li>)}</ol></>}
        {esc.length && !editar ? <section className="guia"><h2>Paso a paso <span className="tenue">{van} de {total.length}</span></h2><div className="avance" aria-hidden="true"><i style={{ width: van / total.length * 100 + '%' }} /></div>{listas.map(([t, l]) => <details key={t} open={l.some((x) => !a.hechos?.includes(x)) && listas.find(([, y]) => y.some((x) => !a.hechos?.includes(x)))?.[0] === t}><summary>{t} <span className="tenue">{l.filter((x) => a.hechos?.includes(x)).length} de {l.length}</span></summary><div>{l.map((x) => <label className="paso-ok" key={x}><input type="checkbox" checked={!!a.hechos?.includes(x)} onChange={() => paso(x)} /><span>{x}</span></label>)}</div></details>)}
          {pub ? <Campo label={`Enlace del ${video ? 'video' : 'diseño'} terminado`} ayuda="Súbelo a Drive y pega aquí el enlace, para que lo revisen."><Texto type="url" valor={a.material} alCambiar={(material) => set({ material })} placeholder="https://drive.google.com/…" /></Campo> : null}</section> : null}
      </> : ver === 'prompts' ? <>
        <Prompt titulo="Guion completo" ayuda="Trae escenas, tomas, texto y hashtags hechos a la medida de la marca." base={promptGuion([a], app)} con={TEXTO} />
        <Pegar boton="Usar este guion" usar={(t) => { const r = leerRespuesta(t)[0]; suave({ ...conRespuesta(a, r) }); setVer('guion'); aviso('Guion listo. Léelo antes de grabar.') }} />
        <Prompt titulo={a.formato === 'reel' || a.formato === 'video' ? 'Portada' : 'Imagen'} ayuda="Agrega después el logo original de la marca." base={promptVisual('imagen', a, app)} con={TEXTO} />
        {video ? <Prompt titulo="Toma de apoyo en video" ayuda="Un clip corto hecho con IA, para acompañar lo que grabas." base={promptVisual('video', a, app)} con={[['Gemini', 'https://gemini.google.com/app']]} /> : null}
      </> : ver === 'publicar' ? <>
        <Campo label="Texto de la publicación" ayuda={`${numero((a.texto ?? '').length)} de 2.200 caracteres`}><Area filas={6} valor={a.texto} alCambiar={(texto) => set({ texto })} /></Campo>
        <Campo label="Hashtags"><Texto valor={a.hashtags} alCambiar={(hashtags) => set({ hashtags })} /></Campo>
        <div className="foto-pub"><Foto chica valor={a.imagen} alCambiar={(imagen) => set({ imagen })} /><p className="tenue">Imagen o portada. El video súbelo directo desde tu celular.</p></div>
        <section className="bloque"><h2>Programar en 3 pasos</h2><ol className="pasos"><li>Toca una red. El texto queda copiado.</li><li>Sube el video o la imagen y pega el texto.</li><li>Elige “Programar” para el {fechaLarga(a.fecha)} a las {a.hora}, y vuelve a marcarla.</li></ol>
          <div className="grupo-bot">{a.redes?.some((r) => r !== 'tiktok') ? <Boton v="primario" onClick={() => { void copiar(textoPublicacion(a), 'Texto copiado: pégalo en Meta'); abrir('https://business.facebook.com/latest/composer') }}>Facebook e Instagram</Boton> : null}{a.redes?.includes('tiktok') ? <Boton v="primario" onClick={() => { void copiar(textoPublicacion(a), 'Texto copiado: pégalo en TikTok'); abrir('https://www.tiktok.com/tiktokstudio/upload') }}>TikTok</Boton> : null}
            {'share' in navigator ? <Boton onClick={() => void compartir()}><Share2 size={17} />Compartir</Boton> : null}<Boton onClick={() => void copiar(textoPublicacion(a), 'Texto copiado')}><Copy size={17} />Copiar texto</Boton>{a.imagen ? <Boton onClick={async () => descargar(await fotoArchivo(a), `publicacion-${a.fecha}.jpg`)}><Download size={17} />Imagen</Boton> : null}</div></section>
        {a.estado === 'publicada' ? <section><h2>Resultados</h2><div className="rejilla"><Campo label="Personas alcanzadas"><Numero valor={a.alcance} alCambiar={(alcance) => set({ alcance })} /></Campo><Campo label="Me gusta, comentarios y compartidos"><Numero valor={a.interacciones} alCambiar={(interacciones) => set({ interacciones })} /></Campo><Campo label="Enlace de la publicación" ancho><Texto type="url" valor={a.enlace} alCambiar={(enlace) => set({ enlace })} /></Campo></div></section> : null}
      </> : <Datos a={a} set={set} alArmar={() => setVer('guion')} personas={dueno ? personas.filter((p) => !p.fin).map((p) => [p.id, p.nombre]) : []} />}
    </div>{leer ? <Teleprompter escenas={esc} cerrar={() => setLeer(false)} /> : null}
  </Modal>
}
function Datos({ a, set, alArmar, personas }: { a: Actividad; set: (p: Partial<Actividad>) => void; alArmar: () => void; personas: [string, string][] }) {
  const { apps } = useDatos(), pub = a.clase === 'publicacion', app = apps.find((x) => x.id === a.appId), temas = temasDe(app), [tema, setTema] = useState(temas.some((t) => t.t === a.tema) ? a.tema! : a.tema ? '*' : temas[0].t), [estilo, setEstilo] = useState(a.estilo ?? ESTILOS[0].id), [otro, setOtro] = useState({ t: a.tema ?? '', dolor: '', logro: '' }), [seguro, setSeguro] = useState(false)
  const hacer = () => {
    const t = tema === '*' ? { ...otro, pantalla: '' } : temas.find((x) => x.t === tema) ?? temas[0]
    if (!t.t.trim() || !t.dolor.trim() || !t.logro.trim()) return aviso('Completa el tema, el problema y lo que logra.', true)
    if (a.escenas?.length && !seguro) { setSeguro(true); return aviso('Ya hay un guion. Toca otra vez para reemplazarlo.', true) }
    set({ ...armar(estilo, t, app), tema: t.t, estilo, hechos: [], ia: false }); aviso('Guion armado'); alArmar()
  }
  return <>
    {apps.length ? <Campo label="App o marca"><Elegir valor={a.appId} alCambiar={(appId) => { set({ appId: appId || undefined }); setTema(temasDe(apps.find((x) => x.id === appId))[0].t) }} opciones={[['', 'General'], ...apps.map((x) => [x.id, x.nombre] as [string, string])]} /></Campo> : null}
    <section className="bloque"><h2>Armar el guion</h2><div className="rejilla"><Campo label="Tema"><Elegir valor={tema} alCambiar={setTema} opciones={[...temas.map((t) => [t.t, t.t] as [string, string]), ['*', 'Otro tema']]} /></Campo><Campo label="Estilo" ayuda={ESTILOS.find((e) => e.id === estilo)?.objetivo}><Elegir valor={estilo} alCambiar={setEstilo} opciones={ESTILOS.map((e) => [e.id, `${e.nombre} (${nombreFormato(e.formato).toLowerCase()})`])} /></Campo></div>
      {tema === '*' ? <><Campo label="Cuál tema"><Texto valor={otro.t} alCambiar={(t) => { setOtro({ ...otro, t }); set({ tema: t }) }} placeholder="Cobro por WhatsApp" /></Campo><Campo label="Qué le toca hacer hoy al cliente"><Texto valor={otro.dolor} alCambiar={(dolor) => setOtro({ ...otro, dolor })} placeholder="cobrar las mensualidades por chat" /></Campo><Campo label="Qué puede hacer con la solución"><Texto valor={otro.logro} alCambiar={(logro) => setOtro({ ...otro, logro })} placeholder="ver cada pago desde el celular" /></Campo></> : null}
      <div><Boton v="primario" onClick={hacer}><Sparkles size={17} />{seguro ? 'Sí, reemplazar el guion' : 'Armar guion'}</Boton></div></section>
    <Campo label="Título interno"><Texto valor={a.titulo} alCambiar={(titulo) => set({ titulo })} /></Campo>
    {pub ? <fieldset className="redes"><legend>Publicar en</legend>{Object.entries(REDES).map(([k, t]) => <label key={k} className={'red r-' + k + (a.redes?.includes(k as Red) ? ' si' : '')}><input type="checkbox" checked={!!a.redes?.includes(k as Red)} onChange={(e) => set({ redes: e.target.checked ? [...(a.redes ?? []), k as Red] : a.redes?.filter((r) => r !== k) })} />{t}</label>)}</fieldset> : null}
    <div className="rejilla"><Campo label="Formato"><Elegir valor={a.formato} alCambiar={(formato) => set({ formato })} opciones={FORMATOS} /></Campo>{pub ? <><Campo label="Fecha"><Texto type="date" valor={a.fecha} alCambiar={(fecha) => fecha && set({ fecha })} /></Campo><Campo label="Hora"><Texto type="time" valor={a.hora} alCambiar={(hora) => set({ hora })} /></Campo></> : null}
      <Campo label="Estado"><Elegir valor={a.estado} alCambiar={(estado) => set({ estado })} opciones={ESTADOS[a.clase].map(([k, t]) => [k, t])} /></Campo>{personas.length ? <Campo label="Quién lo hace"><Elegir valor={a.encargado ?? ''} alCambiar={(encargado) => set({ encargado: encargado || undefined })} opciones={[['', 'Yo'], ...personas]} /></Campo> : null}</div></>
}

function FichaReunion({ inicial, cerrar }: { inicial: Actividad; cerrar: () => void }) {
  const { apps, clientesApp, actividades } = useDatos(), [a, setA] = useState(inicial), [quitar, setQuitar] = useState(false), existe = actividades.some((x) => x.id === a.id), cliente = clientesApp.find((c) => c.id === a.clienteId)
  const set = (p: Partial<Actividad>) => setA((x) => ({ ...x, ...p }))
  const guarda = (p: Partial<Actividad> = {}, msg = 'Guardado') => { const x = { ...a, ...p }; if (!x.titulo.trim()) { aviso('Escribe el tema.', true); return false } setA(guardar('actividades', x)); aviso(msg); return true }
  const app = apps.length ? <Campo label="App o marca"><Elegir valor={a.appId} alCambiar={(appId) => set({ appId })} opciones={[['', 'General'], ...apps.map((x) => [x.id, x.nombre] as [string, string])]} /></Campo> : null
  const fecha = <><Campo label="Fecha"><Texto type="date" valor={a.fecha} alCambiar={(f) => f && set({ fecha: f })} /></Campo><Campo label="Hora"><Texto type="time" valor={a.hora} alCambiar={(hora) => set({ hora })} /></Campo></>
  const estado = <Campo label="Estado"><Elegir valor={a.estado} alCambiar={(x) => set({ estado: x })} opciones={ESTADOS.reunion.map(([k, t]) => [k, t])} /></Campo>
  return <Modal grande titulo={existe ? a.titulo : 'Nueva reunión'} cerrar={cerrar} pie={quitar ? <><span className="crece">¿Eliminar? No se puede deshacer.</span><Boton onClick={() => setQuitar(false)}>No</Boton><Boton v="primario" onClick={() => { borrar('actividades', a.id); cerrar() }}>Eliminar</Boton></> : <>{existe ? <Boton v="peligro" className="izq" onClick={() => setQuitar(true)}><Trash2 size={16} />Eliminar</Boton> : null}<Boton onClick={cerrar}>Cerrar</Boton><Boton v="primario" onClick={() => { if (guarda()) cerrar() }}>Guardar</Boton></>}>
    <div className="form">
        <Campo label="Tema"><Texto valor={a.titulo} alCambiar={(titulo) => set({ titulo })} list="temas" autoFocus placeholder="Capacitación inicial" /></Campo><datalist id="temas">{['Presentación de la app', 'Capacitación inicial', 'Capacitación de refuerzo', 'Seguimiento', 'Renovación'].map((x) => <option key={x} value={x} />)}</datalist>
        <div className="rejilla"><Campo label="Cliente"><Elegir valor={a.clienteId} alCambiar={(clienteId) => set({ clienteId })} opciones={[['', 'Sin cliente'], ...clientesApp.map((c) => [c.id, c.nombre] as [string, string])]} /></Campo>{app}{fecha}<Campo label="Duración en minutos"><Numero valor={a.duracion} alCambiar={(duracion) => set({ duracion })} /></Campo>{estado}</div>
        <Campo label="Enlace de la videollamada o lugar"><Texto valor={a.enlace} alCambiar={(enlace) => set({ enlace })} placeholder="https://meet.google.com/…" /></Campo>
        <Campo label="Notas y compromisos"><Area valor={a.texto} alCambiar={(texto) => set({ texto })} /></Campo>
        <div className="grupo-bot"><Boton onClick={() => { if (guarda()) abrir(enlaceCalendario(a, cliente?.correo)) }}><CalendarPlus size={17} />Google Calendar</Boton><Boton onClick={() => { if (guarda()) abrir(enlaceWhatsapp(cliente?.telefono, `Hola${cliente?.contacto ? ' ' + cliente.contacto : ''}. Confirmamos la reunión “${a.titulo}” para el ${fechaLarga(a.fecha)} a las ${a.hora}.${a.enlace ? `\nEnlace: ${a.enlace}` : ''}\nQuedo atenta a tu confirmación.`)) }}><MessageCircle size={17} />Invitar por WhatsApp</Boton>
          {a.estado === 'agendada' ? <Boton onClick={() => void guarda({ estado: 'realizada' }, 'Reunión realizada')}><Check size={17} />Ya se hizo</Boton> : null}</div>
    </div>
  </Modal>
}
export const FichaActividad = (p: { inicial: Actividad; cerrar: () => void; abrirOtra?: (a: Actividad) => void }) => (p.inicial.clase === 'reunion' ? <FichaReunion {...p} /> : <FichaPieza {...p} />)
const enlaceCalendario = (a: Actividad, correo?: string) => {
  const ini = new Date(`${a.fecha}T${a.hora || '08:00'}:00`), z = (d: Date) => d.toLocaleString('sv').replace(/[-:]/g, '').replace(' ', 'T'), fin = new Date(+ini + (a.duracion || 45) * 6e4)
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: a.titulo, dates: `${z(ini)}/${z(fin)}`, ctz: 'America/Bogota', details: a.texto ?? '', location: a.enlace ?? '', ...(correo ? { add: correo } : {}) })
}

/** Une la ficha con la lista: abrir, crear y pasar de un guion a su publicación. */
export function useFicha() {
  const [a, set] = useState<Actividad>()
  return { abrir: set, ficha: a ? <FichaActividad key={a.id} inicial={a} cerrar={() => set(undefined)} abrirOtra={set} /> : null }
}


/** Llena el calendario de las marcas elegidas, con guiones y textos listos. */
function PlanAutomatico({ cerrar }: { cerrar: () => void }) {
  const { apps, actividades, empresa, personas, yo } = useDatos(), equipo = personas.filter((p) => !p.fin), f = hoy(), marcadas = apps.filter((a) => a.redes?.activa)
  const [ids, setIds] = useState<string[]>((marcadas.length ? marcadas : apps.slice(0, 2)).map((a) => a.id)), [desde, setDesde] = useState(sumarDias(f, 1)), [semanas, setSemanas] = useState('2'), [quien, setQuien] = useState(yo?.id ?? equipo[0]?.id ?? ''), [hecho, setHecho] = useState<Actividad[]>()
  const l = planear({ apps: apps.filter((a) => ids.includes(a.id)), todas: apps, actividades, desde: desde < f ? f : desde, semanas: Number(semanas), empresaId: empresa!.id, encargado: quien || undefined, ahora: new Date().toISOString() })
  const videos = l.filter((a) => esVideo(a.formato)).length, porSemana = Math.round(videos / Number(semanas))
  if (hecho) return <Modal titulo="Tu calendario está listo" cerrar={cerrar} pie={<Boton v="primario" onClick={cerrar}>Ver el calendario</Boton>}><div className="form"><p className="al-dia"><Check size={20} />{hecho.length} publicaciones creadas, cada una con guion, texto y hashtags.</p><p>Ya se pueden producir. Si quieres guiones más a la medida, usa <b>Mejorar con IA</b> en el calendario.</p></div></Modal>
  return <Modal grande titulo="Plan automático" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" disabled={!l.length} onClick={() => { l.forEach((a) => guardar('actividades', a)); setHecho(l) }}><Sparkles size={17} />Crear {l.length} publicaciones</Boton></>}><div className="form">
    <ElegirApp titulo="¿De cuáles apps?" varios={ids} alCambiar={(id) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} />
    <div className="rejilla"><Campo label="Empieza"><Texto type="date" min={f} valor={desde} alCambiar={(d) => d && setDesde(d)} /></Campo><Campo label="Cuánto tiempo"><Elegir valor={semanas} alCambiar={setSemanas} opciones={[['1', '1 semana'], ['2', '2 semanas'], ['4', '4 semanas']]} /></Campo>{yo || !equipo.length ? null : <Campo label="Quién lo produce"><Elegir valor={quien} alCambiar={setQuien} opciones={[['', 'Yo'], ...equipo.map((p) => [p.id, p.nombre] as [string, string])]} /></Campo>}</div>
    {l.length ? <dl className="cifras tres"><div><dt>Publicaciones</dt><dd>{l.length}</dd></div><div><dt>Videos</dt><dd>{videos}</dd></div><div><dt>Diseños</dt><dd>{l.length - videos}</dd></div></dl> : <p className="vacio">{ids.length ? 'Esas apps ya tienen contenido todos sus días.' : 'Elige al menos una app.'}</p>}
    {porSemana > 6 ? <p className="alerta">Son unos {porSemana} videos por semana. Para una sola persona que está empezando, es mejor elegir una o dos apps.</p> : null}
    <p className="tenue">Los días y la hora de cada app se cambian en Marcas. No se toca lo que ya está en el calendario.</p></div></Modal>
}
/** Un prompt para varias publicaciones de una marca, y su respuesta repartida en el calendario. */
function MejorarIA({ cerrar, inicial }: { cerrar: () => void; inicial?: string }) {
  const { apps, actividades } = useDatos(), f = hoy(), libres = (id: string) => actividades.filter((a) => a.clase === 'publicacion' && a.appId === id && POR_HACER.includes(a.estado) && !a.ia && !a.hechos?.length && a.fecha >= f).sort((x, y) => x.fecha.localeCompare(y.fecha)).slice(0, 6), con = apps.filter((a) => libres(a.id).length)
  const [id, setId] = useState(con.find((a) => a.id === inicial)?.id ?? con[0]?.id ?? ''), a = apps.find((x) => x.id === id), l = libres(id)
  return <Modal grande titulo="Mejorar con IA" cerrar={cerrar} pie={<Boton onClick={cerrar}>Cerrar</Boton>}><div className="form">{!con.length ? <p className="vacio">No hay publicaciones por mejorar. Crea primero el plan automático.</p> : <>
    <Campo label="App"><Elegir valor={id} alCambiar={setId} opciones={con.map((x) => [x.id, `${x.nombre} (${libres(x.id).length})`])} /></Campo>
    {l.length ? <><ul className="lista-plan">{l.map((x) => <li key={x.id}><b>{fechaCorta(x.fecha).replace(/ \d{4}$/, '')}</b> {x.tema || x.titulo} <span className="tenue">{nombreFormato(x.formato)}</span></li>)}</ul>
      <Prompt key={id + l[0].id} titulo={`Guiones de ${a?.nombre}`} ayuda={`Un solo prompt para ${l.length === 1 ? 'esta publicación' : `estas ${l.length} publicaciones`}.`} base={promptGuion(l, a)} con={TEXTO} />
      <Pegar boton="Repartir en el calendario" usar={(t) => { const r = emparejar(l, leerRespuesta(t)); r.forEach((x) => guardar('actividades', x)); aviso(r.length === 1 ? '1 guion actualizado' : `${r.length} guiones actualizados`) }} /></> : <p className="al-dia"><Check size={20} />Los guiones de esta app ya están mejorados.</p>}</>}</div></Modal>
}

const redCorta = (a: Actividad) => a.redes?.map((r) => ({ facebook: 'FB', instagram: 'IG', tiktok: 'TT' })[r]).join(' ')
export function Calendario({ de }: { de?: string }) {
  const { empresa, actividades, apps } = useDatos(), f0 = hoy(), [vista, setVista] = useState<'semana' | 'mes'>('semana'), [dia, setDia] = useState(f0), [red, setRed] = useState(''), [app, setApp] = useState(''), { abrir: ver, ficha } = useFicha(), [plan, setPlan] = useState(false), [ia, setIa] = useState(false), [sobre, setSobre] = useState('')
  const todas = actividades.filter((a) => a.clase === 'publicacion' && (!de || a.encargado === de)), pubs = todas.filter((a) => (!red || a.redes?.includes(red as Red)) && (!app || a.appId === app)).sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
  const mes = dia.slice(0, 8) + '01', sem = vista === 'semana', ini = lunesDe(sem ? dia : mes), finMes = sumarDias(sumarMes(mes), -1), n = sem ? 7 : Math.ceil((diaSemana(mes) - 1 + Number(finMes.slice(8))) / 7) * 7, desde = sem ? ini : mes, hasta = sem ? sumarDias(ini, 6) : finMes
  const rango = pubs.filter((a) => a.fecha >= desde && a.fecha <= hasta), hechas = rango.filter((a) => a.estado === 'publicada'), mejores = pubs.filter((a) => a.estado === 'publicada' && a.alcance && a.interacciones).sort((a, b) => b.interacciones! / b.alcance! - a.interacciones! / a.alcance!).slice(0, 3)
  const nueva = (fecha: string) => ver(actividadNueva(empresa!.id, 'publicacion', { fecha, appId: app || undefined, encargado: de, ...(red ? { redes: [red as Red] } : {}) }))
  const mover = (a: Actividad, fecha: string) => { if (a.fecha !== fecha) { guardar('actividades', { ...a, fecha }); aviso(`Movida al ${fechaLarga(fecha)}`) } }
  const parecida = (a: Actividad) => { const x = apps.find((y) => y.id === a.appId), ocupados = new Set(todas.filter((y) => y.appId === a.appId).map((y) => y.fecha)), libre = Array.from({ length: 60 }, (_, i) => sumarDias(f0, i + 1)).find((d) => !ocupados.has(d) && (!x || ritmo(x, apps.indexOf(x)).dias.includes(diaSemana(d)))) ?? sumarDias(f0, 7); ver({ ...a, id: crypto.randomUUID(), creado: new Date().toISOString(), actualizado: '', titulo: `${a.titulo} (nueva versión)`, fecha: libre, estado: 'idea', alcance: undefined, interacciones: undefined, enlace: undefined, material: undefined, comentario: undefined, hechos: [], ia: false, orden: undefined }) }
  const activas = apps.map((a, i) => ({ a, i })).filter(({ a }) => (a.redes?.activa || todas.some((x) => x.appId === a.id && x.fecha >= sumarDias(ini, -7))) && (!app || a.id === app)), saltar = (k: number) => setDia(sem ? sumarDias(dia, 7 * k) : sumarMes(mes, k))
  return <div className="calendario">
    <div className="grupo-bot"><Boton v="primario" disabled={!apps.length} onClick={() => setPlan(true)}><Sparkles size={17} />Plan automático</Boton><Boton onClick={() => nueva(dia < f0 ? f0 : dia)}><Plus size={17} />Una publicación</Boton><Boton onClick={() => setIa(true)}><Wand2 size={17} />Mejorar con IA</Boton></div>
    <FiltroApps valor={app} alCambiar={setApp} />
    <div className="cal-barra"><div className="cal-mes"><button className="icono" aria-label={sem ? 'Semana anterior' : 'Mes anterior'} onClick={() => saltar(-1)}><ChevronLeft size={20} /></button><h2>{sem ? `${fechaCorta(ini).replace(/ \d{4}$/, '')} al ${fechaCorta(hasta).replace(/ \d{4}$/, '')}` : fechaLarga(mes).replace(/^1 de /, '')}</h2><button className="icono" aria-label={sem ? 'Semana siguiente' : 'Mes siguiente'} onClick={() => saltar(1)}><ChevronRight size={20} /></button>{f0 < desde || f0 > hasta ? <Boton onClick={() => setDia(f0)}>Hoy</Boton> : null}</div>
      <div className="tabs" role="group" aria-label="Vista">{([['semana', 'Semana'], ['mes', 'Mes']] as const).map(([k, t]) => <button type="button" key={k} aria-pressed={vista === k} onClick={() => setVista(k)}>{t}</button>)}</div>
      <Elegir aria-label="Red social" valor={red} alCambiar={setRed} opciones={[['', 'Todas las redes'], ...Object.entries(REDES)]} /></div>
    {sem && activas.length ? <ul className="ritmo">{activas.map(({ a, i }) => { const c = cobertura(a, todas, ini, i); return <li key={a.id} style={colorApp(a)} className={c.hay >= c.meta ? 'si' : ''}><LogoApp a={a} t={28} /><span><b>{a.nombre}</b><small>Van {c.hay} de {c.meta}</small></span><i><i style={{ width: Math.min(100, c.hay / c.meta * 100) + '%' }} /></i></li> })}</ul> : null}
    <div className={sem ? 'cal-marco' : ''}><div className="cal-dias" aria-hidden="true">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
    <div className={'cal' + (sem ? ' sem' : '')}>{Array.from({ length: n }, (_, i) => { const f = sumarDias(ini, i), l = pubs.filter((a) => a.fecha === f); return <div key={f} className={'dia' + (!sem && f.slice(0, 7) !== mes.slice(0, 7) ? ' otro' : '') + (f === f0 ? ' hoy' : '') + (l.length ? '' : ' libre') + (sobre === f ? ' sobre' : '')} onDragOver={(e) => { e.preventDefault(); if (sobre !== f) setSobre(f) }} onDrop={(e) => { e.preventDefault(); setSobre(''); const a = todas.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (a) mover(a, f) }}>
      <button className="dia-n" aria-label={`Crear publicación el ${fechaLarga(f)}`} onClick={() => nueva(f)}><b>{Number(f.slice(8))}</b><span>{DIAS[i % 7]}</span><Plus size={15} /></button>
      {l.map((a) => { const m = apps.find((x) => x.id === a.appId), e = ESTADOS.publicacion.find((x) => x[0] === a.estado), tarde = a.fecha < f0 && a.estado !== 'publicada'; return <button key={a.id} draggable style={m && colorApp(m)} onDragStart={(ev) => ev.dataTransfer.setData('text/plain', a.id)} onDragEnd={() => setSobre('')} className={'pub p-' + (tarde ? 'rojo' : e?.[2]) + (m ? ' de-marca' : '')} onClick={() => ver(a)}>{m ? <LogoApp a={m} t={24} /> : a.imagen ? <img src={a.imagen} alt="" /> : null}<span><b>{a.titulo}</b><small>{[a.hora, nombreFormato(a.formato).split(' ')[0], redCorta(a), tarde ? 'Atrasada' : e?.[1]].filter(Boolean).join(' · ')}</small></span></button> })}</div> })}</div></div>
    <dl className="cifras"><div><dt>Planeadas</dt><dd>{rango.length}</dd></div><div><dt>Publicadas</dt><dd>{hechas.length}</dd></div><div><dt>Alcance</dt><dd>{numero(hechas.reduce((s, a) => s + (a.alcance ?? 0), 0))}</dd></div><div className={rango.some((a) => a.fecha < f0 && a.estado !== 'publicada') ? 'mal' : ''}><dt>Atrasadas</dt><dd>{rango.filter((a) => a.fecha < f0 && a.estado !== 'publicada').length}</dd></div></dl>
    {mejores.length ? <section><h2>Lo que mejor ha funcionado</h2><ul className="filas">{mejores.map((a) => <li key={a.id} className="con-botones"><LogoApp a={apps.find((x) => x.id === a.appId)} t={36} /><span className="f-prin libre"><b>{a.titulo}</b><small>{numero(Math.round(a.interacciones! / a.alcance! * 1000) / 10)} % de interacción, {numero(a.alcance!)} personas</small></span><Boton onClick={() => parecida(a)}>Hacer otra parecida</Boton></li>)}</ul></section> : null}
    {ficha}{plan ? <PlanAutomatico cerrar={() => setPlan(false)} /> : null}{ia ? <MejorarIA inicial={app} cerrar={() => setIa(false)} /> : null}
  </div>
}

const SECCIONES = [['contenido', 'Calendario'], ['guiones', 'Guiones'], ['marcas', 'Marcas y prompts']] as const
const CabRedes = ({ en }: { en: (typeof SECCIONES)[number][0] }) => <header className="cab-redes"><h1>Redes sociales</h1><nav className="tabs" aria-label="Redes sociales">{SECCIONES.map(([r, t]) => <a key={r} href={'#/' + r} aria-current={en === r ? 'page' : undefined}>{t}</a>)}</nav></header>
export const PaginaContenido = () => <div className="pagina ancha"><CabRedes en="contenido" /><Calendario /></div>

/** Lo que falta por grabar o diseñar, en orden, y la biblioteca de guiones. */
export function PaginaGuiones() {
  const { empresa, actividades, apps } = useDatos(), { abrir: ver, ficha } = useFicha(), [app, setApp] = useState(''), l = actividades.filter((a) => !app || a.appId === app), por = l.filter((a) => a.clase === 'publicacion' && POR_HACER.includes(a.estado) && a.escenas?.length).sort((a, b) => a.fecha.localeCompare(b.fecha)), bib = l.filter((a) => a.clase === 'guion').sort((a, b) => b.creado.localeCompare(a.creado))
  const videos = por.filter((a) => esVideo(a.formato)), disenos = por.filter((a) => !esVideo(a.formato)), lista = (x: Actividad[]) => <ul className="filas">{x.slice(0, 12).map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul>
  return <div className="pagina"><CabRedes en="guiones" /><div className="grupo-bot"><Boton v="primario" onClick={() => ver(actividadNueva(empresa!.id, 'guion', { appId: app || apps[0]?.id }))}><Plus size={18} />Crear guion</Boton></div><FiltroApps valor={app} alCambiar={setApp} />
    {videos.length ? <section><h2>Por grabar ({videos.length})</h2><p className="tenue sin">Graba varios el mismo día: te cambias de camisa, no de lugar.</p>{lista(videos)}</section> : null}
    {disenos.length ? <section><h2>Por diseñar ({disenos.length})</h2>{lista(disenos)}</section> : null}
    <section><h2>Biblioteca</h2>{bib.length ? <ul className="filas">{bib.map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul> : <p className="vacio">Guarda aquí guiones sin fecha, para usarlos cuando los necesites.</p>}</section>{ficha}</div>
}

/** La guía de cada marca. El dueño la edita; el equipo la consulta y copia lo que necesita. */
export function PaginaMarcas() {
  const { apps, yo } = useDatos()
  return <div className="pagina"><CabRedes en="marcas" /><p className="tenue sin">{yo ? 'Colores, tono y cuentas de cada app. Consúltalos antes de crear.' : 'Lo que escribas aquí llega solo a los guiones, los prompts y el plan automático.'}</p>
    {apps.length ? <div className="apps-lista">{apps.map((a, i) => <details key={a.id} name="marcas" style={colorApp(a)}><summary><LogoApp a={a} t={44} /><span><b>{a.nombre}</b><small>{ritmo(a, i).dias.map((d) => DIAS[d - 1].slice(0, 3).toLowerCase()).join(', ')} a las {ritmo(a, i).hora}</small>{a.redes?.activa ? <small className="desde">En el plan</small> : null}</span><ChevronRight size={20} /></summary><Marca a={a} i={i} soloVer={!!yo} /></details>)}</div> : <p className="vacio">Primero agrega tus apps. <button className="enlace" onClick={() => ir('apps')}>Ir a Apps y precios</button></p>}</div>
}
function Marca({ a, i, soloVer }: { a: AppPropia; i: number; soloVer: boolean }) {
  const { apps } = useDatos(), [propia, setR] = useState<Marketing>(a.redes ?? {}), r = soloVer ? a.redes ?? {} : propia, set = (p: Partial<Marketing>) => setR((x) => ({ ...x, ...p })), m = marcaDe(a), u = logoUrl(m.logo), base = ritmo({ ...a, redes: r }, i), cuentas = Object.entries(r.cuentas ?? {}).filter(([, v]) => /^https?:/.test(v ?? ''))
  const guia = <div className="marca-guia">{[m.color, m.color2].map((c) => <button type="button" key={c} onClick={() => void copiar(c, `Color ${c} copiado`)}><i style={{ background: c }} />{c}</button>)}{u ? <a className="btn btn-normal" href={u} download={`logo-${a.marca ?? 'app'}`}><Download size={16} />Logo</a> : null}{cuentas.map(([k, v]) => <a className="btn btn-normal" key={k} href={v} target="_blank" rel="noopener noreferrer">{REDES[k]}</a>)}{/^https?:/.test(r.carpeta ?? '') ? <a className="btn btn-normal" href={r.carpeta} target="_blank" rel="noopener noreferrer">Carpeta de archivos</a> : null}</div>
  if (soloVer) return <div className="form marca-cuerpo">{guia}<dl className="marca-datos"><dt>Para quién</dt><dd>{r.publico || a.publico}</dd><dt>Cómo habla</dt><dd>{r.tono || 'Cercano, claro y profesional. Trata de tú.'}</dd><dt>Cómo cierra</dt><dd>{r.cta || LLAMADO}</dd><dt>Qué evitar</dt><dd>{r.evitar || 'Promesas de resultados, cifras o testimonios inventados.'}</dd></dl></div>
  const guardarla = () => { guardar('apps', { ...a, redes: r }); aviso(`${a.nombre} guardada`) }
  return <div className="form marca-cuerpo">{guia}
    <label className="paso-ok"><input type="checkbox" checked={!!r.activa} onChange={(e) => set({ activa: e.target.checked })} /><span><b>Publicar siempre esta app.</b> Queda marcada en el plan y te aviso si se queda sin contenido.</span></label>
    <fieldset className="dias"><legend>Días en que publica</legend>{DIAS.map((d, k) => <button type="button" key={d} aria-label={d} aria-pressed={base.dias.includes(k + 1)} onClick={() => { const x = base.dias.includes(k + 1) ? base.dias.filter((y) => y !== k + 1) : [...base.dias, k + 1].sort(); if (x.length) set({ dias: x }) }}>{d[0]}</button>)}</fieldset>
    <fieldset className="redes"><legend>Redes</legend>{Object.entries(REDES).map(([k, t]) => { const si = base.redes.includes(k as Red); return <label key={k} className={'red r-' + k + (si ? ' si' : '')}><input type="checkbox" checked={si} onChange={() => { const x = si ? base.redes.filter((y) => y !== k) : [...base.redes, k as Red]; if (x.length) set({ redes: x }) }} />{t}</label> })}</fieldset>
    <div className="rejilla"><Campo label="Hora"><Texto type="time" valor={base.hora} alCambiar={(hora) => set({ hora })} /></Campo><Campo label="Hashtags"><Texto valor={r.hashtags} alCambiar={(hashtags) => set({ hashtags })} placeholder="Si lo dejas vacío, uso los del sector" /></Campo></div>
    <Campo label="Para quién es"><Texto valor={r.publico} alCambiar={(publico) => set({ publico })} placeholder={a.publico} /></Campo><Campo label="Cómo habla la marca"><Texto valor={r.tono} alCambiar={(tono) => set({ tono })} placeholder="Cercano, claro y profesional. Trata de tú" /></Campo><Campo label="Cómo cierra cada publicación"><Texto valor={r.cta} alCambiar={(cta) => set({ cta })} placeholder={LLAMADO} /></Campo>
    <Campo label="Temas o promociones de ahora, uno por renglón"><Area filas={2} valor={r.temas} alCambiar={(temas) => set({ temas })} /></Campo><Campo label="Qué evitar"><Area filas={2} valor={r.evitar} alCambiar={(evitar) => set({ evitar })} placeholder="Promesas de resultados, cifras o testimonios inventados" /></Campo>
    <details><summary>Enlaces de las cuentas y archivos</summary><div>{Object.entries(REDES).map(([k, t]) => <Campo key={k} label={t}><Texto type="url" valor={r.cuentas?.[k as Red]} alCambiar={(v) => set({ cuentas: { ...r.cuentas, [k]: v } })} placeholder="https://" /></Campo>)}<Campo label="Carpeta de Drive con fotos y videos"><Texto type="url" valor={r.carpeta} alCambiar={(carpeta) => set({ carpeta })} placeholder="https://" /></Campo></div></details>
    <details><summary>Prompts de la marca</summary><div><p className="tenue">Las palabras entre llaves se llenan solas con la marca, el tema y la escena de cada publicación.</p>{([['guion', 'Prompt de guiones'], ['imagen', 'Prompt de imágenes'], ['video', 'Prompt de videos']] as const).map(([k, t]) => <Campo key={k} label={t}><Area filas={8} valor={r.prompts?.[k] ?? PROMPTS[k]} alCambiar={(v) => set({ prompts: { ...r.prompts, [k]: v } })} /></Campo>)}
      <div className="grupo-bot"><Boton onClick={() => { apps.forEach((x) => guardar('apps', { ...x, redes: { ...(x.id === a.id ? r : x.redes), prompts: r.prompts } })); aviso('Prompts guardados en todas las apps') }}>Usar estos prompts en todas las apps</Boton>{r.prompts ? <Boton onClick={() => set({ prompts: undefined })}>Volver a los originales</Boton> : null}</div></div></details>
    <div><Boton v="primario" onClick={guardarla}>Guardar {a.nombre}</Boton></div></div>
}
export const FilaActividad = ({ a, abrir }: { a: Actividad; abrir: (a: Actividad) => void }) => {
  const { clientesApp, apps } = useDatos(), m = apps.find((x) => x.id === a.appId)
  return <li><button className="act" onClick={() => abrir(a)}><span className="cuando"><b>{Number(a.fecha.slice(8))}</b><small>{fechaCorta(a.fecha).split(' ')[1]}</small></span><LogoApp a={m} t={30} /><span className="f-prin"><b>{a.titulo}</b><small>{[m?.nombre, a.clase === 'publicacion' ? a.redes?.map((r) => REDES[r]).join(', ') : a.clase === 'reunion' ? 'Reunión' : 'Guion', a.clase !== 'guion' && a.hora, clientesApp.find((c) => c.id === a.clienteId)?.nombre].filter(Boolean).join(' · ')}</small></span><Sello a={a} /></button></li>
}
export function PaginaReuniones() {
  const { empresa, actividades } = useDatos(), { abrir: ver, ficha } = useFicha()
  const l = actividades.filter((a) => a.clase === 'reunion').sort((a, b) => (b.fecha + (b.hora ?? '')).localeCompare(a.fecha + (a.hora ?? ''))), prox = l.filter((a) => a.estado === 'agendada').reverse(), resto = l.filter((a) => !prox.includes(a))
  return <div className="pagina"><header className="saludo"><h1>Reuniones y capacitaciones</h1><Boton v="primario" onClick={() => ver(actividadNueva(empresa!.id, 'reunion'))}><Plus size={18} />Agendar reunión</Boton></header>
    {!l.length ? <p className="vacio">Agenda la presentación o la capacitación de un cliente y envíale la invitación por WhatsApp.</p> : null}
    {prox.length ? <section><h2>Próximas</h2><ul className="filas">{prox.map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul></section> : null}
    {resto.length ? <section><h2>Anteriores</h2><ul className="filas">{resto.map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul></section> : null}{ficha}</div>
}
