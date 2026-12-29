/** Las apps y servicios del grupo, con la marca, los planes y los enlaces que cada una publica en su página. */
import type { AppPropia, PlanApp } from './types'

type P = [nombre: string, mensual: number, implementacion?: number, porUnidad?: string]
export interface Modelo { marca: string; nombre: string; color: string; color2: string; publico: string; descripcion: string; web?: string; enlaces?: [string, string][]; planes: P[]; nota?: string }
const fut = 'https://biocolombiaplus-max.github.io/biofutbol-landing/', soft = 'https://bioauditoria.com/biosoft/'

/** Orden fijo en todas las pantallas; las que agrega el dueño van al final. */
export const ordenar = (l: AppPropia[]) => { const i = (a: AppPropia) => { const k = CATALOGO.findIndex((m) => m.marca === modeloDe(a)?.marca); return k < 0 ? 99 : k }; return [...l].sort((a, b) => i(a) - i(b) || a.nombre.localeCompare(b.nombre)) }

export const CATALOGO: Modelo[] = [
  { marca: 'biofutbol', nombre: 'BioFutbol', color: '#0E7D29', color2: '#0B1626', publico: 'Clubes y escuelas de fútbol', descripcion: 'Plataforma para clubes y escuelas de fútbol: deportistas, pagos, asistencia, torneos, carnet digital y portal para las familias', web: fut,
    enlaces: [['Panel de administración', fut + 'admin/login.html'], ['Clientes nuevos', fut + 'admin/cliente.html?new=1'], ['Cobros', fut + 'admin/crm-cobros.html'], ['Registro de clubes', fut + 'admin/registro.html'], ['Demostración', fut + 'admin/demo.html'], ['Manual del club', fut + 'admin/manual-club.html']],
    planes: [['Básico, hasta 100 deportistas', 79000], ['Esencial, 101 a 200 deportistas', 139000], ['Avanzado, 201 a 400 deportistas', 240000], ['Premium, 401 a 800 deportistas', 450000]],
    nota: 'Implementación gratis. El pago anual equivale a 10 meses. Fuera de Colombia, al mes: US$25, US$45, US$70 y US$130. Más de 800 deportistas se cotiza aparte.' },
  { marca: 'biosos', nombre: 'BioSOS', color: '#D81E45', color2: '#0C1430', publico: 'Empresas de ambulancias', descripcion: 'Sistema integral para empresas de ambulancias: botón SOS, despacho, GPS de la flota, traslados programados y botón de pánico', web: 'https://biosos.vercel.app/',
    planes: [['Arranque (1 a 3 ambulancias)', 149000, 0, 'ambulancias'], ['Operación (mínimo 3)', 249000, 0, 'ambulancias'], ['Seguridad Total (mínimo 3)', 349000, 0, 'ambulancias'], ['Red (desde 15)', 299000, 0, 'ambulancias']],
    nota: 'En Operación y Seguridad Total hay descuento por flota: 10 % de 6 a 15 ambulancias, 15 % de 16 a 30 y 20 % desde 31. Los kits de cámaras se cotizan aparte.' },
  { marca: 'bioadjudica', nombre: 'BIOadjudica', color: '#C26A00', color2: '#11162B', publico: 'Empresas que le venden al Estado', descripcion: 'Plataforma para encontrar, preparar y controlar licitaciones del SECOP II, con alertas, documentos y pliegos leídos con inteligencia artificial', web: 'https://secop-gilt.vercel.app/', enlaces: [['Ingresar', 'https://secop-gilt.vercel.app/ingresar']],
    planes: [['Esencial', 85000], ['Profesional', 130000], ['Agencia', 180000]] },
  { marca: 'biosoft', nombre: 'Biosoft', color: '#4F46E5', color2: '#040720', publico: 'Laboratorios clínicos', descripcion: 'Software para laboratorios clínicos: órdenes, resultados, firma digital, informes con la marca del laboratorio y envío por correo y WhatsApp', web: soft, enlaces: [['Ingresar', soft + 'app.html']],
    planes: [['Individual, 1 usuario', 120000], ['Equipo, 2 a 5 usuarios', 180000], ['Avanzado, 6 a 10 usuarios', 250000], ['Corporativo, 11 a 20 usuarios', 320000]],
    nota: 'La página ofrece hoy la implementación gratis. Sin la promoción cuesta $380.000: agrégala en la ficha del cliente.' },
  { marca: 'bioauditoria', nombre: 'BIOAuditoría', color: '#7B2FBE', color2: '#0D0D1A', publico: 'Consultorios, IPS y laboratorios', descripcion: 'Plataforma de habilitación en salud: documentos de la Resolución 3100, equipos biomédicos, talento humano y seguridad del paciente', web: 'https://bioauditoria.com/landing.html', enlaces: [['Ingresar', 'https://bioauditoria.com/login.html']],
    planes: [['Básico', 80000, 0, 'sedes'], ['Profesional', 150000, 0, 'sedes'], ['Asesor o auditor, hasta 5 clientes', 350000]] },
  { marca: 'bioagente', nombre: 'BioAgente', color: '#0B7A68', color2: '#04210F', publico: 'Negocios que atienden por WhatsApp', descripcion: 'Agente de WhatsApp con inteligencia artificial que responde, agenda citas y registra interesados las 24 horas, sobre la API oficial de Meta', web: 'https://bioagente.vercel.app/', enlaces: [['Portal de vendedoras', 'https://bioagente.vercel.app/vendedoras']],
    planes: [['Esencial, 300 conversaciones', 80000, 150000], ['Pro, 1.000 conversaciones', 160000, 250000], ['Premium, 3.000 conversaciones', 350000, 400000]] },
  { marca: 'biodentis', nombre: 'BioDentis', color: '#D6006E', color2: '#1B1035', publico: 'Consultorios odontológicos', descripcion: 'Software para consultorios odontológicos: historia clínica, odontograma, consentimientos con firma electrónica, agenda, facturación y RIPS',
    planes: [['Básico', 89000], ['Profesional', 179000], ['Clínica', 349000]] },
  { marca: 'biofinanzas', nombre: 'BIOfinanzas', color: '#3F6212', color2: '#050807', publico: 'Entidades con cartera por recuperar', descripcion: 'Plataforma de recuperación de cartera y ventas: importa la base, asigna asesores, cobra por WhatsApp y mide al equipo', web: 'https://biocolombiaplus-max.github.io/biofinanzas/',
    planes: [['Starter, hasta 5 asesores', 89000, 1200000, 'asesores'], ['Profesional, 6 a 20 asesores', 69000, 2500000, 'asesores']] },
  { marca: 'biorx', nombre: 'BioRX', color: '#077A8E', color2: '#6D28D9', publico: 'Centros de radiología', descripcion: 'Software de radiología digital: elimina la placa y los químicos de revelado, y envía cada estudio por WhatsApp',
    planes: [['Básico, 50 estudios (US$70 al mes)', 0], ['Estándar, 100 estudios (US$120 al mes)', 0], ['Avanzado, 200 estudios (US$200 al mes)', 0], ['Plus, sin límite (US$300 al mes)', 0]],
    nota: 'Sus precios están en dólares, más US$200 de implementación. Escribe el valor en pesos en la ficha del cliente.' },
  { marca: 'bioptica', nombre: 'BiOptica', color: '#1D4ED8', color2: '#0B1B4D', publico: 'Ópticas', descripcion: 'Software para ópticas: historia clínica de optometría, pacientes, inventario y consentimientos', planes: [], nota: 'Todavía no publica precios. Define sus planes antes de ofrecerla.' },
  { marca: 'biocontador', nombre: 'Bio Contador', color: '#1A3A52', color2: '#0899A8', publico: 'Personas que declaran renta', descripcion: 'Declaración de renta con apoyo de inteligencia artificial y firma de contadora certificada', web: 'https://biocolombiaplus-max.github.io/yocontador/',
    planes: [['Declaración de renta', 0, 79000], ['Revisión: ¿debo declarar?', 0, 29000]] },
  { marca: 'biomarketing', nombre: 'BIOMarketing', color: '#A8410B', color2: '#4C1D95', publico: 'Negocios que quieren vender más', descripcion: 'Manejo de redes sociales con estrategia y contenido, y creación de tiendas virtuales', web: 'https://biomarketing-casl.vercel.app/',
    planes: [['Redes Emprendedor', 350000], ['Redes Básico', 690000], ['Redes Intermedio', 1290000], ['Tienda virtual Emprende', 0, 198000], ['Tienda virtual Crece', 0, 490000], ['Tienda virtual Pro Empresarial', 0, 890000]] },
]

