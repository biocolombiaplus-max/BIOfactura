/** Metas y bonos: la persona ve cuánto le falta; el dueño ve cuánto le cuesta y decide. */
import { useState } from 'react'
import { Check, Pause, Pencil, Trophy } from 'lucide-react'
import type { Incentivos, Persona } from '../domain/types'
import { COMISION, periodos, type Periodo } from '../domain/equipo'
import { avance, conIncentivos, equivale, recomendado, simular } from '../domain/incentivos'
import { fechaCorta, fechaLarga, hoy, numero, pesos, sumarDias } from '../domain/formato'
import { guardar, useDatos } from '../data/store'
import { LogoApp } from './marca'
import { aviso, Boton, Campo, Modal, Numero } from './kit'

const enCurso = (p: Persona) => { const l = periodos(p, hoy()); return l.findLast((x) => x.desde <= hoy()) ?? l[0] }
const primerPeriodo = (p: Persona): Periodo => { const x = enCurso(p); return x.inicial ? { ...x, desde: sumarDias(x.hasta, 1) } : x }

export function Meta({ p, per = enCurso(p), breve }: { p: Persona; per?: Periodo; breve?: boolean }) {
  const datos = useDatos(), x = avance(p, per, datos, hoy()), prox = p.incentivos?.at(-1)
  if (per.inicial) return prox?.activo && per.hasta >= hoy() ? <section className="meta"><div className="meta-top"><Trophy size={26} /><div><h2>Tus bonos empiezan el {fechaLarga(sumarDias(per.hasta, 1))}</h2><p>Este primer mes ganas tu básico. Los clientes que dejes por cerrar te ayudan a llegar a la meta: hasta {pesos(Math.max(...prox.niveles.map((n) => n.bono)) + prox.cartera.bono + prox.apps.bono)} adicionales a tu básico y tus comisiones.</p></div></div></section> : null
  if (!x) return null
  const { niveles } = x.inc, tope = niveles.at(-1)!.ventas || 1, sig = niveles[x.nivel + 1], quedan = Math.max(0, Math.round((Date.parse(per.hasta) - Date.parse(hoy())) / 864e5)) + 1, cerrado = per.hasta < hoy()
  // Los niveles se reparten a igual distancia para que el primero no se vea pegado al inicio.
  const lugar = (v: number) => { const pts = [0, ...niveles.map((n) => n.ventas)], k = pts.findIndex((n) => v < n); return v >= tope || k < 0 ? 100 : ((k - 1) + (v - pts[k - 1]) / (pts[k] - pts[k - 1])) / niveles.length * 100 }
  // Primero las apps en las que ya hay interesados: son las ventas más cercanas.
  const interes = (id: string) => datos.clientesApp.filter((c) => c.estado === 'prospecto' && c.appId === id).length
  const ideas = sig ? equivale(x.falta, [...datos.apps].sort((a, b) => interes(b.id) - interes(a.id))).slice(0, 3) : []
  return <section className="meta" aria-label="Meta del periodo">
    <div className="meta-top"><Trophy size={26} /><div>
      <h2>{sig ? cerrado ? `Llegaste a ${pesos(x.ventas)} en clientes nuevos` : <>Te faltan {pesos(x.falta)} para ganar {pesos(sig.bono)}</> : `Lograste la meta ${niveles.at(-1)!.nombre}`}</h2>
      <p>{x.total ? <>{cerrado ? 'Bonos del periodo' : 'Ya tienes asegurado'}: <b>{pesos(x.total)}</b> en bonos. </> : null}{cerrado ? null : `Quedan ${quedan} ${quedan === 1 ? 'día' : 'días'}, hasta el ${fechaLarga(per.hasta)}.`}{x.espera ? ` Hay ${pesos(x.espera)} por confirmar.` : ''}</p></div></div>
    <div className="meta-barra" role="progressbar" aria-valuemin={0} aria-valuemax={tope} aria-valuenow={Math.min(x.ventas, tope)} aria-label={`Clientes nuevos: ${pesos(x.ventas)}`}><i className="espera" style={{ width: lugar(x.ventas + x.espera) + '%' }} /><i style={{ width: lugar(x.ventas) + '%' }} /></div>
    <ol className="meta-niveles" style={{ gridTemplateColumns: `repeat(${niveles.length},1fr)` }}>{niveles.map((n, i) => <li key={n.nombre} className={i <= x.nivel ? 'si' : ''}><b>{i <= x.nivel ? <Check size={15} /> : null}{n.nombre} <span>{pesos(n.bono)}</span></b><small>{pesos(n.ventas)} en clientes nuevos</small></li>)}</ol>
    {ideas.length && !cerrado ? <p className="meta-ideas"><span>Lo logras con</span>{ideas.map(({ app, n }, i) => <span key={app.id} className="idea">{i ? 'o ' : ''}<LogoApp a={app} t={22} />{n} de {app.nombre}</span>)}</p> : null}
    {p.pctAlto && p.metaAlta ? <p>{x.ventas > p.metaAlta ? `Pasaste de ${pesos(p.metaAlta)}: tu comisión por clientes nuevos de este mes es del ${p.pctAlto} %.` : `Si pasas de ${pesos(p.metaAlta)}, tu comisión sube del ${p.pctNuevo} % al ${p.pctAlto} % en todos los clientes nuevos del mes.`}</p> : null}
    {breve || !(x.inc.cartera.bono || x.inc.apps.bono) ? null : <ul className="meta-extra">
      {x.inc.cartera.bono ? <li className={x.cartera.cumple ? 'si' : ''}><b>{x.cartera.cumple ? <Check size={15} /> : null}Cartera al día: {pesos(x.inc.cartera.bono)}</b><small>{x.cartera.total ? `${x.cartera.aTiempo} de ${x.cartera.total} mensualidades pagadas a tiempo. ` : ''}Se gana con {x.inc.cartera.pct} % a tiempo y mínimo {x.inc.cartera.minimo} mensualidades.</small></li> : null}
      {x.inc.apps.bono ? <li className={x.apps.cumple ? 'si' : ''}><b>{x.apps.cumple ? <Check size={15} /> : null}Varias apps: {pesos(x.inc.apps.bono)}</b><small>{x.apps.lista.length ? `Vas en ${x.apps.lista.length}: ${x.apps.lista.join(', ')}. ` : ''}Se gana con clientes nuevos de {x.inc.apps.cuantas} apps distintas y la meta {niveles[0].nombre}.</small></li> : null}</ul>}
  </section>
}

