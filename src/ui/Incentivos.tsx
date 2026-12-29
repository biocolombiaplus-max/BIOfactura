/** Metas y bonos: la persona ve cuánto le falta; el dueño ve cuánto le cuesta y decide. */
import { useState } from 'react'
import { Pause, Pencil } from 'lucide-react'
import type { Incentivos, Persona } from '../domain/types'
import { COMISION, periodos, type Periodo } from '../domain/equipo'
import { conIncentivos, recomendado, simular } from '../domain/incentivos'
import { fechaCorta, fechaLarga, hoy, numero, pesos, sumarDias } from '../domain/formato'
import { guardar } from '../data/store'
import { Panel } from './Ganancias'
import { aviso, Boton, Campo, Modal, Numero } from './kit'

const enCurso = (p: Persona) => { const l = periodos(p, hoy()); return l.findLast((x) => x.desde <= hoy()) ?? l[0] }
const primerPeriodo = (p: Persona): Periodo => { const x = enCurso(p); return x.inicial ? { ...x, desde: sumarDias(x.hasta, 1) } : x }

function Tabla({ p, inc }: { p: Persona; inc: Incentivos }) {
  return <div className="tabla-caja"><table className="tabla"><thead><tr><th>Meta</th><th>Entra de clientes nuevos</th><th>Básico</th><th>Comisión</th><th>Bono</th><th>Gana {p.nombre.split(" ")[0]}</th><th>Te queda</th></tr></thead><tbody>{simular(p, inc).map((n) => <tr key={n.nombre}><th scope="row">{n.nombre}</th><td>{pesos(n.ventas)}{n.nombre.startsWith('Más') ? <small> (ejemplo)</small> : null}</td><td>{pesos(p.basico)}</td><td>{pesos(n.comision)} <small>({p.pctNuevo} %{n.exceso ? ` y ${p.pctAlto} %` : ''})</small></td><td><b>{pesos(n.bono)}</b> <small>({numero(n.pct)} %)</small></td><td>{pesos(n.gana)}</td><td>{pesos(n.queda)}</td></tr>)}</tbody></table></div>
}
function Editar({ p, inicial, cerrar }: { p: Persona; inicial: Incentivos; cerrar: () => void }) {
  const [x, setX] = useState(inicial), nivel = (i: number, y: object) => setX({ ...x, niveles: x.niveles.map((n, k) => (k === i ? { ...n, ...y } : n)) })
  const ok = () => {
    if (x.niveles.some((n, i) => !n.ventas || (i && n.ventas <= x.niveles[i - 1].ventas) || (i && n.bono < x.niveles[i - 1].bono))) return aviso('Cada meta debe ser mayor que la anterior, y su bono también.', true)
    guardar('personas', { ...p, incentivos: conIncentivos(p, { ...x, activo: true }) }); aviso('Metas guardadas'); cerrar()
  }
  return <Modal grande titulo="Metas y bonos" cerrar={cerrar} pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton v="primario" onClick={ok}>Guardar</Boton></>}><div className="form">
    <div><Boton onClick={() => setX(recomendado(x.desde))}>Usar los valores de la empresa</Boton></div>
    {x.niveles.map((n, i) => <div className="rejilla" key={n.nombre}><Campo label={`Meta ${n.nombre}: entra de clientes nuevos`}><Numero prefijo="$" valor={n.ventas} alCambiar={(ventas) => nivel(i, { ventas })} /></Campo><Campo label={`Bono ${n.nombre}`}><Numero prefijo="$" valor={n.bono} alCambiar={(bono) => nivel(i, { bono })} /></Campo></div>)}
    <section><h2>Cartera al día</h2><div className="rejilla tres"><Campo label="% pagado a tiempo"><Numero valor={x.cartera.pct} alCambiar={(pct) => setX({ ...x, cartera: { ...x.cartera, pct } })} /></Campo><Campo label="Mínimo de mensualidades"><Numero valor={x.cartera.minimo} alCambiar={(minimo) => setX({ ...x, cartera: { ...x.cartera, minimo } })} /></Campo><Campo label="Bono"><Numero prefijo="$" valor={x.cartera.bono} alCambiar={(bono) => setX({ ...x, cartera: { ...x.cartera, bono } })} /></Campo></div></section>
    <section><h2>Vender varias apps</h2><div className="rejilla"><Campo label="Apps distintas"><Numero valor={x.apps.cuantas} alCambiar={(cuantas) => setX({ ...x, apps: { ...x.apps, cuantas } })} /></Campo><Campo label="Bono"><Numero prefijo="$" valor={x.apps.bono} alCambiar={(bono) => setX({ ...x, apps: { ...x.apps, bono } })} /></Campo></div></section>
    <Tabla p={p} inc={x} /><p className="tenue">Rige desde el periodo que empieza el {fechaLarga(x.desde)}. Los periodos terminados no cambian. Un bono en cero queda desactivado.</p></div></Modal>
}
/** Para el dueño, en la página de la persona. */
export function ProgramaBonos({ p }: { p: Persona }) {
  const [editar, setEditar] = useState(false), desde = primerPeriodo(p).desde, actual = p.incentivos?.at(-1), prop = recomendado(desde), activo = actual?.activo, viejo = p.pctTarde === undefined
  const base = { ...(viejo ? prop : actual ?? prop), desde }, q: Persona = viejo ? { ...p, ...COMISION } : p
  return <section><h2>Metas y bonos</h2>
    {activo && !viejo ? <><Panel p={p} per={enCurso(p)} dueno /><div className="grupo-bot arriba"><Boton onClick={() => setEditar(true)}><Pencil size={16} />Cambiar metas y bonos</Boton>{actual!.cartera.bono && !(actual!.cartera.bono === prop.cartera.bono && actual!.cartera.minimo === 5) ? null : <Boton v="primario" onClick={() => { guardar('personas', { ...p, incentivos: conIncentivos(p, { ...base, activo: true, cartera: prop.cartera }) }); aviso('Bono de cartera actualizado') }}>{actual!.cartera.bono ? `Subir el mínimo a ${prop.cartera.minimo} mensualidades` : `Sumar bono de cartera (${pesos(prop.cartera.bono)})`}</Boton>}<Boton onClick={() => { if (confirm('¿Pausar los bonos desde el periodo en curso? Los periodos terminados no cambian.')) { guardar('personas', { ...p, incentivos: conIncentivos(p, { ...base, activo: false }) }); aviso('Bonos en pausa') } }}><Pause size={16} />Pausar</Boton></div>
      <details className="arriba"><summary>Cuánto cuesta cada meta</summary><div><Tabla p={p} inc={actual!} /></div></details></>
      : <div className="bloque"><p>{activo ? `Condiciones nuevas. Ventas: comisión del ${COMISION.pctNuevo} % y del ${COMISION.pctAlto} % sobre lo que pase de ${pesos(COMISION.metaAlta)} en el mes. Mensualidades: ${numero(COMISION.pctRecaudo)} % si pagan en su fecha o antes, ${numero(COMISION.pctTarde)} % hasta ${COMISION.gracia} días después y nada desde el día ${COMISION.gracia + 1}. Aplícalas para que reemplacen las anteriores.` : actual && !viejo ? 'Los bonos están en pausa.' : 'Cada bono depende del dinero que ya entró por clientes nuevos en el periodo.'}</p><Tabla p={q} inc={base} />
        <ul className="pasos arriba"><li>Se paga una sola meta por periodo, la más alta.</li>{base.cartera.bono ? <li>Más {pesos(base.cartera.bono)} si el {base.cartera.pct} % de las mensualidades se paga a tiempo, máximo {q.gracia} días después de su fecha (mínimo {base.cartera.minimo} mensualidades).</li> : null}{base.apps.bono ? <li>Más {pesos(base.apps.bono)} si vende {base.apps.cuantas} apps distintas y cumple la primera meta.</li> : null}<li>Empieza el {fechaCorta(desde)} y entra solo a su cuenta de cobro.</li></ul>
        <div className="grupo-bot"><Boton v="primario" onClick={() => { guardar('personas', { ...q, incentivos: conIncentivos(p, { ...base, activo: true }) }); aviso('Condiciones guardadas') }}>{viejo ? 'Aplicar comisión y bonos' : 'Activar bonos'}</Boton><Boton onClick={() => setEditar(true)}>Ajustar antes de activar</Boton></div></div>}
    {editar ? <Editar p={q} inicial={base} cerrar={() => setEditar(false)} /> : null}</section>
}
