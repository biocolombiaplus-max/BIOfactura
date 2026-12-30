import { Document, Image, Page, Path, Svg, Text, View } from '@react-pdf/renderer'
import type { Documento, Empresa } from '../domain/types'
import { telefonoTexto } from '../domain/documentos'
import { fechaCorta, idTexto, municipio, nombreVisible, numero } from '../domain/formato'
import { MARCAS_CAJA, TAMANOS, type DatosRotulo } from '../domain/rotulo'
import { GRIS, Marca, TINTA } from './base'

const ROJO = '#C4261D', NEGRO = '#111111'
/** Símbolos de manejo de carga, con el dibujo que usan las transportadoras (norma ISO 780). */
function Simbolo({ k, c, fondo, lado }: { k: string; c: string; fondo: string; lado: number }) {
  return <Svg viewBox="0 0 48 48" style={{ width: lado, height: lado }}>
    {k === 'arriba' ? <Path fill={c} d="M15 3 L25 16 H19 V36 H11 V16 H5 Z M33 3 L43 16 H37 V36 H29 V16 H23 Z M5 40 H43 V45 H5 Z" /> : null}
    {k === 'delicado' ? <><Path fill={c} d="M12 3 H36 C37 17 33 25 26.5 27 V39 H35 V44.5 H13 V39 H21.5 V27 C15 25 11 17 12 3 Z" /><Path fill="none" stroke={fondo} strokeWidth={2.4} d="M27 2 L21.5 10 L27 14 L23 21" /></> : null}
    {k === 'seco' ? <><Path fill={c} d="M24 12 C12 12 4 20 3 30 C7 26.5 10.500 26.5 13.5 30 C17 26.5 20.500 26.5 24 30 C27.500 26.5 31 26.5 34.5 30 C37.500 26.5 41 26.5 45 30 C44 20 36 12 24 12 Z" /><Path fill="none" stroke={c} strokeWidth={2.8} d="M24 28 V41 C24 46 16 46 16 41" /><Path fill="none" stroke={c} strokeWidth={2.4} d="M9 3 L7 9 M20 2 L18 8 M31 2 L29 8 M42 3 L40 9" /></> : null}
    {k === 'apilar' ? <><Path fill="none" stroke={c} strokeWidth={2.8} d="M14 26 H34 V43 H14 Z M14 5 H34 V22 H14 Z" /><Path fill="none" stroke={c} strokeWidth={3.6} d="M5 4 L43 44 M43 4 L5 44" /></> : null}
  </Svg>
}