function Tabla({ p, inc }: { p: Persona; inc: Incentivos }) {
  return <div className="tabla-caja"><table className="tabla"><thead><tr><th>Meta</th><th>Entra de clientes nuevos</th><th>Básico</th><th>Comisión</th><th>Bono</th><th>Gana {p.nombre.split(" ")[0]}</th><th>Te queda</th></tr></thead><tbody>{simular(p, inc).map((n) => <tr key={n.nombre}><th scope="row">{n.nombre}</th><td>{pesos(n.ventas)}{n.nombre.startsWith('Más') ? <small> (ejemplo)</small> : null}</td><td>{pesos(p.basico)}</td><td>{pesos(n.comision)} <small>({n.pctCom} %)</small></td><td><b>{pesos(n.bono)}</b> <small>({numero(n.pct)} %)</small></td><td>{pesos(n.gana)}</td><td>{pesos(n.queda)}</td></tr>)}</tbody></table></div>
}
function Editar({ p, inicial, cerrar }: { p: Persona; inicial: Incentivos; cerrar: () => void }) {
  const [x, setX] = useState(inicial), nivel = (i: number, y: object) => setX({ ...x, niveles: x.niveles.map((n, k) => (k === i ? { ...n, ...y } : n)) })
  const ok = () => {
    if (x.niveles.some((n, i) => !n.ventas || (i && n.ventas <= x.niveles[i - 1].ventas) || (i && n.bono < x.niveles[i - 1].bono))) return aviso('Cada meta debe ser mayor que la anterior, y su bono también.', true)
    guardar('personas', { ...p, incentivos: conIncentivos(p, { ...x, activo: true }) }); aviso('Metas guardadas'); cerrar()
  }
  return <Modal titulo="Metas y bonos" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}>Guardar</Boton></>}><div className="form">
    <div><Boton onClick={() => setX(recomendado(x.desde))}>Usar los valores de la empresa</Boton></div>
    {x.niveles.map((n, i) => <div className="rejilla" key={n.nombre}><Campo label={`Meta ${n.nombre}: entra de clientes nuevos`}><Numero prefijo="$" valor={n.ventas} alCambiar={(ventas) => nivel(i, { ventas })} /></Campo><Campo label={`Bono ${n.nombre}`}><Numero prefijo="$" valor={n.bono} alCambiar={(bono) => nivel(i, { bono })} /></Campo></div>)}
    <section><h2>Cartera al día</h2><div className="rejilla tres"><Campo label="% pagado a tiempo"><Numero valor={x.cartera.pct} alCambiar={(pct) => setX({ ...x, cartera: { ...x.cartera, pct } })} /></Campo><Campo label="Mínimo de mensualidades"><Numero valor={x.cartera.minimo} alCambiar={(minimo) => setX({ ...x, cartera: { ...x.cartera, minimo } })} /></Campo><Campo label="Bono"><Numero prefijo="$" valor={x.cartera.bono} alCambiar={(bono) => setX({ ...x, cartera: { ...x.cartera, bono } })} /></Campo></div></section>
    <section><h2>Vender varias apps</h2><div className="rejilla"><Campo label="Apps distintas"><Numero valor={x.apps.cuantas} alCambiar={(cuantas) => setX({ ...x, apps: { ...x.apps, cuantas } })} /></Campo><Campo label="Bono"><Numero prefijo="$" valor={x.apps.bono} alCambiar={(bono) => setX({ ...x, apps: { ...x.apps, bono } })} /></Campo></div></section>
    <Tabla p={p} inc={x} /><p className="tenue">Rige desde el periodo que empieza el {fechaLarga(x.desde)}. Los periodos terminados no cambian. Un bono en cero queda desactivado.</p></div></Modal>
}
/** Para el dueño, en la página de la persona. */
export function ProgramaBonos({ p }: { p: Persona }) {
  const [editar, setEditar] = useState(false), desde = primerPeriodo(p).desde, actual = p.incentivos?.at(-1), prop = recomendado(desde), activo = actual?.activo, viejo = p.pctAlto === undefined
  const base = { ...(viejo ? prop : actual ?? prop), desde }, q: Persona = viejo ? { ...p, ...COMISION } : p
  return <section><h2>Metas y bonos</h2>
    {activo && !viejo ? <><Meta p={p} /><div className="grupo-bot arriba"><Boton onClick={() => setEditar(true)}><Pencil size={16} />Cambiar metas y bonos</Boton><Boton onClick={() => { if (confirm('¿Pausar los bonos desde el periodo en curso? Los periodos terminados no cambian.')) { guardar('personas', { ...p, incentivos: conIncentivos(p, { ...base, activo: false }) }); aviso('Bonos en pausa') } }}><Pause size={16} />Pausar</Boton></div>
      <details className="arriba"><summary>Cuánto cuesta cada meta</summary><div><Tabla p={p} inc={actual!} /></div></details></>
      : <div className="bloque"><p>{activo ? `Condiciones nuevas: comisión del ${COMISION.pctNuevo} % y del ${COMISION.pctAlto} % en los meses de más de ${pesos(COMISION.metaAlta)}. Aplícalas para que reemplacen las anteriores.` : actual && !viejo ? 'Los bonos están en pausa.' : 'Cada bono depende del dinero que ya entró por clientes nuevos en el periodo.'}</p><Tabla p={q} inc={base} />
        <ul className="pasos arriba"><li>Se paga una sola meta por periodo, la más alta.</li>{base.cartera.bono ? <li>Más {pesos(base.cartera.bono)} si el {base.cartera.pct} % de las mensualidades se paga a tiempo (mínimo {base.cartera.minimo}).</li> : null}{base.apps.bono ? <li>Más {pesos(base.apps.bono)} si vende {base.apps.cuantas} apps distintas y cumple la primera meta.</li> : null}<li>Empieza el {fechaCorta(desde)} y entra solo a su cuenta de cobro.</li></ul>
        <div className="grupo-bot"><Boton v="primario" onClick={() => { guardar('personas', { ...q, incentivos: conIncentivos(p, { ...base, activo: true }) }); aviso('Condiciones guardadas') }}>{viejo ? 'Aplicar comisión y bonos' : 'Activar bonos'}</Boton><Boton onClick={() => setEditar(true)}>Ajustar antes de activar</Boton></div></div>}
    {editar ? <Editar p={q} inicial={base} cerrar={() => setEditar(false)} /> : null}</section>
}
