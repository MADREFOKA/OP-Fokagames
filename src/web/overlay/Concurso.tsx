/** Overlay del Yonkoncurso y del Quizz: pregunta, escalera, comodines, voto, sacrificio, final y campeones. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RONDAS, type Campeon } from '../../shared/juegos/escalera'
import type { VistaQuizzPublica } from '../../shared/juegos/quizz'
import { COMODINES, NOMBRE_COMODIN, type VistaYonkoPublica } from '../../shared/juegos/yonkoncurso'
import type { Info } from '../../shared/preguntas'
import { useCuentaAtras } from '../comun/useReloj'

const LETRAS = ['A', 'B', 'C', 'D']
const fmt = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions)

/** Archivo de la carpeta Medios o una URL. */
const fuente = (s: string) => (/^https?:\/\//i.test(s) ? s : `/medios/${encodeURIComponent(s)}`)
const esVideo = (s: string) => /\.(webm|mp4)(\?|$)/i.test(s)

/**
 * Animación y sonido de un momento (acierto, fallo, comodín). Solo suena lo nuevo: al abrir OBS no se repite
 * el último.
 */
export function Medios({ evento }: { evento: { n: number; anim?: string; sonido?: string } | null }) {
  const visto = useRef<number | null>(null)
  const [actual, setActual] = useState<{ n: number; anim?: string } | null>(null)
  useEffect(() => {
    if (!evento) return
    if (visto.current === null) {
      visto.current = evento.n
      return
    }
    if (evento.n === visto.current) return
    visto.current = evento.n
    if (evento.sonido) void new Audio(fuente(evento.sonido)).play().catch(() => {})
    if (evento.anim) {
      setActual({ n: evento.n, anim: evento.anim })
      if (!esVideo(evento.anim)) {
        const t = setTimeout(() => setActual((x) => (x?.n === evento.n ? null : x)), 3500)
        return () => clearTimeout(t)
      }
    }
  }, [evento])
  if (!actual?.anim) return null
  const src = fuente(actual.anim)
  return (
    <div key={actual.n} className="pointer-events-none absolute inset-0 z-40 grid place-items-center">
      {esVideo(actual.anim) ? (
        <video src={src} autoPlay muted={false} playsInline className="max-h-[900px] max-w-[1600px]" onEnded={() => setActual(null)} onError={() => setActual(null)} />
      ) : (
        <img src={src} alt="" className="max-h-[800px] max-w-[1400px]" onError={() => setActual(null)} />
      )}
    </div>
  )
}

function Escalera({ ronda }: { ronda: number }) {
  return (
    <ol className="anim-izq panel absolute right-12 top-12 w-[300px] space-y-1 p-4 text-2xl">
      {[...RONDAS].reverse().map((r) => (
        <li
          key={r.ronda}
          className={`flex items-center gap-3 rounded-lg px-3 py-0.5 ${
            r.ronda === ronda ? 'bg-berry font-extrabold text-mar' : r.ronda < ronda ? 'text-niebla/60' : r.seguro ? 'text-berry' : ''
          }`}
        >
          <span className="w-8 text-right tabular-nums">{r.ronda}</span>
          <span className="flex-1 text-right font-display font-bold tabular-nums">{fmt.format(r.puntos)}</span>
        </li>
      ))}
    </ol>
  )
}

function Cabecera({ concursante, ronda }: { concursante: string; ronda: number }) {
  const r = RONDAS[ronda - 1]
  return (
    <div className="anim-izq panel absolute left-12 top-12 px-7 py-4">
      <p className="font-display text-4xl font-extrabold">{concursante}</p>
      {r && (
        <p className="text-2xl text-niebla">
          Ronda {ronda} · <span className="font-bold text-berry">{fmt.format(r.puntos)} pts</span>
        </p>
      )}
    </div>
  )
}

/** Id de un vídeo de YouTube (watch?v=, youtu.be/, shorts/) o null. */
const idYoutube = (u: string) => u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? null
const esImagen = (s: string) => /\.(gif|png|jpe?g|webp|avif)(\?|$)/i.test(s)

function Explicacion({ info }: { info: Info }) {
  const v = info.video
  const yt = v ? idYoutube(v) : null
  return (
    <article className="anim-izq panel absolute left-12 top-44 w-[620px] space-y-4 p-6">
      {yt ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&controls=0&rel=0`}
          title="Vídeo de la respuesta"
          allow="autoplay; encrypted-media"
          className="aspect-video w-full rounded-xl"
        />
      ) : v && esImagen(v) ? (
        <img src={fuente(v)} alt="" className="max-h-[340px] w-full rounded-xl object-contain" />
      ) : v ? (
        <video src={fuente(v)} autoPlay muted loop playsInline className="w-full rounded-xl" />
      ) : info.imagen ? (
        <img src={fuente(info.imagen)} alt="" referrerPolicy="no-referrer" className="max-h-[340px] w-full rounded-xl object-contain" />
      ) : null}
      {info.texto && <p className="text-2xl leading-snug">{info.texto}</p>}
    </article>
  )
}

function Final({ final, concursante }: { final: { puntos: number; titulo: string }; concursante: string }) {
  return (
    <article className="anim-abajo panel absolute left-1/2 top-1/2 w-[1000px] -translate-x-1/2 -translate-y-1/2 space-y-3 p-12 text-center">
      <p className="text-3xl font-bold uppercase tracking-[0.2em] text-niebla">{concursante}</p>
      <p className="font-display text-8xl font-extrabold leading-none texto-atardecer">{final.titulo}</p>
      <p className="font-display text-6xl font-bold tabular-nums">{fmt.format(final.puntos)} pts</p>
    </article>
  )
}

function Ranking({ lista }: { lista: Campeon[] }) {
  return (
    <article className="anim-abajo panel absolute left-1/2 top-1/2 w-[1000px] -translate-x-1/2 -translate-y-1/2 space-y-4 p-10">
      <h1 className="text-center font-display text-6xl font-extrabold texto-atardecer">Campeones</h1>
      <ol className="space-y-2 text-3xl">
        {lista.map((c, i) => (
          <li key={`${c.nombre}-${c.cuando}`} className="flex items-baseline gap-5">
            <span className={`w-10 text-right font-display font-extrabold ${i === 0 ? 'text-berry' : 'text-niebla'}`}>{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{c.nombre}</span>
            <span className="text-2xl text-niebla">{c.titulo}</span>
            <span className="w-44 text-right font-display font-bold tabular-nums">{fmt.format(c.puntos)}</span>
          </li>
        ))}
      </ol>
    </article>
  )
}

function Ruleta({ resultado, desde }: { resultado: number; desde: number }) {
  // Gira 4 s cambiando de número y se para en el resultado.
  const [n, setN] = useState(0)
  const [parada, setParada] = useState(false)
  useEffect(() => {
    const fin = Date.now() + Math.max(0, 4000 - (Date.now() - desde))
    const t = setInterval(() => {
      if (Date.now() >= fin) {
        setParada(true)
        setN(resultado)
        clearInterval(t)
      } else setN((x) => (x + 1) % 4)
    }, 110)
    return () => clearInterval(t)
  }, [resultado, desde])
  return (
    <div className="anim-abajo panel absolute right-[380px] top-12 w-[360px] p-6 text-center">
      <p className="text-2xl font-bold uppercase tracking-[0.15em] text-berry">Ruleta</p>
      <p className={`font-display text-9xl font-extrabold tabular-nums ${parada ? 'texto-atardecer' : 'opacity-70'}`}>{n}</p>
      {parada && <p className="text-2xl">{resultado === 0 ? 'Sin suerte' : resultado === 3 ? '¡Solo queda la buena!' : `${resultado} fuera`}</p>}
    </div>
  )
}

function Cuenta({ fin, titulo }: { fin: number; titulo: string }) {
  const s = useCuentaAtras(fin)
  if (s === null) return null
  return (
    <div className="anim-abajo panel absolute right-[380px] top-12 w-[360px] p-6 text-center">
      <p className="text-2xl font-bold uppercase tracking-[0.15em] text-berry">{titulo}</p>
      <p className={`font-display text-9xl font-extrabold tabular-nums ${s <= 10 ? 'text-sombrero' : ''}`}>{s}</p>
    </div>
  )
}

function Sacrificio({ v }: { v: VistaYonkoPublica }) {
  const a = v.activo?.t === 'sacrificio' ? v.activo : null
  const restante = useCuentaAtras(a?.abierto ? a.fin : null)
  if (v.sacrificado)
    return (
      <div className="anim-abajo panel absolute right-[380px] top-12 w-[460px] p-6 text-center">
        <p className="text-2xl font-bold uppercase tracking-[0.15em] text-berry">
          {v.sacrificado.suerte === 'salvado' ? 'Se salva' : v.sacrificado.suerte === 'castigado' ? 'Paga el pato' : 'Sacrificado'}
        </p>
        <p className={`truncate font-display text-6xl font-extrabold ${v.sacrificado.suerte === 'castigado' ? 'text-sombrero' : ''}`}>{v.sacrificado.usuario}</p>
      </div>
    )
  if (!a) return null
  return (
    <div className="anim-abajo panel absolute right-[380px] top-12 w-[460px] space-y-1 p-6 text-center">
      <p className="text-2xl font-bold uppercase tracking-[0.15em] text-berry">Sacrificio</p>
      <p className="font-display text-5xl font-extrabold">Escribe {a.comando}</p>
      <p className="text-2xl text-niebla">
        {a.apuntados} {a.apuntados === 1 ? 'valiente' : 'valientes'}
        {restante !== null && restante > 0 && ` · ${restante} s`}
      </p>
    </div>
  )
}

function Opciones({ v }: { v: VistaYonkoPublica }) {
  const p = v.pregunta!
  const voto = v.activo?.t === 'voto' ? v.activo : null
  const restante = useCuentaAtras(voto?.abierta ? voto.fin : null)
  return (
    <div className="grid grid-cols-2 gap-4">
      {p.opciones.map((o, i) => {
        const fuera = v.eliminadas.includes(i)
        const marcada = v.marcada === i
        const correcta = v.correcta === i
        const mal = v.correcta !== null && marcada && !correcta
        const color = correcta ? 'bg-acierto' : mal ? 'bg-fallo' : marcada ? 'bg-berry text-mar' : 'bg-white/8'
        const pct = voto && voto.total ? Math.round((voto.porOpcion[i] / voto.total) * 100) : null
        return (
          <div key={i} className={`relative flex min-h-24 items-center gap-5 overflow-hidden rounded-2xl px-7 text-4xl font-semibold transition-colors duration-300 ${color} ${fuera ? 'opacity-15' : ''}`}>
            {pct !== null && !fuera && <div className="absolute inset-y-0 left-0 bg-white/15 transition-[width] duration-500" style={{ width: `${pct}%` }} />}
            <span className={`relative font-display font-extrabold ${correcta || mal || marcada ? "" : "text-berry"}`}>{LETRAS[i]}</span>
            <span className="relative min-w-0 flex-1">{fuera ? '' : o}</span>
            {pct !== null && !fuera && <span className="relative font-display font-bold tabular-nums">{pct}%</span>}
          </div>
        )
      })}
      {voto && (
        <p className="col-span-2 text-center text-2xl text-niebla">
          {voto.abierta && restante !== 0 ? `Vota en el chat con A, B, C o D · ${restante} s · ` : 'El chat ha votado · '}
          {voto.total} votos
        </p>
      )}
    </div>
  )
}

function Comodines({ usados }: { usados: string[] }) {
  return (
    <div className="anim-izq absolute left-12 top-[170px] flex gap-2">
      {COMODINES.map((c) => (
        <span key={c} className={`rounded-full px-4 py-1.5 text-xl font-bold ${usados.includes(c) ? 'bg-white/5 text-niebla/40 line-through' : 'panel'}`}>
          {NOMBRE_COMODIN[c]}
        </span>
      ))}
    </div>
  )
}

function CajaPregunta({ texto, categoria, children }: { texto: string; categoria: string; children?: ReactNode }) {
  return (
    <article key={texto} className="anim-abajo panel absolute bottom-12 left-12 right-[380px] space-y-6 p-8">
      <div>
        {categoria && <p className="text-xl font-bold uppercase tracking-[0.15em] text-berry">{categoria}</p>}
        <h1 className="font-display text-5xl font-extrabold leading-tight">{texto}</h1>
      </div>
      {children}
    </article>
  )
}

export function OverlayYonkoncurso({ v }: { v: VistaYonkoPublica }) {
  if (v.campeones) return <Ranking lista={v.campeones} />
  const enPartida = v.fase === 'pregunta' || v.fase === 'resuelta'
  return (
    <>
      {enPartida && (
        <>
          <Cabecera concursante={v.concursante} ronda={v.ronda} />
          <Comodines usados={v.usados} />
          <Escalera ronda={v.ronda} />
          {v.pregunta && (
            <CajaPregunta texto={v.pregunta.texto} categoria={v.pregunta.categoria}>
              <Opciones v={v} />
            </CajaPregunta>
          )}
          {v.info && <Explicacion info={v.info} />}
          {v.activo?.t === 'llamada' && <Cuenta fin={v.activo.fin} titulo="Llamada" />}
          {v.activo?.t === 'ruleta' && <Ruleta resultado={v.activo.resultado} desde={v.activo.desde} />}
          <Sacrificio v={v} />
        </>
      )}
      {v.fase === 'fin' && v.final && <Final final={v.final} concursante={v.concursante} />}
      <Medios evento={v.evento} />
    </>
  )
}

export function OverlayQuizz({ v }: { v: VistaQuizzPublica }) {
  if (v.campeones) return <Ranking lista={v.campeones} />
  const enPartida = v.fase === 'pregunta' || v.fase === 'resuelta'
  return (
    <>
      {enPartida && (
        <>
          <Cabecera concursante={v.concursante} ronda={v.ronda} />
          <Escalera ronda={v.ronda} />
          {v.pregunta && (
            <CajaPregunta texto={v.pregunta.texto} categoria={v.pregunta.categoria}>
              {(v.respuesta || v.acierto !== null) && (
                <div className={`rounded-2xl px-7 py-5 text-4xl font-semibold ${v.acierto === true ? 'bg-acierto' : v.acierto === false ? 'bg-fallo' : 'bg-white/8'}`}>
                  {v.respuesta ?? (v.acierto ? '¡Correcto!' : 'Incorrecto')}
                </div>
              )}
            </CajaPregunta>
          )}
          {v.info && (v.info.texto || v.info.imagen || v.info.video) && <Explicacion info={v.info} />}
        </>
      )}
      {v.fase === 'fin' && v.final && <Final final={v.final} concursante={v.concursante} />}
    </>
  )
}
