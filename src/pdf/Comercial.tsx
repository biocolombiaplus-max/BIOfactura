import { Fragment, type ReactNode } from 'react'
import { Document, Image, Page, Text, View } from '@react-pdf/renderer'
import type { Documento, Empresa, Linea, Tercero } from '../domain/types'
import { totales, totalLinea, usaValor } from '../domain/calculo'
import { filasEntrega } from '../domain/entrega'
import { destino } from '../domain/remision'
import { estadoTexto } from '../domain/estado'
import { META, pideCobro, telefonoTexto, sinTercero } from '../domain/documentos'
import { CONCEPTOS, esElectronico, MEDIOS_PAGO } from '../domain/dian'
import { enParrafos, enLetras, fechaLarga, idTexto, nombreVisible, numero, pesos } from '../domain/formato'
import type { TipoComercial } from '../domain/types'
import { Encabezado, Ficha, Firma, GRIS, LINEA, Marca, Petalos, Pie, s, tinte } from './base'

export interface Extras { compacto?: boolean; qr?: string; qrSoporte?: string; codigo?: string; origen?: Documento }
const nombreIva = (t: Linea['iva']) => (t === 'EXC' ? 'Excl.' : `${t}%`)

const Marco = ({ src, lado }: { src: string; lado: number }) => <View style={{ width: lado, height: lado, borderWidth: 0.8, borderColor: LINEA, borderRadius: 5, padding: 5, backgroundColor: '#fff' }}><Image src={src} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></View>

/** Sello de equipo nuevo o usado, con su aclaración. */
function Condicion({ l, e }: { l: Linea; e: Empresa }) {
  const x = estadoTexto(l)
  if (!x) return null
  const c = x.aclara ? '#A2461A' : l.condicion === 'usado' ? '#3E7420' : e.colorPrimario
  return <View style={{ marginTop: 2, marginBottom: 3 }}>
    <Text style={{ alignSelf: 'flex-start', fontSize: 7.2, fontWeight: 700, color: c, backgroundColor: tinte(c, 0.1), paddingVertical: 1.5, paddingHorizontal: 6, borderRadius: 7 }}>{x.sello}</Text>
    {x.frase ? <Text style={{ fontSize: 7.8, lineHeight: 1.3, marginTop: 2 }}>{x.frase}</Text> : null}
  </View>
}

