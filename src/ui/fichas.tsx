import { useState } from 'react'
import type { Condicion, Identidad, Producto, TarifaIva, Tercero, TipoId } from '../domain/types'
import { dv, TIPOS_ID } from '../domain/formato'
import { ESTADOS } from '../domain/estado'
import { guardar, leer, useDatos } from '../data/store'
import { Area, aviso, Boton, Campo, Elegir, Modal, Municipio, Foto, Numero, Texto } from './kit'

const nuevo = (empresaId: string) => ({ id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '' })
export const terceroNuevo = (empresaId: string, rol: Tercero['rol'], nombre = ''): Tercero => ({ ...nuevo(empresaId), nombre, rol, tipoPersona: 'juridica', tipoId: '31', numeroId: '', responsableIva: 'sin_definir', responsabilidades: ['R-99-PN'] })
/** Nuevo o usado. En un usado sin aclaraciones el documento dice que está 100 % operativo. */
export function EstadoEquipo({ x, set }: { x: { condicion?: Condicion; condicionNota?: string }; set: (p: { condicion?: Condicion; condicionNota?: string }) => void }) {
  return <div className="form estado-equipo"><Campo label="Estado del equipo"><Elegir valor={x.condicion ?? ''} alCambiar={(v) => set({ condicion: v as Condicion })} opciones={ESTADOS} /></Campo>
    {x.condicion === 'usado' ? <Campo label="¿Hay algo que aclarar? (opcional)" ayuda={x.condicionNota?.trim() ? 'El documento informa esta situación y no dice que todo esté perfecto.' : 'Vacío: el documento dice que está usado, 100 % operativo y que todo funciona perfectamente.'}><Area filas={2} valor={x.condicionNota} alCambiar={(condicionNota) => set({ condicionNota })} placeholder="Ejemplo: rayón en la tapa lateral, no afecta el funcionamiento" /></Campo> : null}</div>
}
export const productoNuevo = (empresaId: string, nombre = ''): Producto => ({ ...nuevo(empresaId), codigo: '', nombre, categoria: 'Equipos médicos', tipo: 'producto', precio: 0, iva: leer().empresas.find((e) => e.id === empresaId)?.responsableIva === 'si' ? 19 : 'EXC', unidad: 'Unidad' })

export const CATEGORIAS = ['Equipos médicos', 'Laboratorio', 'Odontología', 'Insumos', 'Software', 'Marketing digital', 'Servicios']
export const IVAS: [string, string][] = [['19', '19%'], ['5', '5%'], ['0', '0% (exento)'], ['EXC', 'Excluido / sin IVA']]
export const aIva = (s: string): TarifaIva => (s === 'EXC' ? 'EXC' : (Number(s) as TarifaIva))
const UNIDADES = ['Unidad', 'Caja', 'Paquete', 'Kit', 'Par', 'Litro', 'Galón', 'Kilogramo', 'Metro', 'Hora', 'Día', 'Mes', 'Proyecto', 'Servicio']

