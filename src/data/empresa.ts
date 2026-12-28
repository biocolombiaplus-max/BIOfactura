import type { Empresa } from '../domain/types'
import { numeracionInicial } from '../domain/documentos'

export const empresaVacia = (): Empresa => ({
  id: crypto.randomUUID(), creado: new Date().toISOString(), actualizado: new Date().toISOString(),
  nombre: '', tipoPersona: 'juridica', tipoId: '31', numeroId: '', responsableIva: 'sin_definir', responsabilidades: ['R-99-PN'],
  representante: '', cedulaRepresentante: '', colorPrimario: '#5B3F86', colorAcento: '#CC6E3C',
  condicionesCotizacion: 'Precios en pesos colombianos.\nTiempo de entrega: por confirmar según disponibilidad.\nForma de pago: 50% de anticipo y 50% contra entrega.\nLos equipos incluyen garantía del fabricante.',
  notaFactura: '', numeracion: numeracionInicial(), dian: { ambiente: 'pruebas', softwareId: '', pin: '' },
})

/** Empresa precargada desde `empresa.local.json` (archivo privado, ignorado por git). */
const locales = import.meta.glob<Partial<Empresa>>('./empresa.local.json', { eager: true, import: 'default' })
export const empresaLocal = (): Empresa | undefined => {
  const l = Object.values(locales)[0]
  return l ? { ...empresaVacia(), ...l } : undefined
}