export function TablaItems({ lineas, e, imagenes, sinPrecios, serif, compacto }: { compacto?: boolean; lineas: Linea[]; e: Empresa; imagenes?: boolean; sinPrecios?: boolean; serif?: boolean }) {
  const conIva = lineas.some((l) => l.iva !== 'EXC') && !sinPrecios, conDesc = lineas.some((l) => l.descuento > 0) && !sinPrecios
  const W = { n: 20, cant: 58, precio: 76, desc: 36, iva: 34, total: 82 }
  const conFotos = !!imagenes && lineas.some((l) => l.imagen)
  const cifras = (l: Linea) => <>
      <View style={{ width: W.cant, alignItems: 'flex-end' }}><Text>{numero(l.cantidad)}</Text><Text style={s.etiqueta}>{l.unidad}</Text></View>
      {!sinPrecios && <><Text style={{ width: W.precio, textAlign: 'right' }}>{pesos(l.precio)}</Text>
        {conDesc && <Text style={{ width: W.desc, textAlign: 'right' }}>{l.descuento ? `${numero(l.descuento)}%` : '–'}</Text>}
        {conIva && <Text style={{ width: W.iva, textAlign: 'right' }}>{nombreIva(l.iva)}</Text>}
        <Text style={[s.negrita, { width: W.total, textAlign: 'right' }]}>{pesos(totalLinea(l).base)}</Text></>}
  </>
  const th = { color: '#fff', fontWeight: 600 as const, fontSize: 7.8 }
  return <View style={{ marginBottom: compacto ? 6 : 12, fontFamily: 'Franklin', fontSize: 8.6, lineHeight: compacto ? 1.27 : 1.4, marginTop: serif ? 6 : 0 }}>
    <View fixed style={[s.fila, { backgroundColor: e.colorPrimario, paddingVertical: 6, paddingHorizontal: 8, gap: 6 }]}>
      {!conFotos && <Text style={[th, { width: W.n }]}>N.º</Text>}<Text style={[th, { flex: 1 }]}>Descripción</Text>
      <Text style={[th, { width: W.cant, textAlign: 'right' }]}>Cantidad</Text>
      {!sinPrecios && <><Text style={[th, { width: W.precio, textAlign: 'right' }]}>Valor unitario</Text>
        {conDesc && <Text style={[th, { width: W.desc, textAlign: 'right' }]}>Dto.</Text>}
        {conIva && <Text style={[th, { width: W.iva, textAlign: 'right' }]}>IVA</Text>}
        <Text style={[th, { width: W.total, textAlign: 'right' }]}>Subtotal</Text></>}
    </View>
    {!conFotos && lineas.map((l, i) => <View key={l.id} wrap={(l.detalle?.length ?? 0) > 700} style={[s.fila, { paddingVertical: 7, paddingHorizontal: 8, gap: 6, borderBottomWidth: 0.6, borderBottomColor: LINEA }]}>
      <Text style={{ width: W.n, color: GRIS }}>{i + 1}</Text>
      <View style={[s.fila, { flex: 1, gap: 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.negrita}>{l.nombre}</Text>
          {l.codigo ? <Text style={s.etiqueta}>Ref. {l.codigo}</Text> : null}
          {l.serie?.trim() ? <Text style={{ fontSize: 8.2 }}><Text style={s.negrita}>{l.serie.includes(',') ? 'Series' : 'Serie o lote'}: </Text>{l.serie.trim()}</Text> : null}
          <Condicion l={l} e={e} />
          {l.detalle ? <Text style={{ color: GRIS, fontSize: compacto ? 7.5 : 7.8, lineHeight: compacto ? 1.25 : 1.35 }}>{l.detalle}</Text> : null}
        </View>
      </View>
      {cifras(l)}
    </View>)}
    {/* Con fotos, cada producto es una tarjeta: texto a todo el ancho y cifras alineadas a sus columnas. Sin foto, la fila es compacta. */}
    {conFotos && lineas.map((l, i) => <View key={l.id} wrap={(l.detalle?.length ?? 0) > 1200} style={[s.fila, { paddingVertical: 8, paddingHorizontal: 8, gap: l.imagen ? 12 : 6, borderBottomWidth: 0.6, borderBottomColor: LINEA }]}>
      {l.imagen ? <Marco src={l.imagen} lado={80} /> : null}
      <View style={{ flex: 1, minHeight: l.imagen ? 80 : 0, justifyContent: 'space-between' }}>
        <View>
          <Text style={{ fontWeight: 700, fontSize: 10.4, lineHeight: 1.25, marginBottom: 1.5 }}>{i + 1}. {l.nombre}</Text>
          {l.codigo ? <Text style={s.etiqueta}>Ref. {l.codigo}</Text> : null}
          {l.serie?.trim() ? <Text style={{ fontSize: 8.2 }}><Text style={s.negrita}>{l.serie.includes(',') ? 'Series' : 'Serie o lote'}: </Text>{l.serie.trim()}</Text> : null}
          <Condicion l={l} e={e} />
          {l.detalle ? <Text style={{ color: GRIS, fontSize: 8, lineHeight: 1.4, marginTop: 1 }}>{l.detalle}</Text> : null}
        </View>
        {l.imagen ? <View style={[s.fila, { gap: 6, marginTop: 4, justifyContent: 'flex-end' }]}>{cifras(l)}</View> : null}
      </View>
      {!l.imagen ? cifras(l) : null}
    </View>)}
  </View>
}

const Dato = ({ k, v }: { k: string; v?: string }) => (v ? <View style={[s.fila, { justifyContent: 'space-between', gap: 8, paddingVertical: 1.4 }]}><Text style={{ color: GRIS }}>{k}</Text><Text style={[s.negrita, { textAlign: 'right', flex: 1 }]}>{v}</Text></View> : null)
const Suma = ({ k, v }: { k: string; v: string }) => <View style={[s.fila, { justifyContent: 'space-between', paddingVertical: 2.4, paddingHorizontal: 10 }]}><Text style={{ color: GRIS }}>{k}</Text><Text>{v}</Text></View>
const Nota = ({ t, x, c }: { t: string; x?: string; c: string }) => (x?.trim() ? <View style={{ marginBottom: 9 }}><Text style={{ fontWeight: 600, color: c, marginBottom: 2 }}>{t}</Text>{x.trim().split('\n').map((l, i) => <Text key={i}>{l || ' '}</Text>)}</View> : null)

function Portada({ d, e, t }: { d: Documento; e: Empresa; t: Tercero }) {
  return <Page size="LETTER" style={{ fontFamily: 'Franklin', color: '#fff' }}>
    <View style={{ height: 300, paddingHorizontal: 54, justifyContent: 'center' }}><Marca e={e} alto={112} /></View>
    <View style={{ flex: 1, backgroundColor: e.colorPrimario, paddingHorizontal: 54, paddingTop: 58, position: 'relative' }}>
      <View style={{ position: 'absolute', right: -34, bottom: -42 }}><Petalos e={e} ancho={318} /></View>
      <Text style={{ fontFamily: 'Garamond', fontSize: 46, lineHeight: 1.05 }}>Propuesta{'\n'}comercial</Text>
      <View style={{ width: 54, height: 3, backgroundColor: e.colorAcento, marginVertical: 20 }} />
      {d.asunto ? <Text style={{ fontSize: 14, maxWidth: 300, lineHeight: 1.4 }}>{d.asunto}</Text> : null}
      <View style={{ position: 'absolute', left: 54, bottom: 54, maxWidth: 260 }}>
        <Text style={{ fontSize: 9, color: tinte(e.colorPrimario, 0.25) }}>Preparada para</Text>
        <Text style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, lineHeight: 1.25 }}>{t.nombre}</Text>
        <Text style={{ fontSize: 9.5 }}>{fechaLarga(d.fecha)}</Text>
        <Text style={{ fontSize: 9.5 }}>{d.numero ? `Cotización N.º ${d.numero}` : 'Borrador'}</Text>
      </View>
    </View>
  </Page>
}

