import { letra } from '../../shared/herramientas/votacion'
import type { VistaVotacionPublica } from '../../shared/juegos/votacion'
import { useCuentaAtras } from '../comun/useReloj'

function Cuenta({ fin }: { fin: number | null }) {
  const s = useCuentaAtras(fin)
  if (s === null) return null
  return <span className="font-display text-5xl font-extrabold tabular-nums text-berry">{s}</span>
}

function Encuesta({ v }: { v: NonNullable<VistaVotacionPublica['votacion']> }) {
  const restante = useCuentaAtras(v.abierta ? v.fin : null)
  const abierta = v.abierta && restante !== 0
  return (
    <article className="anim-izq panel absolute right-16 top-16 w-[720px] space-y-5 p-8">
      <header className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold uppercase tracking-[0.15em] text-berry">{abierta ? 'Vota en el chat' : 'Resultado'}</p>
          {v.pregunta && <h1 className="font-display text-4xl font-extrabold leading-tight">{v.pregunta}</h1>}
        </div>
        {abierta && <Cuenta fin={v.fin} />}
      </header>
      <ul className="space-y-4">
        {v.opciones.map((o, i) => {
          const n = v.porOpcion[i]
          const pct = v.total ? Math.round((n / v.total) * 100) : 0
          const gana = v.ganadoras.includes(i)
          return (
            <li key={i} className={`space-y-1.5 ${!abierta && !gana ? 'opacity-60' : ''}`}>
              <div className="flex items-baseline gap-3 text-3xl">
                <span className={`grid size-12 shrink-0 place-items-center rounded-xl font-display font-extrabold ${gana ? 'bg-berry text-mar' : 'bg-white/10'}`}>{letra(i)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{o}</span>
                <span className="font-display font-bold tabular-nums">{pct}%</span>
              </div>
              <div className="h-4 overflow-hidden rounded-full bg-white/10">
                <div className={`h-full rounded-full transition-[width] duration-500 ${gana ? 'bg-berry' : 'bg-gradient-to-r from-sombrero to-[#ff8a4c]'}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-xl text-niebla">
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
      <article key={s.ganador} className="anim-abajo panel absolute bottom-16 left-1/2 w-[900px] -translate-x-1/2 p-10 text-center">
        <p className="text-2xl font-bold uppercase tracking-[0.2em] text-berry">Le ha tocado a</p>
        <p className="font-display text-7xl font-extrabold">{s.ganador}</p>
      </article>
    )
  return (
    <article className="anim-abajo panel absolute bottom-16 left-1/2 flex w-[900px] -translate-x-1/2 items-center gap-8 p-8">
      <div className="flex-1">
        <p className="text-2xl text-niebla">{abierto ? 'Para apuntarte escribe en el chat' : 'Sorteo cerrado'}</p>
        <p className="font-display text-6xl font-extrabold text-berry">{s.comando}</p>
      </div>
      <div className="text-center">
        <p className="font-display text-6xl font-extrabold tabular-nums">{s.apuntados}</p>
        <p className="text-xl text-niebla">apuntados</p>
      </div>
      {abierto && <Cuenta fin={s.fin} />}
    </article>
  )
}

export function OverlayVotacion({ v }: { v: VistaVotacionPublica }) {
  return (
    <>
      {v.votacion && <Encuesta v={v.votacion} />}
      {v.sorteo && <Sorteo s={v.sorteo} />}
    </>
  )
}
