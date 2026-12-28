/**
 * Núcleo DIAN: CUFE/CUDE, QR y XML UBL 2.1 según el Anexo Técnico 1.9 de factura electrónica de venta.
 * El XML sale SIN firma. Faltan la firma XAdES-EPES con certificado digital y el envío al servicio web
 * de la DIAN, que deben hacerse en un servidor (ver docs/ROADMAP-DIAN.md).
 */
import type { Documento, Empresa, Identidad, Tercero } from './types'
import { totales, totalLinea } from './calculo'
import { dv, municipio } from './formato'

export async function sha384(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-384', new TextEncoder().encode(s))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const f2 = (n: number) => n.toFixed(2)

export interface DatosCufe { numero: string; fecha: string; hora: string; subtotal: number; iva: number; inc?: number; ica?: number; total: number; nitEmisor: string; idAdquirente: string; clave: string; ambiente: '1' | '2' }
/** CUFE (con clave técnica) y CUDE (con PIN del software) comparten la misma composición. */
export const cufe = (d: DatosCufe) => sha384(
  d.numero + d.fecha + d.hora + f2(d.subtotal) + '01' + f2(d.iva) + '04' + f2(d.inc ?? 0) + '03' + f2(d.ica ?? 0) + f2(d.total) + d.nitEmisor + d.idAdquirente + d.clave + d.ambiente)

const amb = (e: Empresa) => (e.dian.ambiente === 'produccion' ? '1' : '2') as '1' | '2'
const horaDian = (d: Documento) => (d.hora ?? '00:00:00') + '-05:00'
export const urlQr = (cod: string, e: Empresa) => `https://catalogo-vpfe${amb(e) === '1' ? '' : '-hab'}.dian.gov.co/document/searchqr?documentkey=${cod}`

export const esElectronico = (d: Pick<Documento, 'tipo'>) => d.tipo === 'factura' || d.tipo === 'nota_credito' || d.tipo === 'nota_debito'
const claveDe = (d: Documento, e: Empresa) => (d.tipo === 'factura' ? e.dian.resolucion?.claveTecnica : e.dian.pin) ?? ''

export async function codigoUnico(d: Documento, e: Empresa, t: Tercero): Promise<string | undefined> {
  const clave = claveDe(d, e)
  if (!esElectronico(d) || !d.numero || !clave) return undefined
  const T = totales(d.lineas)
  return cufe({ numero: d.numero, fecha: d.fecha, hora: horaDian(d), subtotal: T.subtotal, iva: T.iva, total: T.total, nitEmisor: e.numeroId, idAdquirente: t.numeroId, clave, ambiente: amb(e) })
}

export interface Revision { ok: boolean; texto: string }
export function preparacionDian(e: Empresa, ahora: string): Revision[] {
  const r = e.dian.resolucion
  return [
    { ok: e.tipoId === '31' && !!e.numeroId, texto: 'NIT con dígito de verificación' },
    { ok: !!e.direccion && !!e.municipio, texto: 'Dirección y municipio de la empresa, iguales al RUT' },
    { ok: !!e.correo, texto: 'Correo de facturación' },
    { ok: e.responsableIva !== 'sin_definir', texto: 'Responsabilidad frente al IVA definida según el RUT' },
    { ok: !!r?.numero && !!r.claveTecnica && r.hasta >= r.desde, texto: 'Resolución de numeración con clave técnica' },
    { ok: !!r?.vigenciaHasta && r.vigenciaHasta >= ahora, texto: 'Resolución vigente' },
    { ok: !!e.dian.softwareId && !!e.dian.pin, texto: 'Identificador y PIN del software registrados en la DIAN' },
  ]
}

/** Errores que impiden emitir una factura o nota. */
export function validarFiscal(d: Documento, e: Empresa, t?: Tercero): string[] {
  const err: string[] = []
  if (!t) err.push('Elige el cliente.')
  else if (!t.numeroId) err.push('El cliente no tiene número de identificación.')
  if (!d.lineas.length) err.push('Agrega al menos un producto o servicio.')
  if (d.lineas.some((l) => !l.nombre.trim() || !(l.cantidad > 0) || !(l.precio >= 0))) err.push('Revisa los ítems: cada uno necesita nombre, cantidad y precio.')
  if (e.responsableIva === 'sin_definir') err.push('Define en Configuración si la empresa es responsable de IVA (casilla 53 del RUT: código 48 = sí, 49 = no).')
  if (e.responsableIva === 'no' && d.lineas.some((l) => l.iva === 19 || l.iva === 5)) err.push('La empresa figura como no responsable de IVA: no puede cobrarlo. Cambia el IVA de los ítems a "Excluido".')
  if ((d.tipo === 'nota_credito' || d.tipo === 'nota_debito') && !d.origenId) err.push('Una nota debe corregir una factura: elige cuál.')
  const r = e.dian.resolucion
  if (d.tipo === 'factura' && r?.numero) {
    const n = Math.max(e.numeracion.factura.siguiente, r.desde)
    if (n > r.hasta) err.push(`Se agotó el rango autorizado (${r.desde} a ${r.hasta}). Solicita una nueva resolución.`)
    if (d.fecha < r.vigenciaDesde || d.fecha > r.vigenciaHasta) err.push('La fecha está fuera de la vigencia de la resolución de numeración.')
  }
  return err
}

const x = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
const cop = (tag: string, n: number) => `<cbc:${tag} currencyID="COP">${f2(n)}</cbc:${tag}>`
const AG = 'schemeAgencyID="195" schemeAgencyName="CO, DIAN (Dirección de Impuestos y Aduanas Nacionales)"'
const idc = (tag: string, i: Identidad) => `<cbc:${tag} ${AG}${i.tipoId === '31' ? ` schemeID="${dv(i.numeroId)}"` : ''} schemeName="${i.tipoId}">${x(i.numeroId)}</cbc:${tag}>`

function direccion(tag: string, i: Identidad) {
  const m = municipio(i.municipio)
  return m ? `<cac:${tag}><cbc:ID>${m.codigo}</cbc:ID><cbc:CityName>${x(m.nombre)}</cbc:CityName><cbc:CountrySubentity>${x(m.depto)}</cbc:CountrySubentity><cbc:CountrySubentityCode>${m.codDepto}</cbc:CountrySubentityCode><cac:AddressLine><cbc:Line>${x(i.direccion)}</cbc:Line></cac:AddressLine><cac:Country><cbc:IdentificationCode>CO</cbc:IdentificationCode><cbc:Name languageID="es">Colombia</cbc:Name></cac:Country></cac:${tag}>` : ''
}
function parte(tag: string, i: Identidad, prefijo?: string) {
  const esq = i.responsableIva === 'si' ? ['01', 'IVA'] : ['ZZ', 'No aplica']
  return `<cac:${tag}><cbc:AdditionalAccountID>${i.tipoPersona === 'juridica' ? 1 : 2}</cbc:AdditionalAccountID><cac:Party>` +
    (i.tipoPersona === 'natural' ? `<cac:PartyIdentification>${idc('ID', i)}</cac:PartyIdentification>` : '') +
    `<cac:PartyName><cbc:Name>${x(i.nombreComercial || i.nombre)}</cbc:Name></cac:PartyName>` +
    (i.municipio ? `<cac:PhysicalLocation>${direccion('Address', i)}</cac:PhysicalLocation>` : '') +
    `<cac:PartyTaxScheme><cbc:RegistrationName>${x(i.nombre)}</cbc:RegistrationName>${idc('CompanyID', i)}<cbc:TaxLevelCode listName="${i.responsableIva === 'si' ? 48 : 49}">${x((i.responsabilidades.length ? i.responsabilidades : ['R-99-PN']).join(';'))}</cbc:TaxLevelCode>${direccion('RegistrationAddress', i)}<cac:TaxScheme><cbc:ID>${esq[0]}</cbc:ID><cbc:Name>${esq[1]}</cbc:Name></cac:TaxScheme></cac:PartyTaxScheme>` +
    `<cac:PartyLegalEntity><cbc:RegistrationName>${x(i.nombre)}</cbc:RegistrationName>${idc('CompanyID', i)}${prefijo !== undefined ? `<cac:CorporateRegistrationScheme><cbc:ID>${x(prefijo)}</cbc:ID></cac:CorporateRegistrationScheme>` : ''}</cac:PartyLegalEntity>` +
    `<cac:Contact>${i.telefono ? `<cbc:Telephone>${x(i.telefono)}</cbc:Telephone>` : ''}${i.correo ? `<cbc:ElectronicMail>${x(i.correo)}</cbc:ElectronicMail>` : ''}</cac:Contact></cac:Party></cac:${tag}>`
}
const subImp = (base: number, iva: number, tarifa: number) => `<cac:TaxSubtotal>${cop('TaxableAmount', base)}${cop('TaxAmount', iva)}<cac:TaxCategory><cbc:Percent>${f2(tarifa)}</cbc:Percent><cac:TaxScheme><cbc:ID>01</cbc:ID><cbc:Name>IVA</cbc:Name></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>`

const TIPOS = {
  factura: { raiz: 'Invoice', perfil: 'DIAN 2.1: Factura Electrónica de Venta', custom: '10', linea: 'InvoiceLine', cant: 'InvoicedQuantity', monto: 'LegalMonetaryTotal', cod: 'CUFE-SHA384' },
  nota_credito: { raiz: 'CreditNote', perfil: 'DIAN 2.1: Nota Crédito de Factura Electrónica de Venta', custom: '20', linea: 'CreditNoteLine', cant: 'CreditedQuantity', monto: 'LegalMonetaryTotal', cod: 'CUDE-SHA384' },
  nota_debito: { raiz: 'DebitNote', perfil: 'DIAN 2.1: Nota Débito de Factura Electrónica de Venta', custom: '30', linea: 'DebitNoteLine', cant: 'DebitedQuantity', monto: 'RequestedMonetaryTotal', cod: 'CUDE-SHA384' },
} as const

export async function generarXml(d: Documento, e: Empresa, t: Tercero, origen?: Documento): Promise<string> {
  if (!esElectronico(d) || !d.numero) throw new Error('Solo las facturas y notas emitidas generan XML.')
  const c = TIPOS[d.tipo as keyof typeof TIPOS], T = totales(d.lineas), r = e.dian.resolucion
  const cod = (await codigoUnico(d, e, t)) ?? ''
  const seg = await sha384(e.dian.softwareId + e.dian.pin + d.numero)
  const codOrigen = origen ? (await codigoUnico(origen, e, t)) ?? '' : ''
  const grav = T.porTarifa.filter((p) => p.tarifa !== 'EXC')
  const pref = (d.tipo === 'factura' ? r?.prefijo : undefined) ?? e.numeracion[d.tipo].prefijo
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<${c.raiz} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${c.raiz}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:sts="dian:gov:co:facturaelectronica:Structures-2-1" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" xmlns:xades141="http://uri.etsi.org/01903/v1.4.1#">
<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent><sts:DianExtensions>${d.tipo === 'factura' && r ? `<sts:InvoiceControl><sts:InvoiceAuthorization>${x(r.numero)}</sts:InvoiceAuthorization><sts:AuthorizationPeriod><cbc:StartDate>${r.vigenciaDesde}</cbc:StartDate><cbc:EndDate>${r.vigenciaHasta}</cbc:EndDate></sts:AuthorizationPeriod><sts:AuthorizedInvoices><sts:Prefix>${x(r.prefijo)}</sts:Prefix><sts:From>${r.desde}</sts:From><sts:To>${r.hasta}</sts:To></sts:AuthorizedInvoices></sts:InvoiceControl>` : ''}<sts:InvoiceSource><cbc:IdentificationCode listAgencyID="6" listAgencyName="United Nations Economic Commission for Europe" listSchemeURI="urn:oasis:names:specification:ubl:codelist:gc:CountryIdentificationCode-2.1">CO</cbc:IdentificationCode></sts:InvoiceSource><sts:SoftwareProvider><sts:ProviderID ${AG} schemeID="${dv(e.numeroId)}" schemeName="31">${x(e.numeroId)}</sts:ProviderID><sts:SoftwareID ${AG}>${x(e.dian.softwareId)}</sts:SoftwareID></sts:SoftwareProvider><sts:SoftwareSecurityCode ${AG}>${seg}</sts:SoftwareSecurityCode><sts:AuthorizationProvider><sts:AuthorizationProviderID ${AG} schemeID="4" schemeName="31">800197268</sts:AuthorizationProviderID></sts:AuthorizationProvider><sts:QRCode>${x(urlQr(cod, e))}</sts:QRCode></sts:DianExtensions></ext:ExtensionContent></ext:UBLExtension><!-- Aquí va la firma XAdES-EPES --><ext:UBLExtension><ext:ExtensionContent/></ext:UBLExtension></ext:UBLExtensions>
<cbc:UBLVersionID>UBL 2.1</cbc:UBLVersionID><cbc:CustomizationID>${c.custom}</cbc:CustomizationID><cbc:ProfileID>${c.perfil}</cbc:ProfileID><cbc:ProfileExecutionID>${amb(e)}</cbc:ProfileExecutionID><cbc:ID>${x(d.numero)}</cbc:ID><cbc:UUID schemeID="${amb(e)}" schemeName="${c.cod}">${cod}</cbc:UUID><cbc:IssueDate>${d.fecha}</cbc:IssueDate><cbc:IssueTime>${horaDian(d)}</cbc:IssueTime>${d.tipo === 'factura' ? `${d.vence ? `<cbc:DueDate>${d.vence}</cbc:DueDate>` : ''}<cbc:InvoiceTypeCode>01</cbc:InvoiceTypeCode>` : d.tipo === 'nota_credito' ? '<cbc:CreditNoteTypeCode>91</cbc:CreditNoteTypeCode>' : ''}${d.notas ? `<cbc:Note>${x(d.notas)}</cbc:Note>` : ''}<cbc:DocumentCurrencyCode>COP</cbc:DocumentCurrencyCode><cbc:LineCountNumeric>${d.lineas.length}</cbc:LineCountNumeric>
${origen ? `<cac:DiscrepancyResponse><cbc:ReferenceID>${x(origen.numero)}</cbc:ReferenceID><cbc:ResponseCode>${x(d.concepto ?? '')}</cbc:ResponseCode><cbc:Description>${x(d.asunto || CONCEPTOS[d.tipo as 'nota_credito']?.[d.concepto ?? ''])}</cbc:Description></cac:DiscrepancyResponse>` : ''}${d.ordenCompra ? `<cac:OrderReference><cbc:ID>${x(d.ordenCompra)}</cbc:ID></cac:OrderReference>` : ''}${origen ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${x(origen.numero)}</cbc:ID><cbc:UUID schemeName="CUFE-SHA384">${codOrigen}</cbc:UUID><cbc:IssueDate>${origen.fecha}</cbc:IssueDate></cac:InvoiceDocumentReference></cac:BillingReference>` : ''}
${parte('AccountingSupplierParty', e, pref)}
${parte('AccountingCustomerParty', t)}
<cac:PaymentMeans><cbc:ID>${d.formaPago === 'credito' ? 2 : 1}</cbc:ID><cbc:PaymentMeansCode>${x(d.medioPago || '1')}</cbc:PaymentMeansCode>${d.formaPago === 'credito' && d.vence ? `<cbc:PaymentDueDate>${d.vence}</cbc:PaymentDueDate>` : ''}</cac:PaymentMeans>
${grav.length ? `<cac:TaxTotal>${cop('TaxAmount', T.iva)}${grav.map((p) => subImp(p.base, p.iva, p.tarifa as number)).join('')}</cac:TaxTotal>` : ''}
<cac:${c.monto}>${cop('LineExtensionAmount', T.subtotal)}${cop('TaxExclusiveAmount', grav.reduce((s, p) => s + p.base, 0))}${cop('TaxInclusiveAmount', T.total)}${cop('PayableAmount', T.total)}</cac:${c.monto}>
${d.lineas.map((l, i) => {
    const L = totalLinea(l)
    return `<cac:${c.linea}><cbc:ID>${i + 1}</cbc:ID><cbc:${c.cant} unitCode="94">${l.cantidad.toFixed(6)}</cbc:${c.cant}>${cop('LineExtensionAmount', L.base)}${L.descuento ? `<cac:AllowanceCharge><cbc:ID>1</cbc:ID><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>Descuento comercial</cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>${f2(l.descuento)}</cbc:MultiplierFactorNumeric>${cop('Amount', L.descuento)}${cop('BaseAmount', L.bruto)}</cac:AllowanceCharge>` : ''}${l.iva !== 'EXC' ? `<cac:TaxTotal>${cop('TaxAmount', L.iva)}${subImp(L.base, L.iva, l.iva)}</cac:TaxTotal>` : ''}<cac:Item><cbc:Description>${x(l.nombre)}</cbc:Description><cac:StandardItemIdentification><cbc:ID schemeID="999" schemeName="Estándar de adopción del contribuyente">${x(l.codigo || i + 1)}</cbc:ID></cac:StandardItemIdentification></cac:Item><cac:Price>${cop('PriceAmount', l.precio)}<cbc:BaseQuantity unitCode="94">${l.cantidad.toFixed(6)}</cbc:BaseQuantity></cac:Price></cac:${c.linea}>`
  }).join('\n')}
</${c.raiz}>`
}

export const CONCEPTOS: Record<'nota_credito' | 'nota_debito', Record<string, string>> = {
  nota_credito: { '1': 'Devolución parcial de los bienes o no aceptación parcial del servicio', '2': 'Anulación de factura electrónica', '3': 'Rebaja o descuento parcial o total', '4': 'Ajuste de precio', '5': 'Descuento comercial por pronto pago', '6': 'Descuento comercial por volumen de ventas' },
  nota_debito: { '1': 'Intereses', '2': 'Gastos por cobrar', '3': 'Cambio del valor', '4': 'Otros' },
}
export const MEDIOS_PAGO: Record<string, string> = { '47': 'Transferencia bancaria', '10': 'Efectivo', '42': 'Consignación bancaria', '48': 'Tarjeta crédito', '49': 'Tarjeta débito', '20': 'Cheque', '1': 'Otro / acordado' }