export function CamposIdentidad<T extends Identidad>({ x, set }: { x: T; set: (p: Partial<Identidad>) => void }) {
  // Error común: escribir el dígito de verificación pegado al número.
  const n = x.numeroId, pegado = x.tipoId === '31' && n.length >= (x.tipoPersona === 'natural' ? 8 : 10) && n.slice(-1) === dv(n.slice(0, -1))
  return <>
    <Campo label="Tipo de persona"><Elegir valor={x.tipoPersona} alCambiar={(v) => set({ tipoPersona: v as T['tipoPersona'], tipoId: v === 'juridica' ? '31' : x.tipoId })} opciones={[['juridica', 'Empresa (jurídica)'], ['natural', 'Persona natural']]} /></Campo>
    <Campo label="Tipo de documento"><Elegir valor={x.tipoId} alCambiar={(v) => set({ tipoId: v as TipoId })} opciones={Object.entries(TIPOS_ID).sort((a, b) => (a[0] === '31' ? -1 : b[0] === '31' ? 1 : +a[0] - +b[0]))} /></Campo>
    <Campo label="Número" ayuda={x.tipoId === '31' ? (x.numeroId ? `Dígito de verificación: ${dv(x.numeroId)}` : 'Sin dígito de verificación') : undefined}>
      <Texto valor={x.numeroId} alCambiar={(v) => set({ numeroId: ['31', '13'].includes(x.tipoId) ? v.split('-')[0].replace(/\D/g, '') : v.trim() })} inputMode={['31', '13'].includes(x.tipoId) ? 'numeric' : 'text'} /></Campo>
    {pegado ? <p className="alerta ancho" role="alert">¿Escribiste también el dígito de verificación? Si tu NIT es <b>{n.slice(0, -1)}-{n.slice(-1)}</b>, el número va sin el último dígito. <button type="button" className="enlace" onClick={() => set({ numeroId: n.slice(0, -1) })}>Corregir a {n.slice(0, -1)}-{n.slice(-1)}</button></p> : null}
    <Campo label="Teléfono o WhatsApp"><Texto type="tel" valor={x.telefono} alCambiar={(v) => set({ telefono: v })} /></Campo>
    <Campo label="Correo"><Texto type="email" valor={x.correo} alCambiar={(v) => set({ correo: v.trim() })} /></Campo>
    <Campo label="Municipio"><Municipio valor={x.municipio} alCambiar={(v) => set({ municipio: v })} /></Campo>
    <Campo label="Dirección" ancho><Texto valor={x.direccion} alCambiar={(v) => set({ direccion: v })} /></Campo>
    <Campo label="¿Responsable de IVA?" ayuda="RUT casilla 53: 48 = sí, 49 = no"><Elegir valor={x.responsableIva} alCambiar={(v) => set({ responsableIva: v as T['responsableIva'] })} opciones={[['sin_definir', 'No lo sé'], ['si', 'Sí'], ['no', 'No']]} /></Campo>
    <Campo label="Responsabilidad fiscal"><Elegir valor={x.responsabilidades[0] ?? 'R-99-PN'} alCambiar={(v) => set({ responsabilidades: [v] })} opciones={[['R-99-PN', 'Ninguna especial'], ['O-13', 'Gran contribuyente'], ['O-15', 'Autorretenedor'], ['O-23', 'Agente de retención IVA'], ['O-47', 'Régimen simple']]} /></Campo>
  </>
}

export function FichaTercero({ inicial, cerrar, alGuardar }: { inicial: Tercero; cerrar: () => void; alGuardar?: (t: Tercero) => void }) {
  const [t, setT] = useState(inicial), { terceros } = useDatos()
  const set = (p: Partial<Tercero>) => setT((t) => ({ ...t, ...p }))
  const repetido = t.numeroId && terceros.find((o) => o.id !== t.id && o.numeroId === t.numeroId)
  const ok = () => {
    if (!t.nombre.trim()) return aviso('Escribe el nombre o la razón social.', true)
    if (repetido) return aviso(`Ese número ya está registrado: ${repetido.nombre}.`, true)
    const g = guardar('terceros', { ...t, nombre: t.nombre.trim() }); aviso('Contacto guardado'); alGuardar?.(g); cerrar()
  }
  return <Modal grande titulo={inicial.actualizado ? t.nombre : 'Nuevo contacto'} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}>Guardar contacto</Boton></>}>
    <div className="rejilla">
      <Campo label="Nombre o razón social" ancho><Texto valor={t.nombre} alCambiar={(nombre) => set({ nombre })} autoFocus /></Campo>
      <Campo label="Es"><Elegir valor={t.rol} alCambiar={(v) => set({ rol: v as Tercero['rol'] })} opciones={[['cliente', 'Cliente'], ['proveedor', 'Proveedor'], ['ambos', 'Cliente y proveedor']]} /></Campo>
      <CamposIdentidad x={t} set={set} />
      <Campo label="Persona de contacto"><Texto valor={t.contacto} alCambiar={(contacto) => set({ contacto })} /></Campo>
      <Campo label="Notas internas" ancho><Area valor={t.notas} alCambiar={(notas) => set({ notas })} filas={2} /></Campo>
    </div>
  </Modal>
}

