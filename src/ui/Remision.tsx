import { useState, type ReactNode } from 'react'
import { ArrowLeft, Building2, Check, MapPin, Minus, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Documento, Tercero } from '../domain/types'
import { colorDoc, META } from '../domain/documentos'
import { fechaCorta, numero } from '../domain/formato'
import { avance, cantidadesIniciales, conSeleccion, destino, direccionCliente, entregado, fuentes, pendiente, remisionesDe } from '../domain/remision'
import { useDatos } from '../data/store'
import { corregir, EliminarDocumento } from './Editor'
import { Area, Boton, Campo, Modal, Numero, Petalo, Texto } from './kit'

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const unidades = (n: number) => `${numero(n)} ${n === 1 ? 'unidad' : 'unidades'}`

/** Elegir la cotización o factura y, de ella, los productos y cantidades que se entregan. */
export function TraerProductos({ d, cerrar, poner }: { d: Documento; cerrar: (blanco?: boolean) => void; poner: (p: Partial<Documento>) => void }) {
  const { documentos, terceros, productos } = useDatos()
  const previo = documentos.find((x) => x.id === d.origenId && x.lineas.length)
  const [o, setO] = useState(previo), [cant, setCant] = useState<Record<string, number>>(() => (previo ? cantidadesIniciales(d, previo, documentos) : {})), [q, setQ] = useState(''), [quitar, setQuitar] = useState<Documento>()
  const cliente = (x: Documento) => (x.terceroSnap ?? terceros.find((t) => t.id === x.terceroId))?.nombre ?? 'Sin cliente'
  if (!o) {
    const partes = plano(q).split(/\s+/).filter(Boolean), todas = fuentes(documentos), l = todas.filter((x) => { const t = plano([x.numero, cliente(x), x.asunto, ...x.lineas.map((y) => y.nombre)].join(' ')); return partes.every((p) => t.includes(p)) })
    return <Modal grande titulo="¿Qué vas a entregar?" cerrar={() => cerrar()} pie={<Boton onClick={() => cerrar(true)}>{d.lineas.length ? 'Cancelar' : 'Hacerla en blanco'}</Boton>}><div className="form elegir-prod">
      <p className="tenue">Elige la cotización o factura. Traemos el cliente y los productos.</p>
      {todas.length ? <Texto type="search" aria-label="Buscar cotización o factura" placeholder="Buscar por cliente, número o producto" valor={q} alCambiar={setQ} /> : null}
      {l.length ? <ul className="filas">{l.slice(0, 40).map((x) => { const a = avance(x, documentos); return <li key={x.id}><button type="button" onClick={() => { setO(x); setCant(cantidadesIniciales(d, x, documentos)) }}><span className="ficha-doc"><Petalo color={colorDoc(x.tipo)} /></span>
        <span className="f-prin libre"><b>{cliente(x)}</b><small>{[x.numero, fechaCorta(x.fecha), `${x.lineas.length} ${x.lineas.length === 1 ? 'producto' : 'productos'}`].join(' · ')}</small></span>
        {a.entregado ? <span className={'estado ' + (a.falta ? 'e-ambar' : 'e-verde')}>{a.falta ? `Faltan ${numero(a.falta)}` : 'Entregada'}</span> : null}</button></li> })}</ul>
        : <p className="vacio">{q ? 'Ninguna coincide con la búsqueda.' : 'Aún no tienes cotizaciones o facturas numeradas. Puedes hacer la remisión en blanco.'}</p>}</div></Modal>
  }
  const hecho = entregado(o, documentos, d.id), previas = remisionesDe(o, documentos, d.id), elegidos = o.lineas.filter((l) => cant[l.id] > 0), poner1 = (id: string, n: number) => setCant((c) => ({ ...c, [id]: Math.max(0, +n.toFixed(2)) }))
  const suma = +elegidos.reduce((s, l) => s + cant[l.id], 0).toFixed(2), todos = o.lineas.every((l) => cant[l.id] > 0), nada = o.lineas.every((l) => !pendiente(l, hecho))
  const listo = () => { poner(conSeleccion(d, o, cant, o.entrega?.lugar)); cerrar() }
  return <><Modal grande titulo="Productos que se entregan" cerrar={() => cerrar()} pie={<><Boton onClick={() => setO(undefined)}><ArrowLeft size={17} />Elegir otra</Boton><Boton v="primario" disabled={!elegidos.length} onClick={listo}>{elegidos.length ? `Entregar ${unidades(suma)}` : 'Marca un producto'}</Boton></>}><div className="form elegir-prod">
    <div className="rem-de"><span><b>{cliente(o)}</b><small>{META[o.tipo as 'cotizacion'].nombre} {o.numero}</small></span><button type="button" className="enlace" onClick={() => setCant(Object.fromEntries(o.lineas.map((l) => [l.id, todos ? 0 : cant[l.id] || pendiente(l, hecho) || l.cantidad])))}>{todos ? 'Quitar todos' : 'Marcar todos'}</button></div>
    {nada ? <p className="alerta">Todo lo de {META[o.tipo as 'cotizacion'].femenino ? 'esta' : 'este'} {META[o.tipo as 'cotizacion'].nombre.toLowerCase()} ya está en una remisión. Si quedó mal, corrígela o elimínala aquí.</p> : null}
    {previas.length ? <section><h2>Remisiones hechas</h2><ul className="filas previas">{previas.map((r) => <li key={r.id}><span className="f-prin libre"><b>{r.numero}</b><small>{fechaCorta(r.fecha)}</small></span><Boton onClick={() => corregir(r.id)}><Pencil size={16} />Corregir</Boton><button type="button" className="icono" aria-label={`Eliminar ${r.numero}`} onClick={() => setQuitar(r)}><Trash2 size={18} /></button></li>)}</ul></section> : null}
    <ul className="filas">{o.lineas.map((l) => { const n = cant[l.id] ?? 0, falta = pendiente(l, hecho), img = l.imagen ?? productos.find((p) => p.id === l.productoId)?.imagen
      return <li key={l.id} className={n ? 'puesto' : ''}><button type="button" role="checkbox" aria-checked={n > 0} aria-label={l.nombre} onClick={() => poner1(l.id, n ? 0 : falta || l.cantidad)}><i className="marca-prod">{n ? <Check size={17} /> : null}</i>{img ? <img src={img} alt="" loading="lazy" /> : <span className="sin-foto"><Package size={22} /></span>}
        <span className="f-prin libre"><b>{l.nombre}</b><small className={n > falta && hecho[l.id] >= 0 ? 'pasa' : ''}>{n > falta ? `Pasa lo pendiente: ${falta ? `quedan ${numero(falta)}` : 'ya se entregó todo'}` : hecho[l.id] ? `Entregado ${numero(hecho[l.id])} de ${numero(l.cantidad)}` : `Cantidad: ${numero(l.cantidad)}`}</small></span></button>
        {n ? <span className="cuenta-prod"><button type="button" aria-label={`Quitar uno de ${l.nombre}`} onClick={() => poner1(l.id, n - 1)}><Minus size={18} /></button><Numero aria-label={`Cantidad de ${l.nombre}`} valor={n} alCambiar={(v) => poner1(l.id, v)} /><button type="button" aria-label={`Sumar uno de ${l.nombre}`} onClick={() => poner1(l.id, n + 1)}><Plus size={18} /></button></span> : null}</li> })}</ul>
    <p className="tenue">Después podrás agregar otros productos, escribir las series y cambiar lo que necesites.</p></div></Modal>
    {quitar ? <EliminarDocumento d={quitar} cerrar={() => setQuitar(undefined)} listo={() => setCant(cantidadesIniciales(d, o, documentos.filter((x) => x.id !== quitar.id)))} /> : null}</>
}

