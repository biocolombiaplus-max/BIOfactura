import { DibujarFirma } from './Firmas'
import { useEffect, useRef, useState } from 'react'
import { Check, Circle, Download, Upload } from 'lucide-react'
import type { Cuenta, Empresa, Resolucion } from '../domain/types'
import { preparacionDian } from '../domain/dian'
import { hoy } from '../domain/formato'
import { combinarEmpresa, META, TIPOS_COMERCIALES } from '../domain/documentos'
import { elegirEmpresa, exportar, guardar, hayNube, importar, useDatos } from '../data/store'
import { empresaVacia } from '../data/empresa'
import { CamposIdentidad } from './fichas'
import { Area, aviso, Boton, Campo, Clave, descargar, Elegir, ir, SubirImagen, Texto } from './kit'

export const respaldar = () => { descargar(new Blob([exportar()], { type: 'application/json' }), `respaldo-bio-colombia-plus-${hoy()}.json`); localStorage.setItem('respaldo', hoy()); aviso('Respaldo descargado. Guárdalo en un lugar seguro.') }

export function FormEmpresa({ nueva }: { nueva?: boolean }) {
  const { empresa, empresas } = useDatos(), [e, setE] = useState<Empresa>(() => (nueva ? empresaVacia() : empresa!)), inicio = useRef(e)
  // Si otro equipo cambió la empresa y aquí no se ha tocado nada, el formulario se actualiza.
  useEffect(() => { if (!nueva && empresa && e === inicio.current) { inicio.current = empresa; setE(empresa) } }, [empresa])
  const set = (p: Partial<Empresa>) => setE((x) => ({ ...x, ...p }))
  const cuenta = (id: string, p: Partial<Cuenta>) => set({ cuentas: e.cuentas!.map((q) => (q.id === id ? { ...q, ...p } : q)) })
  const ok = () => {
    if (e.cuentas?.some((q) => !q.banco.trim() || !(q.numero.trim() || q.llave))) return aviso('Cada cuenta necesita el banco y un número o una llave.', true)
    if (!e.nombre.trim() || !e.numeroId) return aviso('Escribe al menos el nombre y el número de identificación.', true)
    guardar('empresas', combinarEmpresa(inicio.current, e, empresas.find((x) => x.id === e.id))); if (nueva) { elegirEmpresa(e.id); ir('') } aviso('Empresa guardada')
  }
  return <div className="form ancho-form">
    <section><h2>Identidad</h2><div className="rejilla">
      <Campo label={e.tipoPersona === 'natural' ? 'Nombre completo, como en el RUT' : 'Razón social'} ancho><Texto valor={e.nombre} alCambiar={(nombre) => set({ nombre })} /></Campo>
      <Campo label="Nombre comercial" ancho><Texto valor={e.nombreComercial} alCambiar={(nombreComercial) => set({ nombreComercial })} /></Campo>
      <CamposIdentidad x={e} set={set} />
      <Campo label="WhatsApp"><Texto valor={e.whatsapp} alCambiar={(whatsapp) => set({ whatsapp })} /></Campo>
      <Campo label="Página web"><Texto valor={e.web} alCambiar={(web) => set({ web })} /></Campo>
      <Campo label={e.tipoPersona === 'natural' ? 'Quien firma' : 'Representante legal'}><Texto valor={e.representante} alCambiar={(representante) => set({ representante })} /></Campo>
      <Campo label="Cédula de quien firma"><Texto valor={e.cedulaRepresentante} alCambiar={(v) => set({ cedulaRepresentante: v.replace(/\D/g, '') })} /></Campo>
    </div></section>
    <section><h2>Imagen</h2><div className="rejilla">
      <div className="campo ancho"><span>Logo</span><SubirImagen valor={e.logo} texto="Subir logo" max={1200} alCambiar={(logo) => set({ logo })} /></div>
      <div className="campo ancho"><span>Firma escaneada, con fondo blanco o transparente</span><SubirImagen valor={e.firma ?? undefined} texto="Subir firma" alCambiar={(firma) => set({ firma: firma ?? null })} /><div><DibujarFirma alFirmar={(firma) => set({ firma })} /></div></div>
      <Campo label="Color principal"><input type="color" value={e.colorPrimario} onChange={(x) => set({ colorPrimario: x.target.value })} /></Campo>
      <Campo label="Color de acento"><input type="color" value={e.colorAcento} onChange={(x) => set({ colorAcento: x.target.value })} /></Campo>
    </div></section>
    <section><h2>Cuentas para recibir pagos</h2><p className="tenue">Salen en cotizaciones, facturas y cuentas de cobro, con un QR para que el cliente envíe el soporte a tu WhatsApp.</p>
      {(e.cuentas ?? []).map((q, i) => <article className="linea" key={q.id}><div className="rejilla">
        <Campo label="Banco"><Texto valor={q.banco} alCambiar={(banco) => cuenta(q.id, { banco })} /></Campo>
        <Campo label="Tipo de cuenta"><Elegir valor={q.tipo} alCambiar={(tipo) => cuenta(q.id, { tipo })} opciones={['Ahorros', 'Corriente', 'Depósito'].map((x) => [x, x])} /></Campo>
        <Campo label="Número de cuenta"><Texto valor={q.numero} alCambiar={(numero) => cuenta(q.id, { numero })} /></Campo>
        <Campo label="Llave Bre-B"><Texto valor={q.llave} alCambiar={(llave) => cuenta(q.id, { llave: llave.trim() })} /></Campo>
        <Campo label="A nombre de"><Texto valor={q.titular} alCambiar={(titular) => cuenta(q.id, { titular })} /></Campo>
        <Campo label="Color"><input type="color" value={q.color} onChange={(x) => cuenta(q.id, { color: x.target.value })} /></Campo></div>
        <Boton v="peligro" aria-label={`Quitar cuenta ${i + 1}`} onClick={() => set({ cuentas: e.cuentas!.filter((x) => x.id !== q.id) })}>Quitar cuenta</Boton></article>)}
      <div><Boton onClick={() => set({ cuentas: [...(e.cuentas ?? []), { id: crypto.randomUUID(), banco: '', tipo: 'Ahorros', numero: '', titular: e.nombre, color: e.colorPrimario }] })}>Agregar cuenta</Boton></div>
      <Campo label="Mensaje sobre los pagos"><Area valor={e.notaPago} alCambiar={(notaPago) => set({ notaPago })} /></Campo></section>
    <section><h2>Textos que se repiten</h2>
      <Campo label="Condiciones de las cotizaciones"><Area valor={e.condicionesCotizacion} alCambiar={(condicionesCotizacion) => set({ condicionesCotizacion })} filas={5} /></Campo>
      <Campo label="Observación en las facturas"><Area valor={e.notaFactura} alCambiar={(notaFactura) => set({ notaFactura })} filas={2} /></Campo></section>
    {!nueva ? <section><details><summary>Numeración de los documentos</summary><div className="tabla-num">{TIPOS_COMERCIALES.map((t) => <div key={t}><span>{META[t].nombre}</span>
      <Texto aria-label={`Prefijo de ${META[t].nombre}`} valor={e.numeracion[t].prefijo} alCambiar={(v) => set({ numeracion: { ...e.numeracion, [t]: { ...e.numeracion[t], prefijo: v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) } } })} />
      <input type="number" min={1} aria-label={`Siguiente número de ${META[t].nombre}`} value={e.numeracion[t].siguiente} onChange={(x) => set({ numeracion: { ...e.numeracion, [t]: { ...e.numeracion[t], siguiente: Math.max(1, Math.floor(+x.target.value) || 1) } } })} /></div>)}</div></details></section> : null}
    <div className="fijo-abajo"><Boton v="primario" onClick={ok}>{nueva ? 'Crear empresa' : 'Guardar empresa'}</Boton></div>
  </div>
}

