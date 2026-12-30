import { useRef, useState } from 'react'
import { Download, MessageCircle, Minus, Pencil, Plus, Printer } from 'lucide-react'
import type { Documento, Empresa, Rotulo, Tercero } from '../domain/types'
import { datosRotulo, MARCAS_CAJA, MAX_CAJAS, TAMANOS } from '../domain/rotulo'
import { direccionCliente } from '../domain/remision'
import { guardar, leer, useDatos } from '../data/store'
import { generarRotulos } from '../pdf/generar'
import { Area, aviso, Boton, Campo, descargar, Modal, Numero, Texto } from './kit'
import { Vista } from './Vista'

/** Rótulos listos para pegar en las cajas, con vista previa. Lo elegido queda guardado en el documento para volver a imprimir. */
export function RotulosCajas({ d, e, t, cerrar, corregir, alCambiar }: { corregir: () => void; d: Documento; e: Empresa; t?: Tercero; cerrar: () => void; alCambiar: (d: Documento) => void }) {
  const { documentos, terceros } = useDatos(), [x, setX] = useState<Rotulo>(d.rotulo ?? {}), set = (p: Rotulo) => setX((y) => ({ ...y, ...p }))
  // Una remisión que quedó sin dirección se completa aquí mismo. Si el cliente ya la tiene en su ficha, llega escrita.
  const [sinDir] = useState(() => !datosRotulo(d, t, documentos).direccion.trim()), ficha = terceros.find((y) => y.id === d.terceroId), deFicha = direccionCliente(ficha), [dir, setDir] = useState(deFicha)
  const completa: Partial<Documento> = d.tipo !== 'remision' || !sinDir ? {} : ficha && deFicha && dir === deFicha ? { terceroSnap: { ...(d.terceroSnap ?? ficha), direccion: ficha.direccion, municipio: ficha.municipio }, envio: { ...d.envio, destino: 'cliente' } } : { entrega: { ...d.entrega, lugar: dir }, envio: { ...d.envio, destino: 'otra' } }
  const doc: Documento = { ...d, rotulo: x, ...completa }, r = datosRotulo(doc, doc.terceroSnap ?? t, documentos), clave = JSON.stringify([r, e.actualizado]), hecho = useRef<{ clave: string; pdf: Promise<Blob> }>(undefined)
  // La vista previa y el archivo son el mismo PDF: al compartir ya está listo.
  const crear = () => { if (hecho.current?.clave !== clave) hecho.current = { clave, pdf: generarRotulos(doc, e, r) }; return hecho.current.pdf }
  const escribe = d.tipo === 'factura' && (!r.de || sinDir), falta = !r.nombre ? 'Este documento no tiene cliente.' : !r.direccion.trim() ? 'Falta la dirección de entrega.' : ''
  const recordar = () => { const ultimo = leer().documentos.find((y) => y.id === d.id) ?? d; const nuevo = { ...ultimo, rotulo: x, ...completa }; if (JSON.stringify(ultimo) !== JSON.stringify(nuevo)) alCambiar(guardar('documentos', nuevo)) }
  const nombre = `Rotulos-${d.numero}.pdf`, falla = (er: unknown) => aviso('No se pudo crear el PDF: ' + (er as Error).message, true)
  const bajar = async () => { try { descargar(await crear(), nombre); recordar() } catch (er) { falla(er) } }
  const compartir = async (chat?: boolean) => {
    try {
      const f = new File([await crear()], nombre, { type: 'application/pdf' }); recordar()
      if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }) } catch { /* cancelado */ } } else { descargar(f, nombre); if (chat) window.open('https://web.whatsapp.com/', '_blank', 'noopener'); aviso(chat ? 'PDF descargado: adjúntalo en el chat de WhatsApp.' : 'PDF descargado. Ábrelo para imprimirlo.') }
    } catch (er) { falla(er) }
  }
  const cajas = (n: number) => set({ cajas: Math.min(MAX_CAJAS, Math.max(1, Math.round(n))) })
  return <Modal grande titulo="Rótulos para las cajas" cerrar={cerrar} pie={<><Boton className="solo-icono" aria-label="Descargar" disabled={!!falta} onClick={bajar}><Download size={19} /></Boton><Boton disabled={!!falta} onClick={() => compartir()}><Printer size={17} />Imprimir</Boton><Boton v="primario" disabled={!!falta} onClick={() => compartir(true)}><MessageCircle size={17} />WhatsApp</Boton></>}><div className="form rotulos">
    <section className="rot-cajas"><span><b>¿Cuántas cajas son?</b><small>Un rótulo por caja, ya numerado.</small></span><span className="cuenta-prod"><button type="button" aria-label="Una caja menos" onClick={() => cajas(r.cajas - 1)}><Minus size={18} /></button><Numero aria-label="Número de cajas" valor={r.cajas} alCambiar={(n) => { if (n >= 1) cajas(n) }} /><button type="button" aria-label="Una caja más" onClick={() => cajas(r.cajas + 1)}><Plus size={18} /></button></span></section>
    <section><h2>Tamaño</h2><div className="tamanos" role="radiogroup" aria-label="Tamaño del rótulo">{Object.entries(TAMANOS).map(([k, m]) => <button key={k} type="button" role="radio" aria-checked={r.tamano === k} onClick={() => set({ tamano: k as Rotulo['tamano'] })}><b>{m.nombre}</b><small>{m.ayuda}</small></button>)}</div></section>
    <section><h2>Avisos en la caja</h2><div className="avisos-caja">{MARCAS_CAJA.map(([k, m]) => <button key={k} type="button" aria-pressed={r.marcas.includes(k)} onClick={() => set({ marcas: r.marcas.includes(k) ? r.marcas.filter((y) => y !== k) : [...r.marcas, k] })}>{m}</button>)}</div></section>
    <section><h2>Destinatario</h2>
      {escribe ? <><p><b>{r.nombre}</b></p><Campo label="Dirección de entrega"><Area filas={2} valor={r.direccion} alCambiar={(direccion) => set({ direccion })} placeholder="Dirección, barrio y ciudad" /></Campo><div className="rejilla"><Campo label="Quién recibe"><Texto valor={r.recibe} alCambiar={(recibe) => set({ recibe })} /></Campo><Campo label="Teléfono"><Texto type="tel" valor={r.telefono} alCambiar={(telefono) => set({ telefono })} /></Campo></div></>
        : sinDir && d.tipo === 'remision' ? <><p><b>{r.nombre}</b></p><Campo label="Dirección de entrega" ayuda="También queda guardada en la remisión."><Area filas={2} valor={dir} alCambiar={setDir} placeholder="Dirección, barrio y ciudad" /></Campo></>
        : <div className="rot-destino"><span><b>{r.nombre}</b>{r.direccion || 'Sin dirección'}{r.recibe || r.telefono ? <small>{[r.recibe, r.telefono].filter(Boolean).join(' · ')}</small> : null}{r.de ? <small>Tomado de {r.de}</small> : null}</span>{d.tipo === 'remision' ? <Boton onClick={corregir}><Pencil size={16} />Corregir</Boton> : null}</div>}
      {falta ? <p className="alerta">{falta}</p> : null}</section>
    <section className="rejilla"><Campo label="Peso por caja (opcional)"><Texto valor={r.peso} alCambiar={(peso) => set({ peso })} placeholder="12 kg" /></Campo><label className="check"><input type="checkbox" checked={r.contenido} onChange={(y) => set({ contenido: y.target.checked })} />Mostrar el contenido</label></section>
    {r.contenido ? <p className="tenue">Con equipos costosos es más seguro no decir qué hay en la caja.</p> : null}
    {falta ? null : <section><h2>Así quedan</h2><Vista crear={crear} clave={clave} /></section>}
  </div></Modal>
}