function Etiqueta({ d, e, r, n, qr, ancho, alto }: { d: Documento; e: Empresa; r: DatosRotulo; n: number; qr?: string; ancho: number; alto: number }) {
  const k = ancho / 396, u = (x: number) => x * k, marcas = MARCAS_CAJA.filter(([m]) => r.marcas.includes(m)), c = e.colorPrimario
  const rot = (s: string, color = GRIS, f = u(8.4)) => <Text style={{ fontSize: f, fontWeight: 700, color, marginBottom: u(2) }}>{s}</Text>
  const remite = [[e.direccion, municipio(e.municipio)?.texto].filter(Boolean).join(', '), [telefonoTexto(e.whatsapp || e.telefono), e.correo].filter(Boolean).join('  ·  ')].filter(Boolean)
  const items = d.lineas.slice(0, 5).map((l) => `${numero(l.cantidad)} × ${l.nombre.length > 50 ? l.nombre.slice(0, 48).trim() + '…' : l.nombre}`), mas = d.lineas.length - items.length
  // El destinatario usa todo el espacio libre: la letra crece si sobra y baja si los textos son largos, para que nada quede cortado.
  const alt = (t: string, f: number, w = 330) => Math.ceil((t.length * f * 0.56) / w) * f * 1.27
  const pide = (g: number) => 14 * g + alt(r.nombre, 21 * g) + alt(r.direccion, 18 * g) + 4 + (r.recibe || r.telefono ? 21 * g + alt(r.recibe, 12 * g, 175) : 0) + (r.nota ? 8 + alt('Nota: ' + r.nota, 10 * g) : 0) + (r.contenido ? 20 * g + (items.length + (mas > 0 ? 1 : 0)) * 11.8 * g : 0)
  const libre = alto / k - 32 - 72 - (marcas.length > 2 ? 100 : marcas.length ? 84 : 2) - 62 - 88 - 26
  let g = 1.45; while (g > 0.5 && pide(g) > libre) g -= 0.03
  const v = (x: number) => u(x * g)
  return <View style={{ width: ancho, height: alto, padding: u(16), fontFamily: 'Franklin', color: TINTA }}>
    <View style={{ flex: 1, borderWidth: u(2), borderColor: NEGRO, borderRadius: u(8) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: u(14), paddingVertical: u(10) }}>
        <Marca e={e} alto={u(48)} />
        <View style={{ alignItems: 'flex-end' }}><Text style={{ fontSize: u(8.4), color: GRIS }}>{d.tipo === 'factura' ? 'Factura' : 'Remisión'}</Text><Text style={{ fontSize: u(15), fontWeight: 700 }}>{d.numero}</Text><Text style={{ fontSize: u(8.4), color: GRIS }}>{fechaCorta(d.fecha)}</Text></View>
      </View>
      {marcas.length ? <View style={{ flexDirection: 'row', borderTopWidth: u(2), borderBottomWidth: u(2), borderColor: NEGRO }}>
        {marcas.map(([m, texto], i) => { const f = m === 'delicado', color = f ? '#fff' : NEGRO, fondo = f ? ROJO : '#fff'
          return <View key={m} style={{ flex: 1, flexDirection: marcas.length < 3 ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: u(marcas.length < 3 ? 10 : 5), backgroundColor: fondo, paddingVertical: u(11), paddingHorizontal: u(6), borderLeftWidth: i ? u(2) : 0, borderColor: NEGRO }}>
            <Simbolo k={m} c={color} fondo={fondo} lado={u(marcas.length < 3 ? 54 : 46)} />
            <Text style={{ fontSize: u(marcas.length < 3 ? 16 : marcas.length < 4 ? 11.5 : 9.6), fontWeight: 700, color, lineHeight: 1.12, textAlign: marcas.length < 3 ? 'left' : 'center', maxWidth: u(marcas.length === 1 ? 260 : 98) }}>{texto.toUpperCase()}{f && marcas.length < 3 ? '\nFRÁGIL' : ''}</Text>
          </View> })}
      </View> : <View style={{ height: u(2), backgroundColor: NEGRO }} />}

      <View style={{ flex: 1, paddingHorizontal: u(14), paddingVertical: u(11), justifyContent: 'center' }}>
        {rot('Destinatario', c, v(8.4))}
        <Text style={{ fontSize: v(21), fontWeight: 700, lineHeight: 1.15 }}>{r.nombre}</Text>
        <Text style={{ fontSize: v(18), fontWeight: 600, lineHeight: 1.22, marginTop: u(4) }}>{r.direccion}</Text>
        {r.recibe || r.telefono ? <View style={{ flexDirection: 'row', gap: u(14), marginTop: v(8) }}>
          {r.recibe ? <View style={{ flex: 1.3 }}>{rot('Recibe', GRIS, v(8.4))}<Text style={{ fontSize: v(12), fontWeight: 600, lineHeight: 1.2 }}>{r.recibe}</Text></View> : null}
          {r.telefono ? <View style={{ flex: 1 }}>{rot('Teléfono', GRIS, v(8.4))}<Text style={{ fontSize: v(12), fontWeight: 600, lineHeight: 1.2 }}>{telefonoTexto(r.telefono)}</Text></View> : null}</View> : null}
        {r.nota ? <Text style={{ fontSize: v(10), lineHeight: 1.27, marginTop: u(7) }}><Text style={{ fontWeight: 700 }}>Nota: </Text>{r.nota}</Text> : null}
        {r.contenido ? <View style={{ marginTop: v(7) }}>{rot('Contenido del envío', GRIS, v(8.4))}<Text style={{ fontSize: v(8.8), lineHeight: 1.3 }}>{items.join('\n')}{mas > 0 ? `\ny ${mas} más` : ''}</Text></View> : null}
      </View>

      <View style={{ flexDirection: 'row', borderTopWidth: u(2), borderColor: NEGRO }}>
        <View style={{ backgroundColor: NEGRO, color: '#fff', paddingVertical: u(8), paddingHorizontal: u(16), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: u(9), fontWeight: 600 }}>Caja</Text><Text style={{ fontSize: u(r.cajas > 9 ? 20 : 25), fontWeight: 700, lineHeight: 1.1 }}>{n} de {r.cajas}</Text></View>
        <View style={{ flex: 1, paddingVertical: u(8), paddingHorizontal: u(12), justifyContent: 'center', gap: u(2) }}>
          {([['Peso', r.peso], ['Transporta', r.transporta], ['Guía o placa', r.guia]] as const).filter(([, v]) => v).map(([a, v]) => <Text key={a} style={{ fontSize: u(9.4) }}><Text style={{ color: GRIS }}>{a}: </Text><Text style={{ fontWeight: 600 }}>{v}</Text></Text>)}
          {!r.peso && !r.transporta && !r.guia ? <Text style={{ fontSize: u(9.4), color: GRIS }}>Peso: ____________</Text> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(10), borderTopWidth: u(1), borderColor: NEGRO, paddingVertical: u(8), paddingHorizontal: u(14) }}>
        <View style={{ flex: 1 }}>{rot('Remitente', c)}<Text style={{ fontSize: u(11), fontWeight: 700 }}>{nombreVisible(e)}</Text>
          <Text style={{ fontSize: u(8.2), lineHeight: 1.35 }}>{[idTexto(e), ...remite].filter(Boolean).join('\n')}</Text></View>
        {qr ? <View style={{ alignItems: 'center' }}><Image src={qr} style={{ width: u(48), height: u(48) }} /><Text style={{ fontSize: u(6.8), color: GRIS, marginTop: u(3) }}>¿Novedad? Escríbenos</Text></View> : null}
      </View>
    </View>
  </View>
}

export function Rotulos({ d, e, r, qr }: { d: Documento; e: Empresa; r: DatosRotulo; qr?: string }) {
  const { ancho, alto } = TAMANOS[r.tamano], cajas = Array.from({ length: r.cajas }, (_, i) => i + 1), una = (n: number) => <Etiqueta key={n} {...{ d, e, r, n, qr, ancho, alto }} />
  return <Document title={`Rótulos ${d.numero ?? ''}`} author={nombreVisible(e)} language="es-CO">
    {r.tamano !== 'media' ? cajas.map((n) => <Page key={n} size={[ancho, alto]}>{una(n)}</Page>)
      : cajas.filter((n) => n % 2).map((n) => <Page key={n} size={[792, 612]} style={{ flexDirection: 'row' }}>{una(n)}{n < r.cajas ? una(n + 1) : null}
        <View style={{ position: 'absolute', left: 395.7, top: 0, height: 612, borderLeftWidth: 0.6, borderStyle: 'dashed', borderColor: '#999999' }} /></Page>)}
  </Document>
}
