/** Overlay del Pasapalabra: el rosco del que juega, la pregunta, los demás concursantes y el resultado. */
import type { EstadoLetra, VistaConcursante, VistaPasaPublica } from '../../shared/juegos/pasapalabra'
import { COLORES, useRestante } from '../comun/reloj-rosco'

const FONDO: Record<EstadoLetra, string> = {
  pendiente: 'linear-gradient(180deg, #2c3870, #182150)',
  pasada: 'linear-gradient(180deg, #3b82f6, #1d4ed8)',
  acierto: 'linear-gradient(180deg, #34c47f, #1f8a59)',
  fallo: 'linear-gradient(180deg, #e0485d, #a12a3c)',
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Reloj({ c, className = '' }: { c: VistaConcursante; className?: string }) {
  const s = useRestante(c)
  return <span className={`font-display font-extrabold tabular-nums ${s <= 10 ? 'text-sombrero' : ''} ${className}`}>{mmss(s)}</span>
}

/** Las letras en círculo. */
function Rosco({ c, color, conReloj, activo }: { c: VistaConcursante; color: string; conReloj: boolean; activo: boolean }) {
  const R = 236
  const T = 58
  const n = c.letras.length
  return (
    <div className="anim-izq absolute bottom-10 left-10" style={{ width: 2 * R + T, height: 2 * R + T }}>
      <div className="absolute inset-[60px] grid place-items-center rounded-full bg-[#0b1029]/85 text-center shadow-2xl ring-4" style={{ ['--tw-ring-color' as string]: color }}>
        <div>
          <p className="max-w-[300px] truncate font-display text-4xl font-extrabold">{c.nombre}</p>
          <p className="font-display text-8xl font-extrabold leading-none text-acierto tabular-nums">{c.aciertos}</p>
          {conReloj && <Reloj c={c} className="text-5xl" />}
        </div>
      </div>
      {c.letras.map((l, i) => {
        const ang = (i / n) * 2 * Math.PI - Math.PI / 2
        const actual = activo && i === c.actual && (l.estado === 'pendiente' || l.estado === 'pasada')
        return (
          <span
            key={l.letra}
            className={`absolute grid place-items-center rounded-full font-display text-3xl font-extrabold text-white shadow-lg transition-transform duration-300 ${actual ? 'z-10 scale-125 ring-4 ring-berry' : ''}`}
            style={{ width: T, height: T, left: R + R * Math.cos(ang), top: R + R * Math.sin(ang), background: FONDO[l.estado] }}
          >
            {l.letra}
          </span>
        )
      })}
    </div>
  )
}

function Otros({ v }: { v: VistaPasaPublica }) {
  if (v.concursantes.length < 2) return null
  return (
    <div className="anim-izq absolute left-10 top-10 flex gap-3">
      {v.concursantes.map((c, i) => (
        <div
          key={i}
          className={`panel flex items-center gap-4 border-l-8 px-5 py-3 ${i === v.turno ? 'ring-2 ring-berry' : ''} ${c.terminado || c.sinTiempo ? 'opacity-50' : ''}`}
          style={{ borderLeftColor: COLORES[i] }}
        >
          <span className="font-display text-3xl font-bold">{c.nombre}</span>
          <span className="font-display text-3xl font-extrabold text-acierto tabular-nums">{c.aciertos}</span>
          {v.conReloj && <Reloj c={c} className="text-2xl text-niebla" />}
        </div>
      ))}
    </div>
  )
}

export function OverlayPasapalabra({ v }: { v: VistaPasaPublica }) {
  if (v.fase === 'preparar') return null
  if (v.fase === 'fin' && v.clasificacion) {
    const solo = v.concursantes.length === 1
    const [ganador, segundo] = v.clasificacion
    const empate = !!segundo && segundo.aciertos === ganador.aciertos && segundo.fallos === ganador.fallos
    return (
      <article className="anim-abajo panel absolute left-1/2 top-1/2 w-[1000px] -translate-x-1/2 -translate-y-1/2 space-y-6 p-12 text-center">
        <p className="text-3xl font-bold uppercase tracking-[0.2em] text-niebla">{solo ? 'Rosco completado' : empate ? 'Empate' : 'Gana'}</p>
        {!empate && <p className="font-display text-8xl font-extrabold leading-none texto-atardecer">{ganador.nombre}</p>}
        <ol className="mx-auto max-w-[700px] space-y-2 text-3xl">
          {v.clasificacion.map((c) => (
            <li key={c.i} className="flex items-baseline gap-5">
              <span className="size-5 shrink-0 rounded-full" style={{ background: COLORES[c.i] }} />
              <span className="flex-1 truncate text-left font-semibold">{c.nombre}</span>
              <span className="font-display font-bold text-acierto">{c.aciertos} ✓</span>
              <span className="font-display font-bold text-fallo">{c.fallos} ✗</span>
            </li>
          ))}
        </ol>
      </article>
    )
  }
  const c = v.concursantes[v.turno]
  if (!c) return null
  const fallo = v.ultima?.estado === 'fallo' && v.ultima.respuesta ? v.ultima : null
  return (
    <>
      <Otros v={v} />
      <Rosco c={c} color={COLORES[v.turno]} conReloj={v.conReloj} activo={!v.cambioTurno} />
      {v.cambioTurno ? (
        <article key={`turno-${v.turno}`} className="anim-abajo panel absolute bottom-16 left-[640px] right-12 p-10 text-center">
          <p className="text-2xl font-bold uppercase tracking-[0.2em] text-niebla">Turno de</p>
          <p className="font-display text-8xl font-extrabold leading-none" style={{ color: COLORES[v.turno] }}>
            {c.nombre}
          </p>
          {fallo && <p className="mt-4 text-3xl text-niebla">La {fallo.letra} era: <strong className="text-papel">{fallo.respuesta}</strong></p>}
        </article>
      ) : (
        v.pregunta && (
          <article key={v.pregunta.letra + v.pregunta.texto} className="anim-abajo panel absolute bottom-16 left-[640px] right-12 space-y-4 p-8">
            <div className="flex items-center gap-5">
              <span className="grid size-24 shrink-0 place-items-center rounded-full bg-berry font-display text-6xl font-extrabold text-mar">{v.pregunta.letra}</span>
              <h1 className="font-display text-5xl font-extrabold leading-tight">{v.pregunta.texto}</h1>
            </div>
            {fallo && (
              <p className="text-2xl text-niebla">
                La {fallo.letra} era: <strong className="text-papel">{fallo.respuesta}</strong>
              </p>
            )}
          </article>
        )
      )}
    </>
  )
}
