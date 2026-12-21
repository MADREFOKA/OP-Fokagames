/** Overlay del Davy Back Fight: marcador, elección de arcos, pregunta con comodines, resumen y ganador. */
import { useEffect, useRef, useState } from 'react'
import { NOMBRE_COMODIN_DBF, type VistaDbfPublica } from '../../shared/juegos/dbf'
import { Imagen } from '../comun/Imagen'

const LETRAS = ['A', 'B', 'C', 'D']

function Marcador({ v }: { v: VistaDbfPublica }) {
  const [a, b] = v.equipos
  const lado = (q: VistaDbfPublica['equipos'][number], der: boolean) => (
    <div className={`flex min-w-0 flex-1 items-center gap-5 ${der ? 'flex-row-reverse text-right' : ''}`}>
      <div className="min-w-0">
        <p className="max-w-[420px] truncate font-display text-4xl font-extrabold" style={{ color: q.color }}>
          {q.nombre}
        </p>
        <div className={`flex flex-wrap gap-1.5 text-lg ${der ? 'justify-end' : ''}`}>
          {q.quedan.map((c) => (
            <span key={c} className="rounded-full bg-white/10 px-2.5">
              {NOMBRE_COMODIN_DBF[c]}
            </span>
          ))}
          {q.amarillas > 0 && <span>🟨{q.amarillas}</span>}
          {q.rojas > 0 && <span>🟥{q.rojas}</span>}
        </div>
      </div>
      <span className="font-display text-7xl font-extrabold tabular-nums">{q.puntos}</span>
    </div>
  )
  return (
    <header className="anim-abajo panel absolute left-1/2 top-8 flex w-[1300px] -translate-x-1/2 items-center justify-between gap-6 px-8 py-4">
      {lado(a, false)}
      {v.saga && (
        <div className="w-[340px] shrink-0 text-center">
          <p className="text-lg font-bold uppercase tracking-[0.2em] text-niebla">{v.desempate ? 'Desempate' : `Saga ${v.saga.n}/${v.saga.total}`}</p>
          <p className="max-w-[340px] truncate font-display text-3xl font-bold">{v.saga.nombre}</p>
        </div>
      )}
      {lado(b, true)}
    </header>
  )
}

