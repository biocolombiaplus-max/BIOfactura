/** El guion en letra grande que sube solo, para leer mientras se graba con otro celular. */
import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, X } from 'lucide-react'
import type { Escena } from '../domain/types'

export function Teleprompter({ escenas, cerrar }: { escenas: Escena[]; cerrar: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), caja = useRef<HTMLDivElement>(null), [va, setVa] = useState(false), [vel, setVel] = useState(4)
  useEffect(() => { const d = dlg.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  useEffect(() => {
    if (!va) return
    let id = 0, antes = performance.now(), y = caja.current!.scrollTop, luz: WakeLockSentinel | undefined, fin = false
    void navigator.wakeLock?.request('screen').then((x) => { if (fin) void x.release(); else luz = x }).catch(() => undefined)
    const paso = (t: number) => { const c = caja.current!; y += (t - antes) / 1000 * vel * 12; antes = t; c.scrollTop = y; if (c.scrollTop + c.clientHeight >= c.scrollHeight - 1) return setVa(false); id = requestAnimationFrame(paso) }
    id = requestAnimationFrame(paso)
    return () => { fin = true; cancelAnimationFrame(id); void luz?.release() }
  }, [va, vel])
  return <dialog ref={dlg} className="tele" aria-label="Teleprompter" onCancel={(e) => { e.preventDefault(); e.stopPropagation(); cerrar() }}>
    <div className="tele-texto" ref={caja} onClick={() => setVa(!va)}>{escenas.map((x, i) => <p key={x.id}><small>Escena {i + 1}</small>{x.voz}</p>)}</div>
    <footer><button type="button" aria-label={va ? 'Pausar' : 'Empezar'} className="tele-va" onClick={() => setVa(!va)}>{va ? <Pause size={24} /> : <Play size={24} />}</button><button type="button" aria-label="Volver al principio" onClick={() => { setVa(false); caja.current!.scrollTop = 0 }}><RotateCcw size={21} /></button><label>Velocidad<input type="range" min={1} max={9} value={vel} onChange={(e) => setVel(Number(e.target.value))} /></label><button type="button" aria-label="Cerrar" onClick={cerrar}><X size={22} /></button></footer></dialog>
}