/** Datos para pagar: una tarjeta por banco, la llave Bre-B destacada y el QR para enviar el soporte. */
function Pago({ e, qr }: { e: Empresa; qr?: string }) {
  const c = e.colorPrimario
  return <View wrap={false} style={{ marginTop: 16 }}>
    <View style={[s.fila, { alignItems: 'center', gap: 10, marginBottom: 7 }]}>
      <Text style={{ fontFamily: 'Garamond', fontSize: 15, color: c, lineHeight: 1.1 }}>Datos para el pago</Text><View style={{ flex: 1, height: 0.8, backgroundColor: LINEA }} />
    </View>
    <View style={[s.fila, { gap: 10 }]}>
      <View style={{ flex: 1, gap: 8 }}>
        <View style={[s.fila, { flexWrap: 'wrap', gap: 8 }]}>
          {e.cuentas!.map((q) => <View key={q.id} style={{ flexGrow: 1, flexBasis: '46%', borderWidth: 0.8, borderColor: LINEA, borderRadius: 5, overflow: 'hidden' }}>
            <View style={[s.fila, { backgroundColor: q.color, color: '#fff', paddingVertical: 4, paddingHorizontal: 10, justifyContent: 'space-between', alignItems: 'center' }]}><Text style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1.2 }}>{q.banco}</Text><Text style={{ fontSize: 7.6 }}>{q.tipo}</Text></View>
            <View style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
              <Text style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.2 }}>{q.numero}</Text>
              {q.titular ? <Text style={s.etiqueta}>{q.titular}</Text> : null}
              {q.llave ? <View style={[s.fila, { backgroundColor: tinte(e.colorAcento, 0.13), borderRadius: 3, paddingVertical: 3, paddingHorizontal: 7, marginTop: 5, justifyContent: 'space-between', alignItems: 'center' }]}><Text style={{ fontSize: 7.6 }}>Llave Bre-B</Text><Text style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1.2 }}>{q.llave}</Text></View> : null}
            </View>
          </View>)}
        </View>
        {e.notaPago ? <Text style={{ fontSize: 8, lineHeight: 1.4 }}>{e.notaPago}</Text> : null}
      </View>
      {qr || e.correo ? <View style={{ width: 116, backgroundColor: tinte(c, 0.07), borderRadius: 5, padding: 8, alignItems: 'center' }}>
        <Text style={{ fontWeight: 600, fontSize: 8.2, color: c, marginBottom: 4 }}>Envíe su soporte de pago</Text>
        {qr ? <Image src={qr} style={{ width: 58, height: 58, marginBottom: 4 }} /> : null}
        {e.whatsapp ? <Text style={{ fontSize: 7.8, fontWeight: 600 }}>WhatsApp {telefonoTexto(e.whatsapp)}</Text> : null}
        {e.correo ? <Text style={{ fontSize: 6.8, color: GRIS, textAlign: 'center' }}>{e.correo}</Text> : null}
      </View> : null}
    </View>
  </View>
}

