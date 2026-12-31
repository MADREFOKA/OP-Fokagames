/** Overlay del Davy Back Fight: marcador, elección de arcos, pregunta con comodines, resumen y ganador. */
import { useEffect, useRef, useState } from 'react'
import { NOMBRE_COMODIN_DBF, type VistaDbfPublica } from '../../shared/juegos/dbf'
import { Imagen } from '../comun/Imagen'
import { Momento } from './Concurso'
import { Caja } from './diseno'

const LETRAS = ['A', 'B', 'C', 'D']

function Marcador({ v }: { v: VistaDbfPublica }) {
  const lado = (q: VistaDbfPublica['equipos'][number], der: boolean) => (
    <div className={`flex min-w-0 flex-1 items-center gap-5 ${der ? 'flex-row-reverse text-right' : ''}`}>
      <div className="min-w-0">
        <p className="ov-titulo max-w-[430px] truncate text-[46px]" style={{ color: q.color }}>
          {q.nombre}
        </p>
        <div className={`flex flex-wrap gap-1.5 font-[Barlow_Condensed] text-[16px] font-semibold uppercase tracking-wider ${der ? 'justify-end' : ''}`}>
          {q.quedan.map((c) => (
            <span key={c} className="ov-suave rounded border border-white/10 px-2">
              {NOMBRE_COMODIN_DBF[c]}
            </span>
          ))}
          {q.amarillas > 0 && <span>🟨{q.amarillas}</span>}
          {q.rojas > 0 && <span>🟥{q.rojas}</span>}
        </div>
      </div>
      <span className="ov-titulo text-[84px] tabular-nums">{q.puntos}</span>
    </div>
  )
  return (
    <header className="ov-entra ov-panel flex items-center justify-between gap-6 px-8 py-3">
      {lado(v.equipos[0], false)}
      {v.saga && (
        <div className="flex w-[360px] shrink-0 items-center justify-center gap-3 text-center">
          <img src="logo-dbf.png" alt="" className="size-[84px] shrink-0 object-contain" />
          <div className="min-w-0">
          <p className="ov-etiqueta text-[15px]">{v.desempate ? 'Desempate' : `Ronda ${v.saga.n} / ${v.saga.total}`}</p>
          <p className="ov-titulo truncate text-[38px]">{v.saga.nombre}</p>
          </div>
        </div>
      )}
      {lado(v.equipos[1], true)}
    </header>
  )
}

