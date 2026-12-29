const archivos = import.meta.glob<string>('../assets/apps/*.png', { eager: true, query: '?url', import: 'default' })
const porClave = Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k.replace(/^.*\/|\.png$/g, ''), v]))
/** Dirección del logo de una app: del catálogo por su clave, o la imagen que subió el dueño. */
export const logoUrl = (logo?: string) => (logo ? porClave[logo] ?? (logo.startsWith('data:') ? logo : undefined) : undefined)