export const Restaurar = () => <label className="btn btn-normal"><Upload size={17} />Restaurar respaldo<input type="file" accept=".json,application/json" className="oculto" onChange={async (x) => { const f = x.target.files?.[0]; x.target.value = ''; if (f) try { await importar(await f.text()); aviso('Respaldo restaurado') } catch (er) { aviso((er as Error).message, true) } }} /></label>

export function Respaldo() {
  return <section className="bloque"><h2>Copia de seguridad</h2><p>{hayNube ? 'Tus datos están en la nube. Descarga una copia de vez en cuando por seguridad.' : 'Tus datos viven solo en este navegador. Si lo limpias o cambias de equipo, los recuperas con este archivo.'} Contiene datos de tus clientes: guárdalo en un lugar privado.</p>
    <div className="grupo-bot"><Boton v="primario" onClick={respaldar}><Download size={17} />Descargar respaldo</Boton>
      <Restaurar /></div></section>
}

const RES: Resolucion = { numero: '', fecha: '', prefijo: '', desde: 1, hasta: 1, vigenciaDesde: '', vigenciaHasta: '', claveTecnica: '' }
export function Dian() {
  const { empresa } = useDatos(), [dian, setD] = useState(empresa!.dian), r = dian.resolucion ?? RES
  const rev = preparacionDian(empresa!, hoy()), listos = rev.filter((x) => x.ok).length
  const res = (p: Partial<Resolucion>) => setD({ ...dian, resolucion: { ...r, ...p } })
  const ok = () => {
    if (r.numero && (!r.vigenciaDesde || !r.vigenciaHasta || r.hasta < r.desde)) return aviso('Completa el rango y las fechas de vigencia de la resolución.', true)
    guardar('empresas', { ...empresa!, dian: { ...dian, resolucion: r.numero ? r : undefined } }); aviso('Configuración DIAN guardada')
  }
  return <div className="pagina"><h1>Facturación electrónica</h1>
    <p className="alerta">Hoy la app prepara la factura, calcula el CUFE y crea el XML. <b>Todavía no firma ni transmite a la DIAN</b>, así que sus facturas son de control interno.</p>
    <section className="bloque"><h2>Preparación: {listos} de {rev.length}</h2><ul className="revision">{rev.map((x) => <li key={x.texto} className={x.ok ? 'ok' : ''}>{x.ok ? <Check size={18} aria-label="Listo" /> : <Circle size={18} aria-label="Pendiente" />}{x.texto}</li>)}</ul></section>
    <section className="bloque form"><h2>Resolución de numeración</h2><p className="tenue">La solicitas en el portal de la DIAN (MUISCA). Copia aquí los datos tal como aparecen.</p><div className="rejilla">
      <Campo label="Número de resolución"><Texto valor={r.numero} alCambiar={(v) => res({ numero: v.replace(/\D/g, '') })} /></Campo>
      <Campo label="Fecha"><Texto type="date" valor={r.fecha} alCambiar={(fecha) => res({ fecha })} /></Campo>
      <Campo label="Prefijo"><Texto valor={r.prefijo} alCambiar={(v) => res({ prefijo: v.toUpperCase().slice(0, 4) })} /></Campo>
      <Campo label="Clave técnica"><Texto valor={r.claveTecnica} alCambiar={(v) => res({ claveTecnica: v.trim() })} /></Campo>
      <Campo label="Desde"><Texto type="number" valor={String(r.desde)} alCambiar={(v) => res({ desde: +v })} /></Campo>
      <Campo label="Hasta"><Texto type="number" valor={String(r.hasta)} alCambiar={(v) => res({ hasta: +v })} /></Campo>
      <Campo label="Vigente desde"><Texto type="date" valor={r.vigenciaDesde} alCambiar={(vigenciaDesde) => res({ vigenciaDesde })} /></Campo>
      <Campo label="Vigente hasta"><Texto type="date" valor={r.vigenciaHasta} alCambiar={(vigenciaHasta) => res({ vigenciaHasta })} /></Campo></div>
      <h2>Software</h2><p className="tenue">Se obtiene al registrar un software propio en el ambiente de habilitación.</p><div className="rejilla">
        <Campo label="Identificador del software"><Texto valor={dian.softwareId} alCambiar={(v) => setD({ ...dian, softwareId: v.trim() })} /></Campo>
        <Campo label="PIN del software"><Clave etiqueta="PIN del software" autoComplete="off" valor={dian.pin} alCambiar={(v) => setD({ ...dian, pin: v.trim() })} /></Campo>
        <Campo label="Ambiente"><Elegir valor={dian.ambiente} alCambiar={(v) => setD({ ...dian, ambiente: v as 'pruebas' })} opciones={[['pruebas', 'Pruebas (habilitación)'], ['produccion', 'Producción']]} /></Campo></div>
      <Boton v="primario" onClick={ok}>Guardar configuración</Boton></section>
  </div>
}
