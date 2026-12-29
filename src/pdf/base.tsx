import { Font, Image, StyleSheet, Svg, Path, Text, View } from '@react-pdf/renderer'
import type { Documento, Empresa, Identidad } from '../domain/types'
import { idTexto, municipio, nombreVisible } from '../domain/formato'
import f400 from '../assets/fonts/LibreFranklin-400-normal.ttf?url'
import f400i from '../assets/fonts/LibreFranklin-400-italic.ttf?url'
import f600 from '../assets/fonts/LibreFranklin-600-normal.ttf?url'
import f700 from '../assets/fonts/LibreFranklin-700-normal.ttf?url'
import g500 from '../assets/fonts/EBGaramond-500-normal.ttf?url'
import g500i from '../assets/fonts/EBGaramond-500-italic.ttf?url'
import g600 from '../assets/fonts/EBGaramond-600-normal.ttf?url'

Font.register({ family: 'Franklin', fonts: [{ src: f400 }, { src: f400i, fontStyle: 'italic' }, { src: f600, fontWeight: 600 }, { src: f700, fontWeight: 700 }] })
Font.register({ family: 'Garamond', fonts: [{ src: g500 }, { src: g500i, fontStyle: 'italic' }, { src: g600, fontWeight: 600 }, { src: g600, fontWeight: 700 }] })
Font.registerHyphenationCallback((w) => [w])

export const TINTA = '#231F2E', GRIS = '#6B6678', LINEA = '#DDD8E4'
/** Mezcla un color con blanco (0 = blanco, 1 = color pleno). */
export const tinte = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(255 - (255 - c) * k).toString(16).padStart(2, '0')).join('')
}
export const s = StyleSheet.create({
  pagina: { fontFamily: 'Franklin', fontSize: 8.6, color: TINTA, paddingTop: 34, paddingBottom: 54, paddingHorizontal: 42 },
  // El interlineado va aquí y no en la página: heredado, react-pdf borra el número de página.
  cuerpo: { fontSize: 8.6, lineHeight: 1.4 },
  fila: { flexDirection: 'row' },
  etiqueta: { fontSize: 7.2, color: GRIS },
  negrita: { fontWeight: 600 },
})

export const Marca = ({ e, alto = 60 }: { e: Empresa; alto?: number }) => e.logo
  ? <Image src={e.logo} style={{ height: alto, maxWidth: alto * 3.4, objectFit: 'contain', objectPosition: 'left' }} />
  : <Text style={{ fontFamily: 'Garamond', fontWeight: 600, fontSize: alto * 0.36, color: e.colorPrimario, maxWidth: 260, lineHeight: 1.1 }}>{e.nombreComercial || e.nombre}</Text>

/** Franja con el logo y el nombre de la app que se cotiza o contrata. */
const FranjaApp = ({ m, fecha }: { m: NonNullable<Documento['marca']>; fecha?: string }) => <View style={[s.fila, { alignItems: 'center', gap: 10, backgroundColor: tinte(m.color, 0.08), borderLeftWidth: 3, borderLeftColor: m.color, borderRadius: 4, paddingVertical: 5, paddingHorizontal: 10, marginBottom: 10 }]}>
  {m.logo ? <Image src={m.logo} style={{ width: 34, height: 34, borderRadius: 7 }} /> : null}
  <View style={{ flex: 1 }}><Text style={{ fontSize: 13, fontWeight: 700, color: m.color, lineHeight: 1.2 }}>{m.nombre}</Text>{m.publico ? <Text style={{ fontSize: 8, color: GRIS }}>{m.publico}</Text> : null}</View>
  {fecha ? <Text style={{ fontSize: 8, color: GRIS }}>{fecha}</Text> : null}
</View>

export function Encabezado({ e, titulo, numero, nota, compacto, marca, fecha }: { marca?: Documento['marca']; fecha?: string; e: Empresa; titulo: string; numero?: string; nota?: string; compacto?: boolean }) {
  return <>
    <View style={[s.fila, { justifyContent: 'space-between', alignItems: 'center', marginBottom: compacto ? 9 : 16 }]}>
      <Marca e={e} alto={compacto ? 52 : 60} />
      <View style={{ alignItems: 'flex-end', maxWidth: 300 }}>
        <Text style={{ fontFamily: 'Garamond', fontSize: titulo.length > 24 ? 20 : 27, color: e.colorPrimario, lineHeight: 1.1, textAlign: 'right' }}>{titulo}</Text>
        <Text style={{ fontSize: 11.5, fontWeight: 600, marginTop: 3 }}>{numero ? `N.º ${numero}` : 'Borrador'}</Text>
        {nota ? <Text style={{ fontSize: 7.4, color: '#A2461A', marginTop: 2, fontWeight: 600 }}>{nota}</Text> : null}
      </View>
    </View>
    {marca ? <FranjaApp m={marca} fecha={fecha} /> : null}
  </>
}

