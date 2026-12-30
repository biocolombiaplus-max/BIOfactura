import { pdf } from '@react-pdf/renderer'
import QR from 'qrcode'
import type { Documento, Empresa, Tercero } from '../domain/types'
import { codigoUnico, urlQr } from '../domain/dian'
import { esFirmable, huellaDe } from '../domain/firmas'
import { limpiarPdf } from '../domain/formato'
import { enlaceWhatsapp, nombreDoc, pideCobro, sinTercero } from '../domain/documentos'
import { Comercial } from './Comercial'
import { Legal } from './Legal'
import { Rotulos } from './Rotulos'
import type { DatosRotulo } from '../domain/rotulo'
import { logoUrl } from '../data/marcas'
import { logoAjustado } from './logo'

const SIN_TERCERO: Tercero = { id: '', empresaId: '', creado: '', actualizado: '', nombre: '', tipoPersona: 'juridica', tipoId: '31', numeroId: '', responsableIva: 'sin_definir', responsabilidades: [], rol: 'cliente' }

export async function generarPdf(d: Documento, e: Empresa, t: Tercero | undefined, origen?: Documento): Promise<Blob> {
  const huella = esFirmable(d) ? await huellaDe(d, e, t) : undefined
  const codigo = d.tipo === 'legal' ? undefined : await codigoUnico(d, e, t ?? SIN_TERCERO)
  const tt = limpiarPdf(t ?? SIN_TERCERO)
  d = limpiarPdf(d); e = limpiarPdf(e)
  if (e.logo) e = { ...e, logo: await logoAjustado(e.logo) }
  // Documento de una app: sus colores y su logo, junto al de la empresa.
  if (d.marca) { e = { ...e, colorPrimario: d.marca.color2, colorAcento: d.marca.color }; d = { ...d, marca: { ...d.marca, logo: logoUrl(d.marca.logo) } } }
  if (d.tipo === 'legal') return pdf(<Legal d={d} e={e} t={tt} huella={huella} />).toBlob()
  const qr = codigo ? await QR.toDataURL(urlQr(codigo, e), { margin: 0, width: 300 }) : undefined
  const qrSoporte = pideCobro(d.tipo) && !d.ocultarPago && e.cuentas?.length && e.whatsapp
    ? await QR.toDataURL(enlaceWhatsapp(e.whatsapp, `Hola, envío el soporte de pago de ${nombreDoc(d).toLowerCase()} ${d.numero ?? ''}`.trim()), { margin: 0, width: 300, errorCorrectionLevel: 'L' }) : undefined
  const crear = (compacto: boolean) => pdf(<Comercial d={d} e={e} t={tt} x={{ codigo, qr, qrSoporte, origen, compacto }} />).toBlob()
  const normal = await crear(false), hojas = await contarHojas(normal)
  if (hojas < 2) return normal
  // Si compactando un poco se ahorra una hoja, se evita terminar con una casi vacía.
  const compacto = await crear(true)
  return (await contarHojas(compacto)) < hojas ? compacto : normal
}
export async function generarRotulos(d: Documento, e: Empresa, r: DatosRotulo): Promise<Blob> {
  d = limpiarPdf(d); e = limpiarPdf(e); r = limpiarPdf(r)
  if (e.logo) e = { ...e, logo: await logoAjustado(e.logo) }
  const tel = e.whatsapp || e.telefono
  const qr = tel ? await QR.toDataURL(enlaceWhatsapp(tel, `Hola, tengo una novedad con el envío ${d.numero ?? ''}`.trim()), { margin: 0, width: 300, errorCorrectionLevel: 'L' }) : undefined
  return pdf(<Rotulos d={d} e={e} r={r} qr={qr} />).toBlob()
}
const contarHojas = async (b: Blob) => (new TextDecoder('latin1').decode(await b.arrayBuffer()).match(/\/Type \/Page\b(?!s)/g) ?? []).length
export const nombreArchivo = (d: Documento, t?: Tercero) =>
  [nombreDoc(d), d.numero ?? 'borrador', sinTercero(d, t) ? '' : t?.nombre].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+$/, '') + '.pdf'