function Arcos({ v }: { v: VistaDbfPublica }) {
  const arcos = v.arcos!
  const quien = v.elige !== null ? v.equipos[v.elige] : null
  return (
    <section className="anim-abajo absolute bottom-10 left-1/2 w-[1760px] -translate-x-1/2 space-y-4">
      {quien && (
        <p className="text-center font-display text-5xl font-extrabold drop-shadow-lg">
          Elige <span style={{ color: quien.color }}>{quien.nombre}</span>
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-4">
        {arcos.map((x) => {
          const de = x.de !== null ? v.equipos[x.de] : null
          return (
            <div
              key={x.id}
              className={`panel relative w-[260px] overflow-hidden transition-opacity ${!x.libre && !de ? 'opacity-35' : ''}`}
              style={de ? { boxShadow: `0 0 0 5px ${de.color}` } : undefined}
            >
              <Imagen src={x.imagen} alt={x.nombre} className="h-[130px] w-full text-6xl" />
              <p className="truncate px-4 py-2 font-display text-2xl font-bold">{x.nombre}</p>
              {x.x2 && <span className="absolute right-3 top-3 rounded-lg bg-sombrero px-3 py-1 font-display text-3xl font-extrabold text-mar shadow-lg">x2</span>}
              {de && (
                <span className="absolute left-3 top-3 rounded-lg px-3 py-1 text-xl font-bold text-white shadow-lg" style={{ background: de.color }}>
                  {de.nombre}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Pregunta({ v }: { v: VistaDbfPublica }) {
  const t = v.turno!
  const q = v.equipos[t.equipo]
  const robo = t.robo ? v.equipos[t.robo.equipo] : null
  return (
    <article key={t.arco + (t.pregunta ?? '')} className="anim-abajo panel absolute bottom-10 left-1/2 w-[1500px] -translate-x-1/2 space-y-5 border-t-8 p-8" style={{ borderTopColor: q.color }}>
      <div className="flex items-center gap-5">
        <Imagen src={t.imagen} alt={t.arco} className="size-24 shrink-0 rounded-xl text-4xl" />
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold" style={{ color: q.color }}>
            {q.nombre}
            {t.responde && <span className="text-papel"> · responde {t.responde}</span>}
            {t.companero && <span className="text-berry"> · con compañero</span>}
          </p>
          <p className="font-display text-3xl font-bold">
            {t.arco} {t.x2 && <span className="ml-2 rounded-lg bg-sombrero px-2.5 font-extrabold text-mar">x2</span>}
          </p>
        </div>
        {t.resultado && (
          <span className={`rounded-2xl px-6 py-3 font-display text-5xl font-extrabold ${t.resultado === 'acierto' ? 'bg-acierto' : 'bg-fallo'}`}>
            {t.resultado === 'acierto' ? `+${t.x2 ? 2 : 1}` : 'Falla'}
          </span>
        )}
      </div>
      {t.pregunta && <h1 className="font-display text-5xl font-extrabold leading-tight">{t.pregunta}</h1>}
      {t.pista && (
        <p className="rounded-2xl bg-white/8 px-6 py-4 text-3xl">
          <span className="font-bold text-berry">Pista: </span>
          {t.pista}
        </p>
      )}
      {t.opciones && (
        <div className="grid grid-cols-2 gap-4">
          {t.opciones.map((o, i) => (
            <div key={i} className={`flex min-h-20 items-center gap-4 rounded-2xl px-6 text-3xl font-semibold ${t.correcta === i ? 'bg-acierto' : 'bg-white/8'}`}>
              <span className={`font-display font-extrabold ${t.correcta === i ? '' : 'text-berry'}`}>{LETRAS[i]}</span>
              {o}
            </div>
          ))}
        </div>
      )}
      {t.respuesta && (
        <p className="text-3xl">
          Respuesta: <strong>{t.respuesta}</strong>
        </p>
      )}
      {robo && (
        <p className="rounded-2xl px-6 py-4 text-3xl font-bold text-white" style={{ background: robo.color }}>
          ¡Treta de {robo.nombre}!{' '}
          {t.robo!.resultado === 'acierto' ? `Roba la pregunta: +${t.x2 ? 2 : 1}` : t.robo!.resultado === 'fallo' ? `Falla: −${t.x2 ? 2 : 1}` : 'Intenta robar la pregunta…'}
        </p>
      )}
    </article>
  )
}

function Resumen({ v }: { v: VistaDbfPublica }) {
  return (
    <article className="anim-abajo panel absolute bottom-10 left-1/2 w-[1000px] -translate-x-1/2 space-y-3 p-8">
      <h2 className="text-center font-display text-4xl font-extrabold">Fin de {v.saga?.nombre}</h2>
      {v.resumen!.map((r, i) => (
        <p key={i} className="flex items-center gap-4 text-3xl">
          <span className="font-bold" style={{ color: v.equipos[r.equipo].color }}>
            {v.equipos[r.equipo].nombre}
          </span>
          <span className="flex-1 truncate text-niebla">
            {r.arco}
            {r.x2 && ' x2'}
          </span>
          <span className={r.resultado === 'acierto' ? 'text-acierto' : 'text-fallo'}>{r.resultado === 'acierto' ? `+${r.x2 ? 2 : 1}` : 'falla'}</span>
        </p>
      ))}
    </article>
  )
}

function Ganador({ v }: { v: VistaDbfPublica }) {
  const g = v.ganador === 'empate' || v.ganador === null ? null : v.equipos[v.ganador]
  return (
    <article className="anim-abajo panel absolute left-1/2 top-1/2 w-[1100px] -translate-x-1/2 -translate-y-1/2 space-y-4 p-12 text-center">
      <p className="text-3xl font-bold uppercase tracking-[0.2em] text-niebla">{g ? 'Gana el Davy Back Fight' : 'Final'}</p>
      <p className="font-display text-8xl font-extrabold leading-none" style={{ color: g?.color }}>
        {g ? g.nombre : 'Empate'}
      </p>
      <p className="font-display text-6xl font-bold tabular-nums">
        {v.equipos[0].puntos} – {v.equipos[1].puntos}
      </p>
    </article>
  )
}

/** Aviso grande y breve al usar un comodín o sacar una tarjeta. */
function Aviso({ evento }: { evento: VistaDbfPublica['evento'] }) {
  const visto = useRef<number | null>(null)
  const [actual, setActual] = useState<NonNullable<VistaDbfPublica['evento']> | null>(null)
  useEffect(() => {
    if (!evento) return
    if (visto.current === null) {
      visto.current = evento.n
      return
    }
    if (evento.n === visto.current) return
    visto.current = evento.n
    if (evento.tipo === 'bien' || evento.tipo === 'mal') return
    setActual(evento)
    const t = setTimeout(() => setActual(null), 2600)
    return () => clearTimeout(t)
  }, [evento])
  if (!actual) return null
  const titulo = actual.tipo === 'tarjeta' ? actual.texto : NOMBRE_COMODIN_DBF[actual.tipo as keyof typeof NOMBRE_COMODIN_DBF]
  return (
    <div key={actual.n} className="anim-abajo pointer-events-none absolute left-1/2 top-[300px] z-30 -translate-x-1/2 rounded-3xl px-14 py-8 text-center shadow-2xl" style={{ background: actual.color }}>
      <p className="max-w-[1200px] font-display text-7xl font-extrabold text-white">{titulo}</p>
    </div>
  )
}

export function OverlayDbf({ v }: { v: VistaDbfPublica }) {
  if (v.fase === 'preparar') return null
  return (
    <>
      <Marcador v={v} />
      {v.fase === 'elegir' && v.arcos && <Arcos v={v} />}
      {v.fase === 'responder' && v.turno && <Pregunta v={v} />}
      {v.fase === 'saga-fin' && v.resumen && <Resumen v={v} />}
      {v.fase === 'fin' && <Ganador v={v} />}
      <Aviso evento={v.evento} />
    </>
  )
}
