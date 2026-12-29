/** Calendario de redes, guiones y reuniones. Lo usa la persona del equipo; el dueño ve y aprueba lo mismo. */
import { useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarPlus, Check, Copy, Download, ExternalLink, MessageCircle, Plus, Sparkles, Trash2 } from 'lucide-react'
import type { Actividad, Red } from '../domain/types'
import { enlaceWhatsapp } from '../domain/documentos'
import { REDES } from '../domain/equipo'
import { fechaCorta, fechaLarga, hoy, numero, sumarDias, sumarMes } from '../domain/formato'
import { escribir, FORMULAS, guionTexto } from '../domain/guiones'
import { borrar, guardar, useDatos } from '../data/store'
import { colorApp, LogoApp } from './marca'
import { Area, aviso, Boton, Campo, descargar, Elegir, Foto, Modal, Numero, Texto } from './kit'

export const ESTADOS: Record<Actividad['clase'], [string, string, string][]> = {
  publicacion: [['idea', 'Idea', 'gris'], ['diseno', 'En diseño', 'gris'], ['revision', 'Por aprobar', 'ambar'], ['cambios', 'Con cambios', 'rojo'], ['aprobada', 'Aprobada', 'azul'], ['programada', 'Programada', 'azul'], ['publicada', 'Publicada', 'verde']],
  reunion: [['agendada', 'Agendada', 'azul'], ['realizada', 'Realizada', 'verde'], ['cancelada', 'Cancelada', 'rojo']],
  guion: [['borrador', 'Borrador', 'gris'], ['listo', 'Listo', 'verde']],
}
const FORMATOS: [string, string][] = [['reel', 'Reel o video corto'], ['imagen', 'Imagen'], ['carrusel', 'Carrusel'], ['historia', 'Historia'], ['video', 'Video largo'], ['en_vivo', 'En vivo']]
export const Sello = ({ a }: { a: Actividad }) => { const e = ESTADOS[a.clase].find((x) => x[0] === a.estado); return e ? <span className={'estado e-' + e[2]}>{e[1]}</span> : null }
export const actividadNueva = (empresaId: string, clase: Actividad['clase'], p: Partial<Actividad> = {}): Actividad => ({ id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', clase, titulo: '', fecha: hoy(), estado: ESTADOS[clase][0][0], ...(clase === 'publicacion' ? { redes: ['facebook', 'instagram'] as Red[], formato: 'reel', hora: '18:00' } : clase === 'reunion' ? { hora: '10:00', duracion: 45 } : {}), ...p })
const copiar = (t: string, ok: string) => navigator.clipboard.writeText(t).then(() => aviso(ok), () => aviso('No se pudo copiar. Selecciona el texto y cópialo.', true))
const abrir = (u: string) => window.open(u, '_blank', 'noopener')
const textoPublicacion = (a: Actividad) => [a.texto?.trim(), a.hashtags?.trim()].filter(Boolean).join('\n\n')

export function FichaActividad({ inicial, cerrar, abrirOtra }: { inicial: Actividad; cerrar: () => void; abrirOtra?: (a: Actividad) => void }) {
  const { apps, clientesApp, actividades, yo } = useDatos(), [a, setA] = useState(inicial), [quitar, setQuitar] = useState(false)
  const set = (p: Partial<Actividad>) => setA((x) => ({ ...x, ...p })), existe = actividades.some((x) => x.id === a.id)
  const guarda = (p: Partial<Actividad> = {}, msg = 'Guardado') => {
    const x = { ...a, ...p }
    if (!x.titulo.trim()) { aviso('Escribe un título.', true); return false }
    if (x.clase === 'publicacion' && !x.redes?.length) { aviso('Elige al menos una red social.', true); return false }
    setA(guardar('actividades', x)); aviso(msg); return true
  }
  const nombre = { publicacion: 'publicación', reunion: 'reunión', guion: 'guion' }[a.clase], cliente = clientesApp.find((c) => c.id === a.clienteId)
  const app = apps.length ? <Campo label="App o marca"><Elegir valor={a.appId} alCambiar={(appId) => set({ appId })} opciones={[['', 'General'], ...apps.map((x) => [x.id, x.nombre] as [string, string])]} /></Campo> : null
  const fecha = <><Campo label="Fecha"><Texto type="date" valor={a.fecha} alCambiar={(f) => f && set({ fecha: f })} /></Campo>{a.clase !== 'guion' ? <Campo label="Hora"><Texto type="time" valor={a.hora} alCambiar={(hora) => set({ hora })} /></Campo> : null}</>
  const estado = <Campo label="Estado"><Elegir valor={a.estado} alCambiar={(x) => set({ estado: x })} opciones={ESTADOS[a.clase].map(([k, t]) => [k, t])} /></Campo>
  return <Modal grande titulo={existe ? a.titulo || nombre : `Nueva ${nombre}`.replace('Nueva guion', 'Nuevo guion')} cerrar={cerrar} pie={quitar ? <><span className="crece">¿Eliminar? No se puede deshacer.</span><Boton onClick={() => setQuitar(false)}>No</Boton><Boton v="primario" onClick={() => { borrar('actividades', a.id); cerrar() }}>Eliminar</Boton></> : <>{existe ? <Boton v="peligro" className="izq" onClick={() => setQuitar(true)}><Trash2 size={16} />Eliminar</Boton> : null}<Boton onClick={cerrar}>Cerrar</Boton><Boton v="primario" onClick={() => { if (guarda()) cerrar() }}>Guardar</Boton></>}>
    <div className="form">
      {a.clase === 'publicacion' ? <>
        {a.comentario ? <p className="alerta"><b>Comentario de la empresa:</b> {a.comentario}</p> : null}
        <div className="producto-top"><Foto valor={a.imagen} alCambiar={(imagen) => set({ imagen })} /><div className="form">
          <Campo label="Título interno"><Texto valor={a.titulo} alCambiar={(titulo) => set({ titulo })} autoFocus placeholder="Reel: así se cobra sin perseguir a nadie" /></Campo>
          <fieldset className="redes"><legend>Publicar en</legend>{Object.entries(REDES).map(([k, t]) => <label key={k} className={'red r-' + k + (a.redes?.includes(k as Red) ? ' si' : '')}><input type="checkbox" checked={!!a.redes?.includes(k as Red)} onChange={(e) => set({ redes: e.target.checked ? [...(a.redes ?? []), k as Red] : a.redes?.filter((r) => r !== k) })} />{t}</label>)}</fieldset>
          <div className="rejilla"><Campo label="Formato"><Elegir valor={a.formato} alCambiar={(formato) => set({ formato })} opciones={FORMATOS} /></Campo>{app}</div></div></div>
        <Campo label="Texto de la publicación" ayuda={`${numero((a.texto ?? '').length)} de 2.200 caracteres`}><Area filas={4} valor={a.texto} alCambiar={(texto) => set({ texto })} /></Campo>
        <Campo label="Hashtags"><Texto valor={a.hashtags} alCambiar={(hashtags) => set({ hashtags })} placeholder="#futbolinfantil #escuelasdefutbol" /></Campo>
        <div className="rejilla tres">{fecha}{estado}</div>
        {!yo && a.estado === 'revision' ? <section className="bloque"><h2>¿Apruebas esta publicación?</h2><Campo label="Comentario, si pides cambios"><Area filas={2} valor={a.comentario} alCambiar={(comentario) => set({ comentario })} /></Campo><div className="grupo-bot"><Boton v="primario" onClick={() => { if (guarda({ estado: 'aprobada', comentario: '' }, 'Publicación aprobada')) cerrar() }}><Check size={17} />Aprobar</Boton><Boton onClick={() => { if (!a.comentario?.trim()) return aviso('Escribe qué debe cambiar.', true); if (guarda({ estado: 'cambios' }, 'Cambios pedidos')) cerrar() }}>Pedir cambios</Boton></div></section> : null}
        {yo && ['idea', 'diseno', 'cambios'].includes(a.estado) ? <div className="grupo-bot"><Boton onClick={() => { if (guarda({ estado: 'revision', comentario: '' }, 'Enviada para aprobación')) cerrar() }}>Enviar a aprobación</Boton></div> : null}
        <section className="bloque"><h2>Publicar o programar</h2><ol className="pasos"><li>Copia el texto y descarga la imagen.</li><li>Abre la red, pega el texto y elige “Programar” con esta fecha y hora: {fechaLarga(a.fecha)}, {a.hora}.</li><li>Vuelve y marca cómo quedó.</li></ol>
          <div className="grupo-bot"><Boton onClick={() => copiar(textoPublicacion(a), 'Texto copiado')}><Copy size={17} />Copiar texto</Boton>{a.imagen ? <Boton onClick={async () => descargar(await (await fetch(a.imagen!)).blob(), `publicacion-${a.fecha}.jpg`)}><Download size={17} />Descargar imagen</Boton> : null}
            {a.redes?.some((r) => r !== 'tiktok') ? <Boton onClick={() => { void copiar(textoPublicacion(a), 'Texto copiado: pégalo en Meta'); abrir('https://business.facebook.com/latest/composer') }}><ExternalLink size={17} />Abrir Meta</Boton> : null}
            {a.redes?.includes('tiktok') ? <Boton onClick={() => { void copiar(textoPublicacion(a), 'Texto copiado: pégalo en TikTok'); abrir('https://www.tiktok.com/tiktokstudio/upload') }}><ExternalLink size={17} />Abrir TikTok</Boton> : null}</div>
          <div className="grupo-bot"><Boton onClick={() => void guarda({ estado: 'programada' }, 'Marcada como programada')}>Ya quedó programada</Boton><Boton onClick={() => void guarda({ estado: 'publicada' }, 'Marcada como publicada')}><Check size={17} />Ya se publicó</Boton></div></section>
        {a.estado === 'publicada' ? <section><h2>Resultados</h2><div className="rejilla"><Campo label="Personas alcanzadas"><Numero valor={a.alcance} alCambiar={(alcance) => set({ alcance })} /></Campo><Campo label="Me gusta, comentarios y compartidos"><Numero valor={a.interacciones} alCambiar={(interacciones) => set({ interacciones })} /></Campo><Campo label="Enlace de la publicación" ancho><Texto type="url" valor={a.enlace} alCambiar={(enlace) => set({ enlace })} /></Campo></div></section> : null}
      </> : a.clase === 'reunion' ? <>
        <Campo label="Tema"><Texto valor={a.titulo} alCambiar={(titulo) => set({ titulo })} list="temas" autoFocus placeholder="Capacitación inicial" /></Campo><datalist id="temas">{['Presentación de la app', 'Capacitación inicial', 'Capacitación de refuerzo', 'Seguimiento', 'Renovación'].map((x) => <option key={x} value={x} />)}</datalist>
        <div className="rejilla"><Campo label="Cliente"><Elegir valor={a.clienteId} alCambiar={(clienteId) => set({ clienteId })} opciones={[['', 'Sin cliente'], ...clientesApp.map((c) => [c.id, c.nombre] as [string, string])]} /></Campo>{app}{fecha}<Campo label="Duración en minutos"><Numero valor={a.duracion} alCambiar={(duracion) => set({ duracion })} /></Campo>{estado}</div>
        <Campo label="Enlace de la videollamada o lugar"><Texto valor={a.enlace} alCambiar={(enlace) => set({ enlace })} placeholder="https://meet.google.com/…" /></Campo>
        <Campo label="Notas y compromisos"><Area valor={a.texto} alCambiar={(texto) => set({ texto })} /></Campo>
        <div className="grupo-bot"><Boton onClick={() => { if (guarda()) abrir(enlaceCalendario(a, cliente?.correo)) }}><CalendarPlus size={17} />Google Calendar</Boton><Boton onClick={() => { if (guarda()) abrir(enlaceWhatsapp(cliente?.telefono, `Hola${cliente?.contacto ? ' ' + cliente.contacto : ''}. Confirmamos la reunión “${a.titulo}” para el ${fechaLarga(a.fecha)} a las ${a.hora}.${a.enlace ? `\nEnlace: ${a.enlace}` : ''}\nQuedo atenta a tu confirmación.`)) }}><MessageCircle size={17} />Invitar por WhatsApp</Boton>
          {a.estado === 'agendada' ? <Boton onClick={() => void guarda({ estado: 'realizada' }, 'Reunión realizada')}><Check size={17} />Ya se hizo</Boton> : null}</div>
      </> : <Guion a={a} set={set} app={app} estado={estado} publicar={() => { if (guarda({ estado: 'listo' }, 'Guion listo')) abrirOtra?.(actividadNueva(a.empresaId, 'publicacion', { titulo: a.titulo, texto: a.texto, formato: a.formato, appId: a.appId, guionId: a.id, encargado: a.encargado })) }} />}
    </div>
  </Modal>
}
const enlaceCalendario = (a: Actividad, correo?: string) => {
  const ini = new Date(`${a.fecha}T${a.hora || '08:00'}:00`), z = (d: Date) => d.toLocaleString('sv').replace(/[-:]/g, '').replace(' ', 'T'), fin = new Date(+ini + (a.duracion || 45) * 6e4)
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: a.titulo, dates: `${z(ini)}/${z(fin)}`, ctz: 'America/Bogota', details: a.texto ?? '', location: a.enlace ?? '', ...(correo ? { add: correo } : {}) })
}