/** Dónde entregar: lo primero que debe ver quien transporta. */
function Destino({ d, e, t }: { d: Documento; e: Empresa; t: Tercero }) {
  const { otra, direccion } = destino(d, t), v = d.envio ?? {}, quien = !!(v.recibe?.trim() || v.telefono?.trim())
  if (!direccion && !quien && !v.indicaciones?.trim()) return null
  const c = otra ? '#A2461A' : e.colorPrimario
  return <View wrap={false} style={[s.fila, { backgroundColor: tinte(c, 0.08), borderLeftWidth: 4, borderLeftColor: c, borderRadius: 4, paddingVertical: 10, paddingHorizontal: 14, gap: 18, marginBottom: 13 }]}>
    <View style={{ flex: 1.6 }}>
      <View style={[s.fila, { alignItems: 'center', gap: 8, marginBottom: 3 }]}><Text style={{ fontWeight: 700, fontSize: 9, color: c }}>Entregar en</Text>
        {direccion ? <Text style={{ fontSize: 7.4, fontWeight: 600, color: '#fff', backgroundColor: c, borderRadius: 7, paddingVertical: 1.5, paddingHorizontal: 7 }}>{otra ? 'Dirección distinta a la del cliente' : 'Misma dirección del cliente'}</Text> : null}</View>
      <Text style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>{direccion || 'Dirección por confirmar'}</Text>
      {v.indicaciones?.trim() ? <Text style={{ fontSize: 9, marginTop: 4 }}><Text style={s.negrita}>Nota: </Text>{v.indicaciones.trim()}</Text> : null}
    </View>
    {quien ? <View style={{ flex: 1 }}><Text style={{ fontWeight: 700, fontSize: 9, color: c, marginBottom: 3 }}>Recibe</Text>{v.recibe?.trim() ? <Text style={{ fontSize: 10, fontWeight: 600 }}>{v.recibe.trim()}</Text> : null}{v.telefono?.trim() ? <Text style={{ fontSize: 10 }}>{telefonoTexto(v.telefono.trim())}</Text> : null}</View> : null}
  </View>
}

interface Pieza { titulo?: string; largo: number; nodo: ReactNode }
const Seccion = ({ t, c }: { t: string; c: string }) => <View minPresenceAhead={40} style={[s.fila, { alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 6 }]}>
  <Text style={{ fontFamily: 'Garamond', fontSize: 15, color: c, lineHeight: 1.1 }}>{t}</Text><View style={{ flex: 1, height: 0.8, backgroundColor: LINEA }} />
</View>
const Vineta = ({ t, color }: { t: string; color: string }) => <View style={[s.fila, { marginBottom: 3.5 }]}><Text style={{ width: 12, color, fontWeight: 700 }}>•</Text><Text style={{ flex: 1 }}>{t.charAt(0).toUpperCase() + t.slice(1)}</Text></View>

/** Condiciones de entrega e instalación, de a dos por fila. */
const FilaEntrega = ({ f, c }: { f: { label: string; texto: string }[]; c: string }) => <View wrap={f.some((x) => x.texto.length > 900)} style={[s.fila, { gap: 20, marginBottom: 5 }]}>
  {f.map((x) => <View key={x.label} style={{ flex: 1 }}><Text style={{ fontWeight: 600, fontSize: 8, color: c }}>{x.label}</Text><Text style={{ fontSize: 8.4 }}>{x.texto}</Text></View>)}