function Arcos({ v }: { v: VistaDbfPublica }) {
  const arcos = v.arcos!
  const quien = v.elige !== null ? v.equipos[v.elige] : null
  return (
    <section className="ov-entra space-y-4">
      {quien && (
        <p className="ov-titulo ov-sombra-texto text-center text-[56px]">
          Elige <span style={{ color: quien.color }}>{quien.nombre}</span>
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-4">
        {arcos.map((x) => {
          const de = x.de !== null ? v.equipos[x.de] : null
          const marca = de?.color ?? (x.propuesta && quien ? quien.color : null)
          return (
            <div
              key={x.id}
              className={`ov-panel relative w-[260px] overflow-hidden transition-[opacity,box-shadow] duration-300 ${!x.libre && !de ? 'opacity-35' : ''}`}
              style={marca ? { boxShadow: `0 0 0 ${de ? 5 : 3}px ${marca}` } : undefined}
            >
              <Imagen src={x.imagen} alt={x.nombre} className="h-[130px] w-full text-6xl" />
              <p className="ov-titulo line-clamp-2 break-words leading-tight px-4 py-2 text-[30px]">{x.nombre}</p>
              {de && (
                <span className="absolute left-3 top-3 rounded px-3 py-0.5 font-[Barlow_Condensed] text-[20px] font-bold uppercase text-white shadow-lg" style={{ background: de.color }}>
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
    <article key={t.arco + (t.pregunta ?? '')} className="ov-entra space-y-2.5">
      <div className="ov-panel px-8 py-6" style={{ borderTop: `4px solid ${q.color}` }}>
        <div className="mb-3 flex items-center gap-5">
          <Imagen src={t.imagen} alt={t.arco} className="size-20 shrink-0 rounded text-4xl" />
          <div className="min-w-0 flex-1">
            <p className="ov-etiqueta text-[18px]" style={{ color: q.color }}>
              {q.nombre}
              {t.responde && <span style={{ color: 'var(--c-texto)' }}> · responde {t.responde}</span>}
              {t.companero && <span className="ov-acento"> · con compañero</span>}
            </p>
            <p className="ov-titulo text-[38px]">{t.arco}</p>
          </div>
          {t.resultado && (
            <span className="ov-titulo rounded px-6 py-2 text-[56px] text-white" style={{ background: t.resultado === 'acierto' ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
              {t.resultado === 'acierto' ? `+${t.puntos ?? 1}` : 'Falla'}
            </span>
          )}
        </div>
        {t.pregunta && <h1 className="ov-sombra-texto text-[34px] font-bold leading-snug">{t.pregunta}</h1>}
        {t.pista && (
          <p className="mt-3 border-l-4 pl-4 text-[26px]" style={{ borderColor: 'var(--c-acento)' }}>
            <span className="ov-etiqueta text-[18px]">Pista · </span>
            {t.pista}
          </p>
        )}
        {t.respuesta && (
          <p className="mt-3 text-[28px]">
            <span className="ov-suave">Respuesta: </span>
            <strong>{t.respuesta}</strong>
          </p>
        )}
      </div>
      {t.opciones && (
        <div className="grid grid-cols-2 gap-2.5">
          {t.opciones.map((o, i) => (
            <div key={i} className={`ov-respuesta ${t.correcta === i ? 'buena' : ''}`}>
              <span className="ov-letra">{LETRAS[i]}</span>
              <span className="ov-respuesta-texto ov-sombra-texto">{o}</span>
            </div>
          ))}
        </div>
      )}
      {robo && (
        <p className="ov-panel ov-titulo px-6 py-3 text-[34px] text-white" style={{ background: robo.color }}>
          Treta de {robo.nombre}:{' '}
          {t.robo!.resultado === 'acierto' ? `roba la pregunta, +${t.puntos ?? 1}` : t.robo!.resultado === 'fallo' ? `falla, −${t.puntos ?? 1}` : 'intenta robar la pregunta'}
        </p>
      )}
    </article>
  )
}

function Resumen({ v }: { v: VistaDbfPublica }) {
  return (
    <article className="ov-entra ov-panel space-y-2 px-8 py-6">
      <h2 className="ov-titulo ov-acento text-center text-[44px]">Fin de {v.saga?.nombre}</h2>
      {v.resumen!.map((r, i) => (
        <p key={i} className="flex items-center gap-4 border-b border-white/5 pb-1 text-[28px]">
          <span className="font-bold" style={{ color: v.equipos[r.equipo].color }}>
            {v.equipos[r.equipo].nombre}
          </span>
          <span className="ov-suave flex-1 truncate">{r.arco}</span>
          <span className="ov-titulo text-[36px]" style={{ color: r.resultado === 'acierto' ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
            {r.resultado === 'acierto' ? `+${r.puntos}` : 'Falla'}
          </span>
        </p>
      ))}
    </article>
  )
}

function Ganador({ v }: { v: VistaDbfPublica }) {
  const g = v.ganador === 'empate' || v.ganador === null ? null : v.equipos[v.ganador]
  return (
    <article className="ov-entra ov-panel space-y-3 px-12 py-10 text-center">
      <img src="logo-dbf.png" alt="" className="mx-auto size-40 object-contain" />
      <p className="ov-etiqueta text-[26px]">{g ? 'Gana el Davy Back Fight' : 'Final'}</p>
      <p className="ov-titulo text-[130px]" style={{ color: g?.color ?? 'var(--c-acento)' }}>
        {g ? g.nombre : 'Empate'}
      </p>
      <p className="ov-titulo text-[72px] tabular-nums">
        {v.equipos[0].puntos} – {v.equipos[1].puntos}
      </p>
    </article>
  )
}

/** Aviso grande y breve al usar un comodín o sacar una tarjeta. */
function useAviso(evento: VistaDbfPublica['evento']) {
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
  return actual
}

function Aviso({ a }: { a: NonNullable<VistaDbfPublica['evento']> }) {
  const titulo = a.tipo === 'tarjeta' ? a.texto : NOMBRE_COMODIN_DBF[a.tipo as keyof typeof NOMBRE_COMODIN_DBF]
  return (
    <div key={a.n} className="ov-entra ov-panel px-14 py-7 text-center" style={{ boxShadow: `0 0 0 3px ${a.color}, var(--ov-sombra)` }}>
      <p className="ov-titulo text-[80px]" style={{ color: a.color }}>
        {titulo}
      </p>
    </div>
  )
}

export function OverlayDbf({ v }: { v: VistaDbfPublica }) {
  const aviso = useAviso(v.evento)
  if (v.fase === 'preparar') return null
  const ev = v.evento
  return (
    <>
      <Caja id="marcador">
        <Marcador v={v} />
      </Caja>
      <Caja id="arcos">{v.fase === 'elegir' && v.arcos ? <Arcos v={v} /> : null}</Caja>
      <Caja id="pregunta">{v.fase === 'responder' && v.turno ? <Pregunta v={v} /> : null}</Caja>
      <Caja id="resumen">{v.fase === 'saga-fin' && v.resumen ? <Resumen v={v} /> : null}</Caja>
      <Caja id="ganador">{v.fase === 'fin' ? <Ganador v={v} /> : null}</Caja>
      <Caja id="aviso">{aviso ? <Aviso a={aviso} /> : null}</Caja>
      <Momento evento={ev && (ev.tipo === 'bien' || ev.tipo === 'mal') ? { n: ev.n, sonido: `app:sonidos/${ev.tipo}.ogg` } : ev ? { n: ev.n } : null} />
    </>
  )
}