function Guion({ a, set, app, estado, publicar }: { a: Actividad; set: (p: Partial<Actividad>) => void; app: React.ReactNode; estado: React.ReactNode; publicar: () => void }) {
  const { apps } = useDatos(), nombreApp = apps.find((x) => x.id === a.appId)?.nombre ?? apps[0]?.nombre ?? ''
  const [f, setF] = useState(FORMULAS[0].id), [d, setD] = useState({ tema: nombreApp, publico: '', problema: '', beneficio: '', accion: 'Escríbenos por WhatsApp y te hacemos una demostración' })
  const campo = (k: keyof typeof d, label: string, placeholder: string) => <Campo label={label}><Texto valor={d[k]} alCambiar={(v) => setD({ ...d, [k]: v })} placeholder={placeholder} /></Campo>
  const esc = a.escenas ?? [], cambiar = (id: string, p: object) => set({ escenas: esc.map((x) => (x.id === id ? { ...x, ...p } : x)) })
  const armar = () => {
    if (Object.values(d).some((x) => !x.trim())) return aviso('Completa los cinco datos para armar el guion.', true)
    set({ ...escribir(f, d), appId: a.appId || apps.find((x) => x.nombre === d.tema.trim())?.id, titulo: a.titulo || `${FORMULAS.find((x) => x.id === f)!.nombre}: ${d.tema}` }); aviso('Guion armado. Ajústalo con tus palabras.')
  }
  return <>
    <Campo label="Título"><Texto valor={a.titulo} alCambiar={(titulo) => set({ titulo })} /></Campo>
    <details open={!esc.length}><summary>Armar el guion paso a paso</summary><div>
      <Campo label="Estilo"><Elegir valor={f} alCambiar={setF} opciones={FORMULAS.map((x) => [x.id, `${x.nombre}. ${x.para}`])} /></Campo>
      <div className="rejilla">{campo('tema', 'App, producto o servicio', 'BioFutbol')}{campo('publico', 'Para quién', 'dueño de una escuela de fútbol')}{campo('problema', 'Qué problema tiene', 'cobrar las mensualidades por chat')}{campo('beneficio', 'Qué logra', 'cada familia ve su pago desde el celular')}</div>
      {campo('accion', 'Qué debe hacer al final', '')}<div><Boton v="primario" onClick={armar}><Sparkles size={17} />Armar guion</Boton></div></div></details>
    {esc.map((x, i) => <article className="linea" key={x.id}><div className="linea-top"><b className="crece">Escena {i + 1}</b><button type="button" className="icono" aria-label={`Quitar escena ${i + 1}`} onClick={() => set({ escenas: esc.filter((y) => y.id !== x.id) })}><Trash2 size={16} /></button></div>
      <Campo label="Qué se ve"><Area filas={1} valor={x.visual} alCambiar={(visual) => cambiar(x.id, { visual })} /></Campo><Campo label="Qué se dice o se escribe"><Area filas={1} valor={x.voz} alCambiar={(voz) => cambiar(x.id, { voz })} /></Campo></article>)}
    <button type="button" className="enlace" onClick={() => set({ escenas: [...esc, { id: crypto.randomUUID(), visual: '', voz: '' }] })}><Plus size={15} />Agregar escena</button>
    <Campo label="Texto para la publicación"><Area filas={3} valor={a.texto} alCambiar={(texto) => set({ texto })} /></Campo>
    <div className="rejilla">{app}{estado}</div>
    {esc.length ? <div className="grupo-bot"><Boton onClick={() => copiar(guionTexto(a.titulo, esc), 'Guion copiado')}><Copy size={17} />Copiar guion</Boton><Boton onClick={publicar}><CalendarPlus size={17} />Llevar al calendario</Boton></div> : null}
  </>
}

