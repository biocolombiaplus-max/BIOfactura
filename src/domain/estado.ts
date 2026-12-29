/** Estado de los equipos: nuevos o usados, con la aclaración que corresponda. */
import type { Documento, Linea } from './types'
import type { Bloque } from './plantillas'

export const ESTADOS: [string, string][] = [['', 'Sin indicar'], ['nuevo', 'Nuevo'], ['usado', 'Usado']]
const punto = (s: string) => (/[.!?]$/.test(s) ? s : s + '.')

/** Sello corto y frase para el cliente. Si hay una aclaración, nunca se afirma que todo funciona perfecto. */
export function estadoTexto(l: Pick<Linea, 'condicion' | 'condicionNota'>): { sello: string; frase: string; aclara: boolean } | undefined {
  const nota = l.condicionNota?.trim()
  if (l.condicion === 'nuevo') return { sello: 'Equipo nuevo', frase: nota ? punto(nota) : '', aclara: false }
  if (l.condicion !== 'usado') return undefined
  return nota
    ? { sello: 'Equipo usado', frase: `Revisado antes de la venta. Se informa al cliente: ${punto(nota)}`, aclara: true }
    : { sello: 'Usado, 100 % operativo', frase: 'Revisado y probado: está en óptimas condiciones y todas sus funciones trabajan perfectamente.', aclara: false }
}
const usados = (d: Pick<Documento, 'lineas'>) => d.lineas.filter((l) => l.condicion === 'usado')
export const hayUsados = (d: Pick<Documento, 'lineas'>) => usados(d).length > 0

/** En contratos y actas con equipos usados: lo declara en una cláusula y corrige la frase que promete bienes nuevos. */
export function conEstado(bloques: Bloque[], d: Documento): Bloque[] {
  const l = usados(d)
  if (!l.length || !bloques.some((b) => b.tipo === 'tabla')) return bloques
  const cambia = bloques.map((b) => (b.texto.startsWith('Entregar bienes nuevos, originales') ? { ...b, texto: 'Entregar los bienes originales, en el estado declarado en este contrato y conformes con la oferta.' } : b))
  if (d.plantilla !== 'compraventa') return cambia
  const nueva: Bloque[] = [{ tipo: 'titulo', texto: 'Estado de los bienes' },
    { tipo: 'parrafo', texto: 'EL COMPRADOR declara que fue informado de que los siguientes bienes son usados y acepta comprarlos en el estado que aquí se describe:' },
    ...l.map((x): Bloque => ({ tipo: 'vineta', texto: `**${x.nombre}:** ${estadoTexto(x)!.frase}` }))]
  const i = cambia.findIndex((b, k) => b.tipo === 'titulo' && k > cambia.findIndex((c) => c.tipo === 'tabla'))
  return i < 0 ? [...cambia, ...nueva] : [...cambia.slice(0, i), ...nueva, ...cambia.slice(i)]
}
