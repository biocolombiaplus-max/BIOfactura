/** Guiones listos para grabar o diseñar, armados con fórmulas probadas de publicidad. */
import type { Escena } from './types'
export interface Datos { tema: string; publico: string; problema: string; beneficio: string; accion: string }
interface Formula { id: string; nombre: string; para: string; formato: string; escenas: (d: Datos) => [string, string][]; texto: (d: Datos) => string }
const M = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const FORMULAS: Formula[] = [
  { id: 'problema', nombre: 'Problema y solución', para: 'Video corto para vender', formato: 'reel', texto: (d) => `¿${M(d.problema)}? Con ${d.tema} ${d.beneficio}.\n\n${M(d.accion)}.`,
    escenas: (d) => [['Primer plano mirando a cámara. Texto grande con la pregunta.', `Si eres ${d.publico}, esto te suena: ${d.problema}.`], ['Muestra el problema en la vida real: papeles, chats, desorden.', 'Se pierde tiempo, se pierde dinero y nadie tiene la información a la mano.'], [`Pantalla de ${d.tema} funcionando en el celular.`, `Con ${d.tema}, ${d.beneficio}.`], ['Persona tranquila usando la solución. Logo al cierre.', `${M(d.accion)}.`]] },
  { id: 'tutorial', nombre: 'Tutorial en 3 pasos', para: 'Enseñar a usar algo', formato: 'reel', texto: (d) => `Guárdalo para cuando lo necesites: ${d.beneficio} en 3 pasos con ${d.tema}.\n\n${M(d.accion)}.`,
    escenas: (d) => [['Título en pantalla: “En 3 pasos”.', `Te muestro cómo ${d.publico} logra que ${d.beneficio}, en tres pasos.`], ['Grabación de pantalla del paso 1.', `Uno: abre ${d.tema} y entra con tu usuario.`], ['Grabación de pantalla del paso 2.', 'Dos: registra la información una sola vez.'], ['Grabación de pantalla del resultado.', `Tres: listo. ${M(d.beneficio)}.`], ['Vuelve a cámara. Texto con el llamado a la acción.', `${M(d.accion)}.`]] },
  { id: 'mito', nombre: 'Mito y realidad', para: 'Responder dudas y objeciones', formato: 'reel', texto: (d) => `Mito: ${d.problema} es normal. Realidad: ${d.beneficio}.\n\n¿Tú qué opinas? Te leemos.`,
    escenas: (d) => [['Texto “MITO” en rojo.', `Mucha gente cree que esto es normal: ${d.problema}.`], ['Texto “REALIDAD” en verde.', `La realidad es que con ${d.tema} ${d.beneficio}.`], ['Ejemplo real o captura de la solución.', `Por eso cada vez más ${d.publico} hacen el cambio.`], ['Cierre con logo.', `${M(d.accion)}.`]] },
  { id: 'historia', nombre: 'Historia de un cliente', para: 'Generar confianza', formato: 'video', texto: (d) => `Así trabaja hoy un cliente que usa ${d.tema}.\n\n${M(d.accion)}.`,
    escenas: (d) => [['Presenta al cliente en su lugar de trabajo, con su autorización.', '¿Quién eres y qué haces?'], ['Cliente a cámara.', `¿Cómo era antes? Cuéntanos de esto: ${d.problema}.`], ['Imágenes del cliente usando la solución.', `¿Qué cambió con ${d.tema}?`], ['Cliente a cámara y logo.', '¿A quién se lo recomendarías?']] },
  { id: 'carrusel', nombre: 'Carrusel educativo', para: 'Imágenes que se guardan', formato: 'carrusel', texto: (d) => `Desliza y guárdalo. Una guía rápida para ${d.publico}.\n\n${M(d.accion)}.`,
    escenas: (d) => [['Portada con título grande y una sola imagen.', `Lo que ${d.publico} debe saber`], ['Imagen 2: el problema, con un ícono.', M(d.problema)], ['Imagen 3: por qué ocurre.', 'Porque la información está en muchos lugares y depende de una persona'], ['Imagen 4: la solución.', `${d.tema}: ${d.beneficio}`], ['Imagen 5: llamado a la acción con logo.', M(d.accion)]] },
  { id: 'oferta', nombre: 'Imagen de oferta', para: 'Una sola imagen', formato: 'imagen', texto: (d) => `${M(d.beneficio)} con ${d.tema}. Pensado para ${d.publico}.\n\n${M(d.accion)}.`,
    escenas: (d) => [['Título principal, máximo 7 palabras.', M(d.beneficio)], ['Imagen central del producto en uso, fondo limpio.', d.tema], ['Franja inferior con botón y WhatsApp.', M(d.accion)]] },
]
export const escribir = (id: string, d: Datos): { escenas: Escena[]; texto: string; formato: string } => {
  const f = FORMULAS.find((x) => x.id === id)!, l = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim().replace(/[.?¿!¡]+$/g, '').replace(/^¿/, '')])) as unknown as Datos
  return { formato: f.formato, texto: f.texto(l), escenas: f.escenas(l).map(([visual, voz]) => ({ id: crypto.randomUUID(), visual, voz })) }
}
export const guionTexto = (titulo: string, e: Escena[]) => [titulo.toUpperCase(), ...e.map((x, i) => `${i + 1}. SE VE: ${x.visual}\n   SE DICE: ${x.voz}`)].join('\n\n')
