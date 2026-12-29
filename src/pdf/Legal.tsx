import { Document, Page, Text, View } from '@react-pdf/renderer'
import type { Documento, Empresa, FirmaTrazo, Tercero } from '../domain/types'
import { type Bloque, componer, esClausulado, ordinal, plantilla, preciosOcultos, variables } from '../domain/plantillas'
import { conEntrega } from '../domain/entrega'
import { conEstado } from '../domain/estado'
import { fechaLarga, idTexto, nombreVisible } from '../domain/formato'
import { codigoCorto, cuandoTexto, firmasValidas } from '../domain/firmas'
import { Encabezado, Firma, GRIS, LINEA, Pie, s } from './base'
import { TablaItems } from './Comercial'

// La puntuación viaja con la negrita: separada, el PDF la parte con un guion al final del renglón.
const Rico = ({ t }: { t: string }) => <>{t.split(/(\*\*[^*]+\*\*[,.;:]?)/).filter(Boolean).map((p, i) => p.startsWith('**') ? <Text key={i} style={{ fontWeight: 600 }}>{p.replace(/\*\*/g, '')}</Text> : <Text key={i}>{p}</Text>)}</>

const GAR = { fontFamily: 'Garamond', fontSize: 11.6, lineHeight: 1.36 }

/** Quién firmó, cuándo y sobre cuál texto. */
function Constancia({ l, huella, color }: { l: FirmaTrazo[]; huella: string; color: string }) {
  return <View wrap={false} style={{ marginTop: 18, borderWidth: 0.8, borderColor: LINEA, borderRadius: 4, paddingVertical: 9, paddingHorizontal: 12 }}>
    <Text style={{ fontWeight: 600, fontSize: 9.4, color, marginBottom: 5 }}>Constancia de firma electrónica</Text>
    {l.map((x) => <View key={x.nombre + x.cuando} style={{ marginBottom: 5 }}><Text><Text style={{ fontWeight: 600 }}>{x.nombre}</Text>, {x.documento}. Firmó el {cuandoTexto(x.cuando)} (hora de Colombia), {x.medio === 'cuenta' ? `desde su cuenta ${x.cuenta ?? ''}`.trim() : 'en pantalla, de manera presencial'}.</Text><Text style={{ color: GRIS }}>Declaró: {x.acepta.join(' ')}</Text></View>)}
    <Text style={{ color: GRIS }}>Código del texto firmado: {codigoCorto(huella)}. Si el texto cambia, el código cambia y las firmas dejan de aparecer.</Text>
  </View>
}

export function Legal({ d, e, t, huella }: { d: Documento; e: Empresa; t: Tercero; huella?: string }) {
  const fir = huella ? firmasValidas(d, huella) : undefined, hechas = fir ? [fir.empresa, fir.colaborador].filter((x) => !!x) : []
  const p = plantilla(d.plantilla), v = variables(d, e, t), bloques = conEntrega(conEstado(componer(d.cuerpo ?? '', v), d), d), claus = esClausulado(d.plantilla)
  const num = new Map<number, number>()
  bloques.forEach((b, i) => { if (b.tipo === 'titulo') num.set(i, num.size) })
  const natural = t.tipoPersona === 'natural'
  const ultimo = bloques.length - 1, corte = Math.max(0, bloques[ultimo - 1]?.tipo === 'titulo' ? ultimo - 1 : ultimo)
  const pintar = (b: Bloque, i: number) => {
    if (b.tipo === 'tabla') return d.lineas.length ? <TablaItems key={i} lineas={d.lineas} e={e} serif imagenes={d.mostrarImagenes} sinPrecios={preciosOcultos(d)} /> : null
    if (b.tipo === 'titulo') return <Text key={i} minPresenceAhead={46} style={{ fontWeight: 600, fontSize: 12.2, color: e.colorPrimario, marginTop: 9, marginBottom: 2.5 }}>{claus ? `${ordinal(num.get(i)!)}. ` : ''}{b.texto}</Text>
    if (b.tipo === 'vineta') return <View key={i} style={[s.fila, { paddingLeft: 10, marginBottom: 2.5 }]}><Text style={{ width: 12, color: e.colorAcento }}>•</Text><Text style={{ flex: 1 }}><Rico t={b.texto} /></Text></View>
    return <Text key={i} style={{ textAlign: b.texto.length > 90 ? 'justify' : 'left', marginBottom: 5 }}><Rico t={b.texto} /></Text>
  }
  /** Cada título va unido a su primer texto, para que nunca quede solo al pie de una hoja. */
  const unir = (l: Bloque[], desde: number) => l.map((b, i) => {
    const sig = l[i + 1], junta = (x?: Bloque, y?: Bloque) => x?.tipo === 'titulo' && !!y && (y.tipo === 'parrafo' || y.tipo === 'vineta') && y.texto.length < 900
    if (junta(l[i - 1], b)) return null
    return junta(b, sig) ? <View key={i} wrap={false}>{pintar(b, i + desde)}{pintar(sig, i + 1 + desde)}</View> : pintar(b, i + desde)
  })
  return <Document title={`${d.titulo} ${d.numero ?? ''}`} author={nombreVisible(e)} language="es-CO">
    <Page size="LETTER" style={[s.pagina, { paddingHorizontal: 56 }]}>
      <View style={s.cuerpo}>
      <Encabezado marca={d.marca} fecha={fechaLarga(d.fecha)} e={e} titulo={d.titulo ?? 'Documento'} numero={d.numero} nota={d.estado === 'anulado' ? 'ANULADO' : undefined} />
      {d.marca ? null : <Text style={{ color: GRIS, fontSize: 8, textAlign: 'right', marginTop: -12, marginBottom: 14 }}>{fechaLarga(d.fecha)}</Text>}
      <View style={GAR}>{unir(bloques.slice(0, corte), 0)}</View>
      {/* Las firmas nunca quedan solas en una hoja: viajan con el último texto. */}
      <View wrap={false}>
        <View style={GAR}>{bloques.slice(corte).map((b, i) => pintar(b, i + corte))}</View>
      <View style={[s.fila, { gap: 40, marginTop: d.marca ? 12 : 26 }]}>
        {p?.firmas !== 'tercero' ? <Firma nombre={e.representante || e.nombre} linea2={e.cedulaRepresentante ? 'C.C. ' + idTexto({ tipoId: '13', numeroId: e.cedulaRepresentante }, false) : undefined} linea3={nombreVisible(e)} rol={p?.partes?.[0] ?? (e.tipoPersona === 'natural' ? 'Propietario' : 'Representante legal')} imagen={fir ? fir.empresa?.trazo : d.sinFirma ? undefined : e.firma} alto={46} /> : null}
        {p?.firmas !== 'empresa' ? <Firma nombre={v.firmante} linea2={v.firmante_id ? `Documento: ${v.firmante_id}` : undefined} linea3={natural ? undefined : t.nombre} rol={p?.partes?.[1] ?? 'Titular o representante'} imagen={fir?.colaborador?.trazo} alto={46} /> : <View style={{ flex: 1 }} />}
      </View>
      </View>
      {hechas.length ? <Constancia l={hechas} huella={huella!} color={e.colorPrimario} /> : null}
      </View>
      <Pie e={e} />
    </Page>
  </Document>
}