/** De dónde sale la remisión, con acceso a cambiar la selección. */
export function OrigenRemision({ d, abrir }: { d: Documento; abrir: () => void }) {
  const { documentos } = useDatos(), o = documentos.find((x) => x.id === d.origenId)
  return <section className="rem-origen"><span className="ficha-doc"><Petalo color={colorDoc(o?.tipo ?? 'cotizacion')} /></span><span className="f-prin libre"><b>{o ? `Sale de ${o.numero ?? 'un documento'}` : 'Traer de una cotización'}</b><small>{o ? 'Marca o quita productos cuando quieras.' : 'Cliente y productos quedan listos.'}</small></span><Boton onClick={abrir}>{o ? 'Cambiar' : 'Elegir'}</Boton></section>
}

const ENVIO: ['transporta' | 'guia' | 'cajas', string, string][] = [['transporta', 'Quién transporta', 'Transportadora o persona'], ['guia', 'Guía o placa', ''], ['cajas', 'Cajas o paquetes', '2 cajas']]
export function DatosEntrega({ d, set, t, completar }: { d: Documento; set: (p: Partial<Documento>) => void; t?: Tercero; completar: (t: Tercero) => void }) {
  const { otra } = destino(d, t), suya = direccionCliente(t), envio = (x: Documento['envio']) => set({ envio: { ...d.envio, ...x } })
  const Opcion = (v: boolean, icono: ReactNode, titulo: string, texto: string) => <button type="button" role="radio" aria-checked={otra === v} onClick={() => envio({ destino: v ? 'otra' : 'cliente' })}>{icono}<span><b>{titulo}</b><small>{texto}</small></span></button>
  return <><section className="donde"><h2>¿Dónde se entrega?</h2>
    <div className="destinos" role="radiogroup" aria-label="Dónde se entrega">{Opcion(false, <Building2 size={20} />, 'En la dirección del cliente', suya || (t ? 'Su ficha no tiene dirección' : 'Primero elige el cliente'))}{Opcion(true, <MapPin size={20} />, 'En otra dirección', 'Bodega, sede u otro lugar')}</div>
    {!otra && t && !suya ? <p className="alerta">Falta la dirección de {t.nombre}. <button type="button" className="enlace" onClick={() => completar(t)}>Agregarla a su ficha</button></p> : null}
    {otra ? <Campo label="Dirección de entrega"><Area filas={2} valor={d.entrega?.lugar} alCambiar={(lugar) => set({ entrega: { ...d.entrega, lugar } })} placeholder="Dirección, barrio y ciudad" /></Campo> : null}
    <div className="rejilla"><Campo label="Quién recibe"><Texto valor={d.envio?.recibe} alCambiar={(recibe) => envio({ recibe })} placeholder="Nombre y cargo" /></Campo><Campo label="Teléfono de quien recibe"><Texto type="tel" valor={d.envio?.telefono} alCambiar={(telefono) => envio({ telefono })} /></Campo>
      <Campo label="Nota para la entrega" ancho ayuda="Sale resaltada en el documento."><Area filas={2} valor={d.envio?.indicaciones} alCambiar={(indicaciones) => envio({ indicaciones })} placeholder="Entregar en el segundo piso, de 8 a 12. Preguntar por almacén." /></Campo></div></section>
  <section><h2>Transporte (opcional)</h2><div className="rejilla">{ENVIO.map(([k, l, ej]) => <Campo key={k} label={l}><Texto valor={d.envio?.[k]} alCambiar={(v) => envio({ [k]: v })} placeholder={ej} /></Campo>)}</div></section></>
}
