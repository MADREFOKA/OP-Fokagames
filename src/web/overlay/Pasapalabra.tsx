/** Overlay del Pasapalabra: el rosco del que juega, la pregunta, los demás concursantes y el resultado. */
import type { EstadoLetra, VistaConcursante, VistaPasaPublica } from '../../shared/juegos/pasapalabra'
import { COLORES, useRestante } from '../comun/reloj-rosco'
import { Caja } from './diseno'
import { Momento } from './Concurso'

const FONDO: Record<EstadoLetra, string> = {
  pendiente: 'linear-gradient(180deg, #2c3870, #182150)',
  pasada: 'linear-gradient(180deg, #3b82f6, #1d4ed8)',
  acierto: 'linear-gradient(180deg, #34c47f, #1f8a59)',
  fallo: 'linear-gradient(180deg, #e0485d, #a12a3c)',
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Reloj({ c, className = '' }: { c: VistaConcursante; className?: string }) {
  const s = useRestante(c)
  return <span className={`ov-titulo tabular-nums ${s <= 10 ? 'ov-urgente' : ''} ${className}`} style={s <= 10 ? { color: 'var(--c-fallo)' } : undefined}>{mmss(s)}</span>
}

/** Las letras en círculo. */
function Rosco({ c, color, conReloj, activo }: { c: VistaConcursante; color: string; conReloj: boolean; activo: boolean }) {
  const R = 236
  const T = 58
  const n = c.letras.length
  return (
    <div className="ov-entra relative" style={{ width: 2 * R + T, height: 2 * R + T }}>
      <div className="ov-panel absolute inset-[60px] grid place-items-center text-center" style={{ borderRadius: '50%', borderColor: color, borderWidth: 4 }}>
        <div>
          <p className="ov-titulo max-w-[300px] truncate text-5xl">{c.nombre}</p>
          <p className="ov-titulo text-[120px] tabular-nums" style={{ color: 'var(--c-acierto)' }}>{c.aciertos}</p>
          {conReloj && <Reloj c={c} className="text-6xl" />}
        </div>
      </div>
      {c.letras.map((l, i) => {
        const ang = (i / n) * 2 * Math.PI - Math.PI / 2
        const actual = activo && i === c.actual && (l.estado === 'pendiente' || l.estado === 'pasada')
        return (
          <span
            key={l.letra}
            className={`ov-titulo absolute grid place-items-center rounded-full text-[34px] text-white shadow-lg transition-transform duration-300 ${actual ? 'z-10 scale-125' : ''}`}
            style={{ width: T, height: T, left: R + R * Math.cos(ang), top: R + R * Math.sin(ang), background: FONDO[l.estado], boxShadow: actual ? '0 0 0 4px var(--c-acento)' : undefined }}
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
    <div className="ov-entra flex gap-3">
      {v.concursantes.map((c, i) => (
        <div
          key={i}
          className={`ov-panel flex items-center gap-4 px-5 py-2.5 ${c.terminado || c.sinTiempo ? 'opacity-50' : ''}`}
          style={{ borderLeft: `6px solid ${COLORES[i]}`, boxShadow: i === v.turno ? '0 0 0 2px var(--c-acento)' : undefined }}
        >
          <span className="ov-titulo text-4xl">{c.nombre}</span>
          <span className="ov-titulo text-4xl tabular-nums" style={{ color: 'var(--c-acierto)' }}>{c.aciertos}</span>
          {v.conReloj && <Reloj c={c} className="ov-suave text-3xl" />}
        </div>
      ))}
    </div>
  )
}

export function OverlayPasapalabra({ v }: { v: VistaPasaPublica }) {
  if (v.fase === 'preparar') return null
  const c = v.concursantes[v.turno]
  const fallo = v.ultima?.estado === 'fallo' && v.ultima.respuesta ? v.ultima : null
  const jugando = v.fase === 'jugando' && !!c
  const fin = v.fase === 'fin' && v.clasificacion
  return (
    <>
      <Caja id="jugadores">{jugando && v.concursantes.length > 1 ? <Otros v={v} /> : null}</Caja>
      <Caja id="rosco">{jugando ? <Rosco c={c} color={COLORES[v.turno]} conReloj={v.conReloj} activo={!v.cambioTurno} /> : null}</Caja>
      <Caja id="turno">
        {jugando && v.cambioTurno ? (
          <article key={`turno-${v.turno}`} className="ov-entra ov-panel px-10 py-8 text-center">
            <p className="ov-etiqueta text-2xl">Turno de</p>
            <p className="ov-titulo text-[110px]" style={{ color: COLORES[v.turno] }}>
              {c.nombre}
            </p>
            {fallo && (
              <p className="ov-suave mt-2 text-3xl">
                La {fallo.letra} era: <strong style={{ color: 'var(--c-texto)' }}>{fallo.respuesta}</strong>
              </p>
            )}
          </article>
        ) : null}
      </Caja>
      <Caja id="pregunta">
        {jugando && !v.cambioTurno && v.pregunta ? (
          <article key={v.pregunta.letra + v.pregunta.texto} className="ov-entra ov-panel space-y-3 px-8 py-7">
            <div className="flex items-center gap-6">
              <span className="ov-letra size-24 text-6xl" style={{ background: 'var(--c-acento)', color: 'var(--c-panel-solido)', borderColor: 'var(--c-acento)' }}>
                {v.pregunta.letra}
              </span>
              <h1 className="ov-sombra-texto text-[38px] font-bold leading-snug">{v.pregunta.texto}</h1>
            </div>
            {fallo && (
              <p className="ov-suave text-2xl">
                La {fallo.letra} era: <strong style={{ color: 'var(--c-texto)' }}>{fallo.respuesta}</strong>
              </p>
            )}
          </article>
        ) : null}
      </Caja>
      <Caja id="resultado">{fin ? <Resultado v={v} /> : null}</Caja>
      <Sonidos v={v} />
    </>
  )
}

function Resultado({ v }: { v: VistaPasaPublica }) {
  const solo = v.concursantes.length === 1
  const [ganador, segundo] = v.clasificacion!
  const empate = !!segundo && segundo.aciertos === ganador.aciertos && segundo.fallos === ganador.fallos
  return (
    <article className="ov-entra ov-panel space-y-6 px-12 py-10 text-center">
      <p className="ov-etiqueta text-3xl">{solo ? 'Rosco completado' : empate ? 'Empate' : 'Gana'}</p>
      {!empate && <p className="ov-titulo ov-acento text-[120px]">{ganador.nombre}</p>}
      <ol className="mx-auto max-w-[700px] space-y-2 text-3xl">
        {v.clasificacion!.map((x) => (
          <li key={x.i} className="flex items-baseline gap-5">
            <span className="size-5 shrink-0 rounded-full" style={{ background: COLORES[x.i] }} />
            <span className="flex-1 truncate text-left font-semibold">{x.nombre}</span>
            <span className="ov-titulo text-4xl" style={{ color: 'var(--c-acierto)' }}>{x.aciertos} ✓</span>
            <span className="ov-titulo text-4xl" style={{ color: 'var(--c-fallo)' }}>{x.fallos} ✗</span>
          </li>
        ))}
      </ol>
    </article>
  )
}

/** Acierto y fallo con los sonidos de la app (se apagan en el tema). */
function Sonidos({ v }: { v: VistaPasaPublica }) {
  const ev = v.evento
  return <Momento evento={ev && ev.tipo !== 'pasa' ? { n: ev.n, sonido: `app:sonidos/${ev.tipo}.ogg` } : ev ? { n: ev.n } : null} />
}
