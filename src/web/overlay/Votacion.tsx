import { letra } from '../../shared/herramientas/votacion'
import type { VistaVotacionPublica } from '../../shared/juegos/votacion'
import { useCuentaAtras } from '../comun/useReloj'
import { Caja } from './diseno'

function Cuenta({ fin }: { fin: number | null }) {
  const s = useCuentaAtras(fin)
  if (s === null) return null
  return <span className={`ov-titulo ov-acento text-[64px] tabular-nums ${s <= 5 ? 'ov-urgente' : ''}`}>{s}</span>
}

function Encuesta({ v }: { v: NonNullable<VistaVotacionPublica['votacion']> }) {
  const restante = useCuentaAtras(v.abierta ? v.fin : null)
  const abierta = v.abierta && restante !== 0
  return (
    <article className="ov-entra ov-panel space-y-5 px-8 py-7">
      <header className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <p className="ov-etiqueta text-[18px]">{abierta ? 'Vota en el chat' : 'Resultado'}</p>
          {v.pregunta && <h1 className="ov-sombra-texto text-[36px] font-bold leading-tight">{v.pregunta}</h1>}
        </div>
        {abierta && <Cuenta fin={v.fin} />}
      </header>
      <ul className="space-y-3.5">
        {v.opciones.map((o, i) => {
          const pct = v.total ? Math.round((v.porOpcion[i] / v.total) * 100) : 0
          const gana = v.ganadoras.includes(i)
          return (
            <li key={i} className={`space-y-1.5 ${!abierta && !gana ? 'opacity-55' : ''}`}>
              <div className="flex items-center gap-3 text-[28px]">
                <span className="ov-letra" style={gana ? { background: 'var(--c-acento)', color: 'var(--c-panel-solido)' } : undefined}>
                  {letra(i)}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{o}</span>
                <span className="ov-titulo text-[36px] tabular-nums">{pct}%</span>
              </div>
              <div className="ov-barra h-2.5">
                <div style={{ width: `${pct}%`, transition: 'width 500ms' }} />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="ov-suave text-[20px]">
        {v.total} {v.total === 1 ? 'voto' : 'votos'}
        {abierta && ' · escribe la letra en el chat'}
      </p>
    </article>
  )
}

function Sorteo({ s }: { s: NonNullable<VistaVotacionPublica['sorteo']> }) {
  const restante = useCuentaAtras(s.abierto ? s.fin : null)
  const abierto = s.abierto && restante !== 0
  if (s.ganador)
    return (
      <article key={s.ganador} className="ov-entra ov-panel px-10 py-8 text-center">
        <p className="ov-etiqueta text-[22px]">Le ha tocado a</p>
        <p className="ov-titulo text-[96px]">{s.ganador}</p>
      </article>
    )
  return (
    <article className="ov-entra ov-panel flex items-center gap-8 px-8 py-6">
      <div className="flex-1">
        <p className="ov-suave text-[22px]">{abierto ? 'Para apuntarte escribe en el chat' : 'Sorteo cerrado'}</p>
        <p className="ov-titulo ov-acento text-[76px]">{s.comando}</p>
      </div>
      <div className="text-center">
        <p className="ov-titulo text-[76px] tabular-nums">{s.apuntados}</p>
        <p className="ov-suave text-[18px]">apuntados</p>
      </div>
      {abierto && <Cuenta fin={s.fin} />}
    </article>
  )
}

export function OverlayVotacion({ v }: { v: VistaVotacionPublica }) {
  return (
    <>
      <Caja id="votacion">{v.votacion ? <Encuesta v={v.votacion} /> : null}</Caja>
      <Caja id="sorteo">{v.sorteo ? <Sorteo s={v.sorteo} /> : null}</Caja>
    </>
  )
}
