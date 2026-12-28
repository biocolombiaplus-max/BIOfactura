import { useEffect, useRef, useState } from 'react'

let motor: Promise<typeof import('pdfjs-dist')> | undefined
const pdfjs = () => (motor ??= (async () => {
  // El trabajador se carga en la página: así también funciona al abrir el archivo portable con doble clic.
  ;(globalThis as Record<string, unknown>).pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.min.mjs')
  return import('pdfjs-dist')
})())

/** Muestra el PDF real página por página; funciona igual en celular y computador. */
export function Vista({ crear, clave }: { crear: () => Promise<Blob>; clave: string }) {
  const caja = useRef<HTMLDivElement>(null), turno = useRef(0), [estado, set] = useState<'cargando' | 'listo' | string>('cargando')
  const primera = useRef(true)
  useEffect(() => {
    const n = ++turno.current
    const k = setTimeout(async () => {
      try {
        const lib = await pdfjs(), blob = await crear()
        const tarea = lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }), doc = await tarea.promise
        if (n !== turno.current || !caja.current) { void tarea.destroy(); return }
        const lienzos: HTMLCanvasElement[] = []
        for (let i = 1; i <= doc.numPages; i++) {
          if (n !== turno.current) { void tarea.destroy(); return }
          const p = await doc.getPage(i), c = document.createElement('canvas')
          const v = p.getViewport({ scale: Math.min(2.4, Math.max(1.5, ((caja.current?.clientWidth ?? 612) / 612) * Math.min(devicePixelRatio, 2))) })
          c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Página ${i} del documento`)
          await p.render({ canvas: c, viewport: v }).promise; lienzos.push(c)
        }
        void tarea.destroy()
        if (n === turno.current && caja.current) { caja.current.replaceChildren(...lienzos); set('listo') }
      } catch (e) { console.error(e); if (n === turno.current) set(e instanceof Error ? e.message : String(e)) }
    }, primera.current ? 0 : 450)
    primera.current = false
    return () => { clearTimeout(k); turno.current++ }
  }, [clave]) // eslint-disable-line
  return <div className="vista" data-estado={estado === 'listo' || estado === 'cargando' ? estado : 'error'}>{estado === 'cargando' ? <p className="tenue">Preparando el documento…</p> : estado !== 'listo' ? <p className="error" role="alert">No se pudo generar el PDF: {estado}</p> : null}<div ref={caja} className="hojas" /></div>
}