const claves: Record<string, string[]> = { biofutbol: ['hasta100', '101-200', '201-500', 'mas1000'] }
export const appDe = (m: Modelo, empresaId: string): AppPropia => ({
  id: crypto.randomUUID(), empresaId, creado: new Date().toISOString(), actualizado: '', nombre: m.nombre, descripcion: m.descripcion, publico: m.publico, nota: m.nota, web: m.web, marca: m.marca, color: m.color, color2: m.color2,
  enlaces: [...(m.web && !m.enlaces?.some(([, u]) => u === m.web) ? [{ t: 'Página de ventas', url: m.web }] : []), ...(m.enlaces ?? []).map(([t, url]) => ({ t, url }))],
  planes: m.planes.map(([nombre, mensual, implementacion = 0, porUnidad], i): PlanApp => ({ id: claves[m.marca]?.[i] ?? `${m.marca}-${i + 1}`, nombre, mensual, implementacion, ...(porUnidad ? { porUnidad } : {}) })),
})
/** BioFutbol se cobraba por socio; quien lo agregó entonces todavía tiene esos planes. */
export const planesViejos = (a: AppPropia) => modeloDe(a)?.marca === 'biofutbol' && a.planes.some((p) => p.porUnidad === 'socios')
export const conPlanesVigentes = (a: AppPropia): AppPropia => { const n = appDe(modeloDe(a)!, a.empresaId); return { ...a, planes: n.planes, nota: n.nota } }
const plano = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()
export const modeloDe = (a: { nombre: string; marca?: string }) => CATALOGO.find((m) => m.marca === a.marca) ?? CATALOGO.find((m) => plano(m.nombre) === plano(a.nombre))
/** Marca que se muestra: la que eligió el dueño o, en apps creadas antes, la del catálogo. */
export function marcaDe(a: AppPropia | undefined): { nombre: string; logo?: string; color: string; color2: string } {
  const m = a && modeloDe(a)
  return { nombre: a?.nombre ?? '', logo: a?.logo ?? m?.marca, color: a?.color ?? m?.color ?? '#5B3F86', color2: a?.color2 ?? m?.color2 ?? '#2E2148' }
}