</View>

/** Fichas de producto: foto grande y descripción completa, para que el cliente vea lo que va a recibir. */
function Fichas({ d, e }: { d: Documento; e: Empresa }) {
  const lineas = d.lineas.filter((l) => l.imagen)
  if (!lineas.length) return null
  const ficha = (l: Linea, i: number) => <View key={l.id} wrap={(l.detalle?.length ?? 0) > 1500} style={[s.fila, { gap: 24, paddingVertical: 16, borderTopWidth: i ? 0.6 : 0, borderTopColor: LINEA }]}>
    <Marco src={l.imagen!} lado={200} />
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <Text style={{ fontFamily: 'Garamond', fontSize: 18, lineHeight: 1.2, color: e.colorPrimario }}>{l.nombre}</Text>
      <View style={{ width: 34, height: 2.5, backgroundColor: e.colorAcento, marginVertical: 8 }} />
      <Condicion l={l} e={e} />
      {l.detalle ? <Text style={{ fontSize: 9.4, lineHeight: 1.5 }}>{l.detalle}</Text> : null}
      <Text style={{ fontSize: 12.5, fontWeight: 700, marginTop: 10, lineHeight: 1.2 }}>{pesos(l.precio)}</Text>
      <Text style={s.etiqueta}>por {l.unidad.toLowerCase()}{l.iva === 'EXC' ? '' : `, más IVA del ${l.iva}%`}</Text>
    </View>
  </View>
  // Sigue en la misma hoja si hay espacio; el título siempre acompaña a la primera ficha.
  return <>
    <View wrap={(lineas[0].detalle?.length ?? 0) > 1500}>
      <Text style={{ fontFamily: 'Garamond', fontSize: 25, color: e.colorPrimario, lineHeight: 1.1, marginTop: 24, marginBottom: 8 }}>Conoce tus productos</Text>
      {ficha(lineas[0], 0)}
    </View>
    {lineas.slice(1).map((l, i) => ficha(l, i + 1))}
  </>
}

/** Lo que hizo la persona en el periodo; acompaña su cuenta de cobro. */
function Informe({ d, e }: { d: Documento; e: Empresa }) {
  const l = d.informe!.map((x) => ({ ...x, items: x.items.filter((i) => i.trim()) })).filter((x) => x.items.length)
  // Va en su propia hoja, como anexo de la cuenta.
  return <>
    <Text break style={{ fontFamily: 'Garamond', fontSize: 23, color: e.colorPrimario, lineHeight: 1.1, marginTop: 8 }}>Informe de actividades</Text>
    <Text style={{ color: GRIS, marginBottom: 14, marginTop: 3 }}>{[d.elaboradoPor, d.asunto, d.numero && `Cuenta de cobro ${d.numero}`].filter(Boolean).join('  ·  ')}</Text>
    {l.flatMap((x) => [
      <View key={x.titulo} wrap={false} style={{ marginTop: 9 }}><Text style={{ fontWeight: 700, fontSize: 9.6, color: e.colorPrimario, marginBottom: 4 }}>{x.titulo} ({x.items.length})</Text><Vineta t={x.items[0]} color={e.colorAcento} /></View>,
      ...x.items.slice(1).map((i, n) => <Vineta key={x.titulo + n} t={i} color={e.colorAcento} />)])}
  </>
}

const RECIBE: Partial<Record<TipoComercial, string>> = { cotizacion: 'Acepta el cliente (nombre, documento y fecha)', remision: 'Recibí conforme (nombre, documento y fecha)', orden_compra: 'Acepta el proveedor', recibo: 'Entregó', egreso: 'Recibí (nombre y documento)', factura: 'Recibido (nombre, documento y fecha)' }