export function Pie({ e }: { e: Empresa }) {
  const contacto = [e.direccion && `${e.direccion}, ${municipio(e.municipio)?.nombre ?? ''}`, e.whatsapp || e.telefono, e.correo, e.web].filter(Boolean).join('   ·   ')
  // Cada texto es hijo directo de la página: dentro de un View, react-pdf lo descarta por caer en el margen inferior.
  const base = { position: 'absolute' as const, bottom: 30, fontSize: 7, color: GRIS }
  return <>
    <View fixed style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 7, flexDirection: 'row' }}>
      <View style={{ flex: 5, backgroundColor: e.colorPrimario }} /><View style={{ flex: 1, backgroundColor: e.colorAcento }} />
    </View>
    <View fixed style={{ position: 'absolute', bottom: 46, left: 42, right: 42, height: 0.8, backgroundColor: e.colorPrimario }} />
    <Text fixed style={{ ...base, left: 42, width: 440 }}>{contacto}</Text>
    <Text fixed style={{ ...base, right: 42, width: 80, textAlign: 'right' }} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </>
}

export function Ficha({ titulo, i, color }: { titulo: string; i: Identidad & { contacto?: string }; color: string }) {
  const nombre = nombreVisible(i)
  return <View style={{ flex: 1 }}>
    <Text style={{ fontSize: 7.6, fontWeight: 600, color, marginBottom: 2 }}>{titulo}</Text>
    <Text style={{ fontSize: 10, fontWeight: 700, lineHeight: 1.25, marginBottom: 1.5 }}>{nombre || 'Sin seleccionar'}</Text>
    {nombre !== i.nombre ? <Text>{i.nombre}</Text> : null}
    {i.numeroId ? <Text>{idTexto(i)}</Text> : null}
    {i.contacto ? <Text>Atención: {i.contacto}</Text> : null}
    {i.direccion ? <Text>{i.direccion}</Text> : null}
    {i.municipio ? <Text>{municipio(i.municipio)?.texto}</Text> : null}
    {i.telefono ? <Text>{i.telefono}</Text> : null}
    {i.correo ? <Text>{i.correo}</Text> : null}
  </View>
}

export function Firma({ nombre, linea2, linea3, rol, imagen, alto }: { nombre?: string; linea2?: string; linea3?: string; rol: string; imagen?: string | null; alto?: number }) {
  return <View style={{ flex: 1 }}>
    {/* La rúbrica cruza un poco la línea, como una firma hecha a mano. */}
    <View style={{ height: alto ?? 32 }}>{imagen ? <Image src={imagen} style={{ position: 'absolute', left: 6, bottom: -4, width: 140, height: 46, objectFit: 'contain', objectPosition: 'left bottom' }} /> : null}</View>
    <View style={{ borderTopWidth: 0.8, borderTopColor: TINTA, paddingTop: 4 }}>
      <Text style={{ fontWeight: 600 }}>{nombre || ' '}</Text>
      {linea2 ? <Text>{linea2}</Text> : null}
      {linea3 ? <Text>{linea3}</Text> : null}
      <Text style={s.etiqueta}>{rol}</Text>
    </View>
  </View>
}

/** Pétalos: las formas del emblema llevadas a la portada, en los colores de cada empresa. */
export function Petalos({ e, ancho }: { e: Empresa; ancho: number }) {
  return <Svg viewBox="140 140 730 820" style={{ width: ancho, height: ancho * 820 / 730 }}>
    <Path fill={tinte(e.colorPrimario, 0.78)} d="M426 316C388 380 361 452 361 540C361 660 412 762 482 842C518 882 548 914 556 957H565C576 928 583 898 582 858C580 760 530 652 480 545C446 472 424 408 426 316Z" />
    <Path fill={e.colorAcento} d="M493 150C474 210 468 262 470 322C472 384 494 440 524 502C584 628 642 770 627 862C625 888 622 908 617 929C682 856 727 770 727 676C727 580 680 490 622 410C562 328 510 246 493 150Z" />
    <Path fill={tinte(e.colorPrimario, 0.62)} d="M819 243C842 296 856 346 856 396C856 484 820 566 767 634C762 574 738 516 702 461C768 410 814 340 819 243Z" />
    <Path fill={tinte(e.colorPrimario, 0.62)} d="M150 465C150 650 248 780 408 820C370 764 344 710 330 648C250 600 184 546 150 465Z" />
  </Svg>
}
