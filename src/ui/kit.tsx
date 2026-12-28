import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { MUNICIPIOS, municipio, numero } from '../domain/formato'

export const ir = (r: string) => { location.hash = '#/' + r }
export function useRuta() {
  const [r, set] = useState(location.hash)
  useEffect(() => { const f = () => { set(location.hash); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
}

export function Boton({ v = 'normal', className = '', ...p }: { v?: 'primario' | 'normal' | 'suave' | 'peligro' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn btn-${v} ${className}`} {...p} />
}
export function Campo({ label, ayuda, children, ancho }: { label: string; ayuda?: string; children: ReactNode; ancho?: boolean }) {
  return <label className={'campo' + (ancho ? ' ancho' : '')}><span>{label}</span>{children}{ayuda ? <small>{ayuda}</small> : null}</label>
}
type I = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>
export const Texto = ({ valor, alCambiar, ...p }: { valor?: string; alCambiar: (s: string) => void } & I) => <input value={valor ?? ''} onChange={(e) => alCambiar(e.target.value)} {...p} />
export function Area({ valor, alCambiar, filas = 3, placeholder }: { valor?: string; alCambiar: (s: string) => void; filas?: number; placeholder?: string }) {
  return <textarea rows={filas} value={valor ?? ''} placeholder={placeholder} onChange={(e) => alCambiar(e.target.value)} />
}
/** Número con separador de miles; acepta coma decimal. */
export function Numero({ valor, alCambiar, prefijo, ...p }: { valor?: number; alCambiar: (n: number) => void; prefijo?: string } & I) {
  const [txt, set] = useState<string>()
  const cambiar = (s: string) => {
    const limpio = s.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, ''), [ent, dec] = limpio.split(',')
    set((ent ? numero(Number(ent)) : '') + (dec !== undefined ? ',' + dec.slice(0, 2) : ''))
    alCambiar(Number(`${ent || 0}.${(dec ?? '').slice(0, 2) || 0}`))
  }
  return <span className="num">{prefijo ? <i>{prefijo}</i> : null}<input inputMode="decimal" value={txt ?? (valor ? numero(valor) : '')} placeholder="0" onFocus={(e) => e.target.select()} onBlur={() => set(undefined)} onChange={(e) => cambiar(e.target.value)} {...p} /></span>
}
export function Elegir({ valor, alCambiar, opciones, ...p }: { valor?: string; alCambiar: (s: string) => void; opciones: [string, string][]; disabled?: boolean; 'aria-label'?: string }) {
  return <select value={valor ?? ''} onChange={(e) => alCambiar(e.target.value)} {...p}>{opciones.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
}

export interface Opcion { id: string; titulo: string; sub?: string; busca?: string }
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function Buscador({ opciones, alElegir, crear, placeholder, valor, etiqueta }: { opciones: Opcion[]; alElegir: (id: string) => void; crear?: (txt: string) => void; placeholder: string; valor?: string; etiqueta: string }) {
  const [q, setQ] = useState<string>(), [i, setI] = useState(0), id = useId(), abierto = q !== undefined
  const n = plano(q ?? '')
  const lista = abierto ? opciones.filter((o) => plano(o.titulo + ' ' + (o.sub ?? '') + ' ' + (o.busca ?? '')).includes(n)).slice(0, 30) : []
  const total = lista.length + (crear ? 1 : 0)
  const tomar = (k: number) => { if (k < lista.length) alElegir(lista[k].id); else if (crear) crear(q ?? ''); else return; setQ(undefined) }
  return <div className="buscador" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setQ(undefined) }}>
    <input role="combobox" aria-label={etiqueta} aria-expanded={abierto} aria-controls={id} aria-activedescendant={abierto && total ? `${id}-${i}` : undefined} placeholder={placeholder} value={q ?? valor ?? ''} autoComplete="off"
      onFocus={() => { setQ(''); setI(0) }} onClick={() => { if (!abierto) setQ('') }} onChange={(e) => { setQ(e.target.value); setI(0) }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, total - 1)) }
        if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(i - 1, 0)) }
        if (e.key === 'Enter' && abierto) { e.preventDefault(); tomar(i); (e.target as HTMLElement).blur() }
        if (e.key === 'Escape') { e.stopPropagation(); setQ(undefined) }
      }} />
    {abierto ? <ul id={id} role="listbox">
      {lista.map((o, k) => <li key={o.id} id={`${id}-${k}`} role="option" aria-selected={k === i} onMouseDown={(e) => { e.preventDefault(); tomar(k); (document.activeElement as HTMLElement)?.blur() }}><b>{o.titulo}</b>{o.sub ? <span>{o.sub}</span> : null}</li>)}
      {crear ? <li id={`${id}-${lista.length}`} role="option" aria-selected={i === lista.length} className="crear" onMouseDown={(e) => { e.preventDefault(); tomar(lista.length); (document.activeElement as HTMLElement)?.blur() }}>{q ? `Crear “${q}”` : 'Crear nuevo'}</li> : null}
      {!total ? <li className="nada">Sin resultados</li> : null}
    </ul> : null}
  </div>
}
const OPC_MUN = MUNICIPIOS.map((m) => ({ id: m.codigo, titulo: m.texto }))
export const Municipio = ({ valor, alCambiar }: { valor?: string; alCambiar: (c: string) => void }) => <Buscador etiqueta="Municipio" placeholder="Escribe la ciudad" opciones={OPC_MUN} valor={municipio(valor)?.texto} alElegir={alCambiar} />

export function Modal({ titulo, cerrar, children, pie }: { titulo: string; cerrar: () => void; children: ReactNode; pie?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); cerrar() }}>
    <header><h2>{titulo}</h2><button type="button" className="icono" aria-label="Cerrar" onClick={cerrar}><X size={20} /></button></header>
    <div className="cuerpo">{children}</div>{pie ? <footer>{pie}</footer> : null}
  </dialog>
}

let avisar: (m: { t: string; mal?: boolean } | undefined) => void = () => {}
export const aviso = (t: string, mal = false) => avisar({ t, mal })
export function Avisos() {
  const [m, set] = useState<{ t: string; mal?: boolean }>()
  avisar = set
  useEffect(() => { if (!m) return; const k = setTimeout(() => set(undefined), m.mal ? 7000 : 3500); return () => clearTimeout(k) }, [m])
  return <div role="status" aria-live="polite" className="avisos">{m ? <div className={'aviso' + (m.mal ? ' mal' : '')}>{m.t}</div> : null}</div>
}

/** Reduce la imagen y la convierte a PNG, formato que acepta el PDF. */
export async function leerImagen(f: File, max: number): Promise<string> {
  const url = URL.createObjectURL(f)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const w0 = img.naturalWidth || max, h0 = img.naturalHeight || max, k = Math.min(1, max / Math.max(w0, h0)), c = document.createElement('canvas')
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/png')
  } finally { URL.revokeObjectURL(url) }
}
export function SubirImagen({ valor, alCambiar, texto, max = 900 }: { valor?: string; alCambiar: (s?: string) => void; texto: string; max?: number }) {
  return <div className="subir">{valor ? <img src={valor} alt="" /> : null}
    <label className="btn btn-normal">{valor ? 'Cambiar' : texto}<input type="file" accept="image/*" className="oculto" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { alCambiar(await leerImagen(f, max)) } catch { aviso('No se pudo leer la imagen. Prueba con PNG o JPG.', true) } }} /></label>
    {valor ? <Boton v="suave" onClick={() => alCambiar(undefined)}>Quitar</Boton> : null}</div>
}
export function descargar(b: Blob, nombre: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
/** Marca de cada tipo de documento: el pétalo del emblema, en su color. */
export const Petalo = ({ color, alto = 26 }: { color: string; alto?: number }) => <svg viewBox="465 145 270 790" height={alto} aria-hidden="true" className="petalo"><path fill={color} d="M493 150C474 210 468 262 470 322C472 384 494 440 524 502C584 628 642 770 627 862C625 888 622 908 617 929C682 856 727 770 727 676C727 580 680 490 622 410C562 328 510 246 493 150Z" /></svg>
