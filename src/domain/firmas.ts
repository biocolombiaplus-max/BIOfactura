/** Firma con el dedo del contrato de prestación de servicios: qué texto se firmó, quién y cuándo. */
import type { Documento, Empresa, FirmaTrazo, Persona, Tercero } from './types'
import { componer, plantilla, variables } from './plantillas'

export type Parte = 'colaborador' | 'empresa'
const CLAVE = '## Autorización de uso de imagen y voz'
/** El texto actual pacta la firma en pantalla. Los contratos anteriores conservan su texto hasta que el dueño lo cambie. */
export const esFirmable = (d: Documento) => d.tipo === 'legal' && d.plantilla === 'ops' && !!d.cuerpo?.includes(CLAVE)
export const textoAnterior = (d: Documento) => d.plantilla === 'ops' && !d.cuerpo?.includes(CLAVE)
/** Pone el texto vigente y conserva los datos que ya tenía. */
export const conTextoVigente = (d: Documento): Documento => { const p = plantilla('ops')!; return { ...d, cuerpo: p.cuerpo, campos: { ...Object.fromEntries(p.campos.map((c) => [c.k, c.def ?? ''])), ...d.campos } } }
/** Código del texto tal como se lee, con las partes y los valores ya puestos. */
export async function huellaDe(d: Documento, e: Empresa, t?: Tercero): Promise<string> {
  const leido = JSON.stringify([d.titulo ?? '', d.numero ?? '', d.fecha, componer(d.cuerpo ?? '', variables(d, e, t))])
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(leido)))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const codigoCorto = (h: string) => h.slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, '$1-')
export const firmasValidas = (d: Documento, huella: string) => { const de = (x?: FirmaTrazo) => (x?.huella === huella ? x : undefined); return { colaborador: de(d.firmas?.colaborador), empresa: d.firmado ? de(d.firmas?.empresa) : undefined } }
export const ACEPTA: Record<Parte, string[]> = {
  colaborador: ['Leí el contrato completo y lo acepto.', 'Autorizo el uso de mi imagen y mi voz en videos, fotos y redes sociales, también después de terminar el contrato y sin pagos adicionales.', 'Me comprometo a guardar la confidencialidad y autorizo el tratamiento de mis datos personales.'],
  empresa: ['Leí el contrato completo y lo acepto.'],
}
/** Lo que espera la acción del dueño. El contrato de una persona solo cuenta cuando ella ya firmó. */
export const porFirmar = (d: Documento) => !!d.encargado && !d.firmado && d.estado === 'emitido' && (!!d.emisor || (d.tipo === 'legal' && (d.plantilla !== 'ops' || !!d.firmas?.colaborador)))
export const contratosDe = (l: Documento[], p: Persona) => l.filter((d) => d.plantilla === 'ops' && d.estado !== 'anulado' && (d.encargado === p.id || (!!p.terceroId && d.terceroId === p.terceroId)))
export const cuandoTexto = (iso: string) => new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')