export function Comercial({ d, e, t, x }: { d: Documento; e: Empresa; t: Tercero; x: Extras }) {
  const tipo = d.tipo as TipoComercial, m = META[tipo], T = totales(d.lineas, d.retenciones), c = e.colorPrimario
  const fiscal = esElectronico(d), valor = usaValor(d), sinPrecios = tipo === 'remision', r = e.dian.resolucion
  const total = valor ? d.valor ?? 0 : T.total
  // Con un plazo definido, la frase de fábrica "por confirmar" lo contradiría.
  const condiciones = d.entrega?.plazo?.trim() ? d.condiciones?.replace(/^Tiempo de entrega: por confirmar según disponibilidad\.?\n?/m, '') : d.condiciones
  const alLado = !valor && !sinPrecios && (condiciones ?? '').length < 330 && (condiciones ?? '').split('\n').length < 7
  const firma = d.sinFirma || (d.elaboradoPor && !d.emisor && !d.firmado) ? undefined : e.firma, altoFirma = firma ? 41 : 32
  const equipo = !d.emisor && !!d.elaboradoPor && (tipo === 'cotizacion' || tipo === 'recibo')
  const aNombre = tipo === 'orden_compra' || tipo === 'egreso' ? 'Proveedor' : 'Cliente'
  const remision = tipo === 'remision', filas = [...filasEntrega(d).filter((f) => !remision || f.label !== 'Lugar de entrega'), ...(remision ? ([['transporta', 'Quién transporta'], ['guia', 'Guía o placa'], ['cajas', 'Cajas o paquetes']] as const).map(([k, label]) => ({ label, texto: d.envio?.[k]?.trim() ?? '' })).filter((f) => f.texto) : [])]
  const parrafos = (t: string, x?: string): Pieza[] => enParrafos(x).map((texto, i, l) => ({ titulo: i ? undefined : t, largo: texto.length, nodo: l.length > 1 ? <Vineta t={texto} color={e.colorAcento} /> : <Text style={{ marginBottom: 4 }}>{texto}</Text> }))
  // Todo lo que va entre el total y la firma, en piezas que pasan de una hoja a otra sin dejar huecos.
  const piezas: Pieza[] = [
    ...(alLado ? [] : parrafos('Condiciones', condiciones)),
    ...Array.from({ length: Math.ceil(filas.length / 2) }, (_, i): Pieza => { const f = filas.slice(i * 2, i * 2 + 2); return { titulo: i ? undefined : remision ? 'Transporte' : 'Entrega e instalación', largo: Math.max(...f.map((x) => x.texto.length)) * 2, nodo: <FilaEntrega f={f} c={c} /> } }),
    ...parrafos('Observaciones', d.notas),
  ], ultima = piezas.at(-1)
  const pintar = (z: Pieza, i: number) => <Fragment key={i}>{z.titulo ? <Seccion t={z.titulo} c={c} /> : null}{z.nodo}</Fragment>
  const bloqueTotal = <>
      {/* Las condiciones cortas van junto al total para aprovechar la hoja. */}
      {!valor && !sinPrecios ? <View wrap={false} style={[s.fila, { gap: 24, marginBottom: 6 }]}>
        <View style={{ flex: 1 }}>
          <Nota t="Valor en letras" x={enLetras(T.total)} c={c} />
          {tipo !== 'orden_compra' && tipo !== 'nota_credito' ? <Nota t="Datos para el pago" x={e.cuentas?.length ? undefined : e.banco} c={c} /> : null}
          {alLado ? <Nota t="Condiciones" x={condiciones} c={c} /> : null}
        </View>
        <View style={{ width: 236 }}>
          <Suma k="Subtotal" v={pesos(T.bruto)} />
          {T.descuento ? <Suma k="Descuentos" v={'- ' + pesos(T.descuento)} /> : null}
          {T.porTarifa.filter((p) => p.tarifa !== 'EXC').map((p) => <Suma key={String(p.tarifa)} k={`IVA ${p.tarifa}% sobre ${pesos(p.base)}`} v={pesos(p.iva)} />)}
          <View style={[s.fila, { backgroundColor: c, color: '#fff', paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }]}><Text style={{ fontSize: 10, fontWeight: 600 }}>Total COP</Text><Text style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.1 }}>{pesos(T.total)}</Text></View>
          {e.responsableIva === 'no' && tipo !== 'orden_compra' && !fiscal ? <Text style={[s.etiqueta, { textAlign: 'right', marginTop: 4 }]}>Emisor no responsable de IVA.</Text> : null}
          {T.retenciones.length ? <View style={{ marginTop: 4 }}>{T.retenciones.map((q) => <Suma key={q.tipo} k={`${{ fuente: 'Retención en la fuente', iva: 'ReteIVA', ica: 'ReteICA' }[q.tipo]} ${numero(q.tarifa)}${q.tipo === 'ica' ? ' por mil' : '%'}`} v={'- ' + pesos(q.valor)} />)}
            <View style={[s.fila, { justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 3 }]}><Text style={s.negrita}>Neto a pagar</Text><Text style={s.negrita}>{pesos(T.neto)}</Text></View></View> : null}
        </View>
      </View> : null}
      {remision ? <View wrap={false} style={[s.fila, { backgroundColor: c, color: '#fff', paddingVertical: 7, paddingHorizontal: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }]}><Text style={{ fontWeight: 600 }}>Total entregado</Text><Text style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.1 }}>{((n) => `${numero(n)} ${n === 1 ? 'unidad' : 'unidades'}`)(+d.lineas.reduce((n, l) => n + l.cantidad, 0).toFixed(2))}{d.lineas.length > 1 ? ` · ${d.lineas.length} productos` : ''}</Text></View> : null}
  </>
  const cierre = <>
      {fiscal ? <View wrap={false} style={[s.fila, { gap: 12, borderWidth: 0.8, borderColor: LINEA, padding: 10, marginTop: 4 }]}>
        {x.qr ? <Image src={x.qr} style={{ width: 74, height: 74 }} /> : null}
        <View style={{ flex: 1, fontSize: 7.4, gap: 2 }}>
          <Text style={{ fontWeight: 600, fontSize: 8, color: '#A2461A' }}>Documento sin validación previa de la DIAN: no es una factura electrónica de venta ni sirve como soporte fiscal.</Text>
          {tipo === 'factura' && r?.numero ? <Text>Autorización de numeración DIAN N.º {r.numero} del {fechaLarga(r.fecha)}. Rango {r.prefijo}{r.desde} a {r.prefijo}{r.hasta}. Vigencia hasta el {fechaLarga(r.vigenciaHasta)}.</Text> : tipo === 'factura' ? <Text>Numeración interna, sin resolución de la DIAN registrada.</Text> : null}
          <Text>{e.responsableIva === 'si' ? 'Responsable de IVA' : 'No responsable de IVA'}{e.responsabilidades.includes('O-13') ? ' · Gran contribuyente' : ''}{e.responsabilidades.includes('O-15') ? ' · Autorretenedor' : ''}{e.responsabilidades.includes('O-23') ? ' · Agente de retención de IVA' : ''}{e.responsabilidades.includes('O-47') ? ' · Régimen simple de tributación' : ''} · Generado con BIO Colombia Plus.</Text>
          {x.codigo ? <Text>{tipo === 'factura' ? 'CUFE' : 'CUDE'} preliminar: {x.codigo.match(/.{1,48}/g)!.join('\n')}</Text> : null}
        </View>
      </View> : null}

      {remision ? <Text style={{ fontSize: 8, color: GRIS, marginTop: 4 }}>Quien recibe revisa la cantidad y el estado de los productos y anota cualquier novedad antes de firmar. Esta remisión no es una factura de venta.</Text> : null}
      <View wrap={false} style={[s.fila, { gap: 40, marginTop: 6 }]}>
        <Firma nombre={equipo ? d.elaboradoPor : e.representante || nombreVisible(e)} linea2={d.emisor ? idTexto(e) : nombreVisible(e)} rol={d.emisor ? 'Firma de quien cobra' : { recibo: 'Recibió', remision: 'Entregó', egreso: 'Autorizó' }[tipo as string] ?? 'Elaborado por'} imagen={firma} alto={altoFirma} />
        {RECIBE[tipo] && !sinTercero(d, t) ? <Firma rol={RECIBE[tipo]!} alto={altoFirma} /> : <View style={{ flex: 1 }} />}
      </View>
  </>
  return <Document title={`${m.titulo} ${d.numero ?? ''}`} author={nombreVisible(e)} language="es-CO">
    {tipo === 'cotizacion' && d.portada ? <Portada d={d} e={e} t={t} /> : null}
    <Page size="LETTER" style={[s.pagina, x.compacto ? { paddingTop: 22, paddingBottom: 50 } : {}]}>
      <View style={[s.cuerpo, x.compacto ? { lineHeight: 1.27 } : {}]}>
      <Encabezado marca={d.marca} compacto={x.compacto} e={e} titulo={m.titulo} numero={d.numero} nota={d.estado === 'anulado' ? 'ANULADO' : fiscal ? 'Pendiente de validación DIAN' : undefined} />
      <View style={[s.fila, { gap: 12, marginBottom: 13 }]}>
        <Ficha titulo="Emitido por" i={e} color={c} />
        {sinTercero(d, t) ? <View style={{ flex: 1 }} /> : <Ficha titulo={aNombre} i={t} color={c} />}
        <View style={{ width: 184, backgroundColor: tinte(c, 0.07), padding: 10, alignSelf: 'flex-start' }}>
          <Dato k="Fecha" v={fechaLarga(d.fecha)} />
          {fiscal && d.hora ? <Dato k="Hora" v={d.hora} /> : null}
          <Dato k={tipo === 'cotizacion' ? 'Válida hasta' : tipo === 'orden_compra' ? 'Entregar antes de' : 'Vence'} v={fechaLarga(d.vence)} />
          <Dato k="Forma de pago" v={d.formaPago && (d.formaPago === 'contado' ? 'Contado' : 'Crédito')} />
          <Dato k="Medio de pago" v={d.medioPago && MEDIOS_PAGO[d.medioPago]} />
          <Dato k="Orden de compra" v={d.ordenCompra} />
          <Dato k={remision && x.origen ? META[x.origen.tipo as TipoComercial]?.nombre : 'Documento relacionado'} v={x.origen?.numero} />
        </View>
      </View>
      {remision ? <Destino d={d} e={e} t={t} /> : null}
      {tipo === 'cuenta_cobro' ? <Text style={{ fontSize: 10, marginBottom: 12 }}><Text style={s.negrita}>{t.nombre}</Text>, con {idTexto(t)}, debe a <Text style={s.negrita}>{e.nombre}</Text>, con {idTexto(e)}, la suma de <Text style={s.negrita}>{pesos(total)}</Text> por los siguientes conceptos:</Text> : null}
      {d.asunto && !valor ? <Text style={{ fontFamily: 'Garamond', fontSize: 14, color: c, marginBottom: 9, lineHeight: 1.25 }}>{d.asunto}</Text> : null}
      {tipo === 'nota_credito' || tipo === 'nota_debito' ? <Text style={{ marginBottom: 10 }}><Text style={s.negrita}>Motivo: </Text>{CONCEPTOS[tipo][d.concepto ?? '']}</Text> : null}

      {valor
        ? <View style={{ borderWidth: 0.8, borderColor: LINEA, marginBottom: 14 }}>
          <View style={{ backgroundColor: c, color: '#fff', padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ fontSize: 11 }}>{tipo === 'recibo' ? 'Recibimos la suma de' : 'Pagamos la suma de'}</Text><Text style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{pesos(total)}</Text></View>
          <View style={{ padding: 16, gap: 6 }}><Text><Text style={{ color: GRIS }}>En letras: </Text>{enLetras(total)}</Text><Text><Text style={{ color: GRIS }}>Por concepto de: </Text>{d.asunto || '—'}</Text></View>
        </View>
        : <TablaItems lineas={d.lineas} e={e} imagenes={d.mostrarImagenes} sinPrecios={sinPrecios} compacto={x.compacto} />}

      {/* La firma nunca queda sola en una hoja: la acompaña el total o el último texto. */}
      {ultima ? <>{bloqueTotal}{piezas.slice(0, -1).map(pintar)}<View wrap={ultima.largo > 2400}>{pintar(ultima, -1)}{cierre}</View></> : <View wrap={false}>{bloqueTotal}{cierre}</View>}
      {pideCobro(tipo) && !d.ocultarPago && e.cuentas?.length ? <Pago e={e} qr={x.qrSoporte} /> : null}
      {d.informe?.some((x) => x.items.some((i) => i.trim())) ? <Informe d={d} e={e} /> : null}
      {tipo === 'cotizacion' && d.fichas ? <Fichas d={d} e={e} /> : null}
      </View>
      <Pie e={e} />
    </Page>
  </Document>
}