/** Une la ficha con la lista: abrir, crear y pasar de un guion a su publicación. */
export function useFicha() {
  const [a, set] = useState<Actividad>()
  return { abrir: set, ficha: a ? <FichaActividad key={a.id} inicial={a} cerrar={() => set(undefined)} abrirOtra={set} /> : null }
}

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export function Calendario({ de }: { de?: string }) {
  const { empresa, actividades, apps } = useDatos(), [mes, setMes] = useState(hoy().slice(0, 8) + '01'), [red, setRed] = useState(''), [app, setApp] = useState(''), { abrir: ver, ficha } = useFicha()
  const pubs = actividades.filter((a) => a.clase === 'publicacion' && (!de || a.encargado === de) && (!red || a.redes?.includes(red as Red)) && (!app || a.appId === app)).sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
  const [y, m] = mes.split('-').map(Number), atras = (new Date(y, m - 1, 1).getDay() + 6) % 7, ini = sumarDias(mes, -atras), fin = sumarDias(sumarMes(mes), -1), n = Math.ceil((atras + Number(fin.slice(8))) / 7) * 7
  const delMes = pubs.filter((a) => a.fecha >= mes && a.fecha <= fin), hechas = delMes.filter((a) => a.estado === 'publicada'), alcance = hechas.reduce((s, a) => s + (a.alcance ?? 0), 0), inter = hechas.reduce((s, a) => s + (a.interacciones ?? 0), 0)
  const nueva = (fecha: string) => ver(actividadNueva(empresa!.id, 'publicacion', { fecha, appId: app || undefined, encargado: de, ...(red ? { redes: [red as Red] } : {}) }))
  return <div className="calendario">
    <div className="cal-barra"><div className="cal-mes"><button className="icono" aria-label="Mes anterior" onClick={() => setMes(sumarMes(mes, -1))}><ChevronLeft size={20} /></button><h2>{fechaLarga(mes).replace(/^1 de /, '')}</h2><button className="icono" aria-label="Mes siguiente" onClick={() => setMes(sumarMes(mes))}><ChevronRight size={20} /></button></div>
      <Elegir aria-label="Red social" valor={red} alCambiar={setRed} opciones={[['', 'Todas las redes'], ...Object.entries(REDES)]} />{apps.length ? <Elegir aria-label="App o marca" valor={app} alCambiar={setApp} opciones={[['', 'Todas las marcas'], ...apps.map((x) => [x.id, x.nombre] as [string, string])]} /> : null}</div>
    <dl className="cifras"><div><dt>Planeadas</dt><dd>{delMes.length}</dd></div><div><dt>Publicadas</dt><dd>{hechas.length}</dd></div><div><dt>Alcance</dt><dd>{numero(alcance)}</dd></div><div><dt>Interacción</dt><dd>{alcance ? numero(Math.round(inter / alcance * 1000) / 10) + ' %' : 'Sin datos'}</dd></div></dl>
    <div className="cal-dias" aria-hidden="true">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
    <div className="cal">{Array.from({ length: n }, (_, i) => { const f = sumarDias(ini, i), l = pubs.filter((a) => a.fecha === f); return <div key={f} className={'dia' + (f.slice(0, 7) !== mes.slice(0, 7) ? ' otro' : '') + (f === hoy() ? ' hoy' : '') + (l.length ? '' : ' libre')}>
      <button className="dia-n" aria-label={`Crear publicación el ${fechaLarga(f)}`} onClick={() => nueva(f)}><b>{Number(f.slice(8))}</b><span>{DIAS[i % 7]}</span><Plus size={15} /></button>
      {l.map((a) => { const m = apps.find((x) => x.id === a.appId); return <button key={a.id} style={m && colorApp(m)} className={'pub p-' + ESTADOS.publicacion.find((x) => x[0] === a.estado)?.[2] + (m ? ' de-marca' : '')} onClick={() => ver(a)}>{m ? <LogoApp a={m} t={24} /> : a.imagen ? <img src={a.imagen} alt="" /> : null}<span><b>{a.titulo}</b><small>{a.hora} · {a.redes?.map((r) => ({ facebook: 'FB', instagram: 'IG', tiktok: 'TT' })[r]).join(' ')} · {ESTADOS.publicacion.find((x) => x[0] === a.estado)?.[1]}</small></span></button> })}</div> })}</div>
    {ficha}
  </div>
}
export function PaginaContenido() {
  const { empresa } = useDatos(), { abrir: ver, ficha } = useFicha()
  return <div className="pagina ancha"><header className="saludo"><h1>Calendario de redes</h1><Boton v="primario" onClick={() => ver(actividadNueva(empresa!.id, 'publicacion'))}><Plus size={18} />Crear publicación</Boton></header><Calendario />{ficha}</div>
}
export const FilaActividad = ({ a, abrir }: { a: Actividad; abrir: (a: Actividad) => void }) => {
  const { clientesApp, apps } = useDatos(), m = apps.find((x) => x.id === a.appId)
  return <li><button onClick={() => abrir(a)}><span className="cuando"><b>{Number(a.fecha.slice(8))}</b><small>{fechaCorta(a.fecha).split(' ')[1]}</small></span><LogoApp a={m} t={30} /><span className="f-prin"><b>{a.titulo}</b><small>{[m?.nombre, a.clase === 'publicacion' ? a.redes?.map((r) => REDES[r]).join(', ') : a.clase === 'reunion' ? 'Reunión' : 'Guion', a.clase !== 'guion' && a.hora, clientesApp.find((c) => c.id === a.clienteId)?.nombre].filter(Boolean).join(' · ')}</small></span><Sello a={a} /></button></li>
}
export function PaginaLista({ clase }: { clase: 'reunion' | 'guion' }) {
  const { empresa, actividades } = useDatos(), { abrir: ver, ficha } = useFicha(), f = hoy(), g = clase === 'guion'
  const l = actividades.filter((a) => a.clase === clase).sort((a, b) => (b.fecha + (b.hora ?? '')).localeCompare(a.fecha + (a.hora ?? '')))
  const prox = g ? [] : l.filter((a) => a.estado === 'agendada').reverse(), resto = l.filter((a) => !prox.includes(a))
  return <div className="pagina"><header className="saludo"><h1>{g ? 'Guiones' : 'Reuniones y capacitaciones'}</h1><Boton v="primario" onClick={() => ver(actividadNueva(empresa!.id, clase, { fecha: f }))}><Plus size={18} />{g ? 'Crear guion' : 'Agendar reunión'}</Boton></header>
    {!l.length ? <p className="vacio">{g ? 'Responde cinco datos y la app arma el guion por escenas, listo para grabar o diseñar.' : 'Agenda la presentación o la capacitación de un cliente y envíale la invitación por WhatsApp.'}</p> : null}
    {prox.length ? <section><h2>Próximas</h2><ul className="filas">{prox.map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul></section> : null}
    {resto.length ? <section>{g ? null : <h2>Anteriores</h2>}<ul className="filas">{resto.map((a) => <FilaActividad key={a.id} a={a} abrir={ver} />)}</ul></section> : null}{ficha}</div>
}
