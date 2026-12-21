import { useState } from 'react'
import { RONDAS, type Campeon, type Peldano } from '../../shared/juegos/escalera'

const berry = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions)
export const pts = (n: number) => `${berry.format(n)} pts`

/** Escalera de rondas para el panel (la actual resaltada, los seguros marcados). */
export function EscaleraPanel({ ronda, rondas = RONDAS }: { ronda: number; rondas?: Peldano[] }) {
  return (
    <ol className="space-y-0.5 text-sm" aria-label="Rondas">
      {[...rondas].reverse().map((r) => (
        <li
          key={r.ronda}
          aria-current={r.ronda === ronda ? 'step' : undefined}
          className={`flex items-center gap-2 rounded-lg px-2 py-0.5 ${r.ronda === ronda ? 'bg-berry font-bold text-mar' : r.ronda < ronda ? 'text-niebla' : ''}`}
        >
          <span className="w-5 text-right tabular-nums">{r.ronda}</span>
          <span className="flex-1 tabular-nums">{berry.format(r.puntos)}</span>
          <span className="text-xs opacity-70">N{r.dificultad}</span>
          {r.seguro && <span title="Seguro">🔒</span>}
        </li>
      ))}
    </ol>
  )
}

/** Campeones: lista, ver en OBS y borrar. */
export function Campeones({ lista, visible, accion }: { lista: Campeon[]; visible: boolean; accion: (a: unknown) => void }) {
  const [todos, setTodos] = useState(false)
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-xl font-bold">Campeones</h2>
        <button className={`boton ml-auto ${visible ? 'ring-1 ring-berry' : ''}`} disabled={!lista.length && !visible} onClick={() => accion({ t: 'verCampeones', ver: !visible })}>
          {visible ? 'Quitar de OBS' : 'Enseñar en OBS'}
        </button>
      </div>
      {lista.length === 0 ? (
        <p className="text-niebla">Aún no ha jugado nadie.</p>
      ) : (
        <ol className="space-y-1">
          {(todos ? lista : lista.slice(0, 10)).map((c, i) => (
            <li key={`${c.nombre}-${c.cuando}`} className="flex items-center gap-3">
              <span className="w-6 text-right text-niebla tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{c.nombre}</span>
              <span className="text-sm text-niebla">{c.titulo}</span>
              <span className="w-28 text-right tabular-nums">{pts(c.puntos)}</span>
              <button className="px-2 text-niebla hover:text-papel" aria-label={`Quitar a ${c.nombre}`} onClick={() => confirm(`¿Quitar a ${c.nombre} del ranking?`) && accion({ t: 'quitarCampeon', i })}>
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
      {lista.length > 10 && (
        <button className="text-sm text-niebla underline" onClick={() => setTodos(!todos)}>
          {todos ? 'Ver solo los 10 primeros' : `Ver los ${lista.length}`}
        </button>
      )}
    </section>
  )
}

/** Nombre del concursante para empezar (con atajos a los jugadores de la sala). */
export function Empezar({ nombres, alEmpezar, hayPreguntas }: { nombres: string[]; alEmpezar: (n: string) => void; hayPreguntas: boolean }) {
  const [n, setN] = useState('')
  return (
    <form
      className="panel space-y-3 p-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (n.trim()) alEmpezar(n.trim())
      }}
    >
      <h2 className="font-display text-xl font-bold">Nueva partida</h2>
      <div className="flex gap-2">
        <input className="campo" maxLength={30} placeholder="Nombre del concursante" value={n} onChange={(e) => setN(e.target.value)} aria-label="Nombre del concursante" />
        <button className="boton boton-principal shrink-0" disabled={!n.trim() || !hayPreguntas}>
          Empezar
        </button>
      </div>
      {nombres.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {nombres.map((x) => (
            <button type="button" key={x} className="rounded-full bg-white/8 px-3 py-1 text-sm hover:bg-white/14" onClick={() => setN(x)}>
              {x}
            </button>
          ))}
        </div>
      )}
      {!hayPreguntas && <p className="text-sm text-berry">Primero sube las preguntas (abajo).</p>}
    </form>
  )
}