export function FichaProducto({ inicial, cerrar, alGuardar }: { inicial: Producto; cerrar: () => void; alGuardar?: (p: Producto) => void }) {
  const [p, setP] = useState(inicial), { empresa } = useDatos()
  const set = (x: Partial<Producto>) => setP((p) => ({ ...p, ...x })) // La foto llega después de leerse: no puede pisar lo que se escribió mientras tanto.
  const ok = () => { if (!p.nombre.trim()) return aviso('Escribe el nombre.', true); const g = guardar('productos', { ...p, nombre: p.nombre.trim() }); aviso('Producto guardado'); alGuardar?.(g); cerrar() }
  const equipo = p.tipo === 'producto'
  return <Modal grande titulo={inicial.actualizado ? p.nombre : 'Nuevo producto o servicio'} cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}>Guardar producto</Boton></>}>
    <div className="producto-top"><Foto valor={p.imagen} alCambiar={(imagen) => set({ imagen })} /><div className="form">
      <Campo label="Nombre"><Texto valor={p.nombre} alCambiar={(nombre) => set({ nombre })} autoFocus /></Campo>
      <Campo label="Descripción para los documentos"><Area valor={p.descripcion} alCambiar={(descripcion) => set({ descripcion })} filas={5} /></Campo></div></div>
    <div className="rejilla">
      <Campo label="Tipo"><Elegir valor={p.tipo} alCambiar={(v) => set({ tipo: v as Producto['tipo'], unidad: v === 'servicio' ? 'Servicio' : 'Unidad' })} opciones={[['producto', 'Producto o equipo'], ['servicio', 'Servicio']]} /></Campo>
      <Campo label="Categoría"><Elegir valor={p.categoria} alCambiar={(categoria) => set({ categoria })} opciones={CATEGORIAS.map((c) => [c, c])} /></Campo>
      <Campo label="Precio de venta sin IVA"><Numero prefijo="$" valor={p.precio} alCambiar={(precio) => set({ precio })} /></Campo>
      <Campo label="Costo" ayuda="Solo lo ves tú"><Numero prefijo="$" valor={p.costo} alCambiar={(costo) => set({ costo })} /></Campo>
      {empresa?.responsableIva !== 'no' ? <Campo label="IVA"><Elegir valor={String(p.iva)} alCambiar={(v) => set({ iva: aIva(v) })} opciones={IVAS} /></Campo> : null}
      <Campo label="Unidad"><Elegir valor={p.unidad} alCambiar={(unidad) => set({ unidad })} opciones={UNIDADES.map((u) => [u, u])} /></Campo>
      <Campo label="Código o referencia"><Texto valor={p.codigo} alCambiar={(codigo) => set({ codigo })} /></Campo>
      {equipo ? <>
        <Campo label="Marca"><Texto valor={p.marca} alCambiar={(marca) => set({ marca })} /></Campo>
        <Campo label="Modelo"><Texto valor={p.modelo} alCambiar={(modelo) => set({ modelo })} /></Campo>
        <Campo label="Registro INVIMA"><Texto valor={p.invima} alCambiar={(invima) => set({ invima })} /></Campo>
        <Campo label="Garantía"><Texto valor={p.garantia} alCambiar={(garantia) => set({ garantia })} placeholder="12 meses" /></Campo>
        <div className="ancho"><EstadoEquipo x={p} set={set} /></div></> : null}
    </div>
  </Modal>
}
/** Texto técnico que acompaña al producto en cotizaciones y facturas. */
/** Descripción y ficha técnica. La marca y el modelo no se repiten si ya están escritos en la descripción. */
const falta = (p: Producto, x?: string) => !!x?.trim() && !(p.descripcion ?? '').toLowerCase().includes(x.trim().toLowerCase())
export const detalleDe = (p: Producto) => [p.descripcion, [falta(p, p.marca) && `Marca ${p.marca}`, falta(p, p.modelo) && `modelo ${p.modelo}`, p.invima && `INVIMA ${p.invima}`, p.garantia && `garantía ${p.garantia}`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())].filter(Boolean).join('\n')
