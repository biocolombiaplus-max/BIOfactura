import { pdf } from '@react-pdf/renderer'
import QR from 'qrcode'
import type { Documento, Empresa, Tercero } from '../domain/types'
import { codigoUnico, urlQr } from '../domain/dian'
import { limpiarPdf } from '../domain/formato'
import { enlaceWhatsapp, nombreDoc, pideCobro } from '../domain/documentos'
import { Comercial } from './Comercial'
import { Legal } from './Legal'

const SIN_TERCERO: Tercero = { id: '', empresaId: '', creado: '', actualizado: '', nombre: '', tipoPersona: 'juridica', tipoId: '31', numeroId: '', responsableIva: 'sin_definir', responsabilidades: [], rol: 'cliente' }

export async function generarPdf(d: Documento, e: Empresa, t: Tercero | undefined, origen?: Documento): Promise<Blob> {
  const codigo = d.tipo === 'legal' ? undefined : await codigoUnico(d, e, t ?? SIN_TERCERO)
  const tt = limpiarPdf(t ?? SIN_TERCERO)
  d = limpiarPdf(d); e = limpiarPdf(e)
  if (d.tipo === 'legal') return pdf(<Legal d={d} e={e} t={tt} />).toBlob()
  const qr = codigo ? await QR.toDataURL(urlQr(codigo, e), { margin: 0, width: 300 }) : undefined
  const qrSoporte = pideCobro(d.tipo) && !d.ocultarPago && e.cuentas?.length && e.whatsapp
    ? await QR.toDataURL(enlaceWhatsapp(e.whatsapp, `Hola, envío el soporte de pago de ${nombreDoc(d).toLowerCase()} ${d.numero ?? ''}`.trim()), { margin: 0, width: 300, errorCorrectionLevel: 'L' }) : undefined
  return pdf(<Comercial d={d} e={e} t={tt} x={{ codigo, qr, qrSoporte, origen }} />).toBlob()
}
export const nombreArchivo = (d: Documento, t?: Tercero) =>
  [nombreDoc(d), d.numero ?? 'borrador', t?.nombre].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+$/, '') + '.pdf'
