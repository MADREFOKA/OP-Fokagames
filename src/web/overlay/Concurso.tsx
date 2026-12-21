/**
 * Overlay del Yonkoncurso y del Quizz, como el Fokajuegos antiguo: pregunta abajo con la barra de rondas encima,
 * las cuatro respuestas, comodines arriba a la derecha con su imagen, voto a la derecha, llamada a la izquierda,
 * sacrificio en el centro. Cada pieza es una <Caja> que se puede mover, escalar u ocultar en el panel.
 */
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Campeon, Peldano } from '../../shared/juegos/escalera'
import type { VistaQuizzPublica } from '../../shared/juegos/quizz'
import { COMODINES, NOMBRE_COMODIN, type VistaYonkoPublica } from '../../shared/juegos/yonkoncurso'
import type { Info } from '../../shared/preguntas'
import { useCuentaAtras } from '../comun/useReloj'
import { Caja, esVideo, fuente, sonar, TemaCtx } from './diseno'

const LETRAS = ['A', 'B', 'C', 'D']
const fmt = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions)

/** Animación y sonido de un momento. Solo lo nuevo: al abrir OBS no se repite el último. */
export function Momento({ evento }: { evento: { n: number; anim?: string; sonido?: string } | null }) {
  const tema = useContext(TemaCtx)
  const visto = useRef<number | null>(null)
  const [actual, setActual] = useState<{ n: number; anim: string } | null>(null)
  useEffect(() => {
    if (!evento) return
    if (visto.current === null) {
      visto.current = evento.n
      return
    }
    if (evento.n === visto.current) return
    visto.current = evento.n
    sonar(evento.sonido, tema)
    if (evento.anim) {
      setActual({ n: evento.n, anim: evento.anim })
      if (!esVideo(evento.anim)) {
        const t = setTimeout(() => setActual((x) => (x?.n === evento.n ? null : x)), 3500)
        return () => clearTimeout(t)
      }
    }
  }, [evento, tema])
  if (!actual) return null
  const src = fuente(actual.anim)
  return (
    <div key={actual.n} className="pointer-events-none absolute inset-0 z-40 grid place-items-center">
      {esVideo(actual.anim) ? (
        <video src={src} autoPlay playsInline className="max-h-[900px] max-w-[1600px]" onEnded={() => setActual(null)} onError={() => setActual(null)} />
      ) : (
        <img src={src} alt="" className="max-h-[800px] max-w-[1400px]" onError={() => setActual(null)} />
      )}
    </div>
  )
}

function Rondas({ rondas, ronda }: { rondas: Peldano[]; ronda: number }) {
  return (
    <div className="ov-rondas mb-3">
      {rondas.map((r) => (
        <span key={r.ronda} className={`ov-ronda ${r.ronda < ronda ? 'hecha' : ''} ${r.ronda === ronda ? 'actual' : ''} ${r.seguro ? 'seguro' : ''}`} />
      ))}
    </div>
  )
}

/** Fila de encima de la pregunta: ronda a la izquierda, concursante y puntos a la derecha. */
function Fila({ ronda, total, concursante, puntos, enJuego }: { ronda: number; total: number; concursante: string; puntos: number; enJuego: number }) {
  return (
    <div className="mb-2 flex items-end justify-between px-1">
      <span className="ov-etiqueta text-[17px]">
        Ronda {ronda} / {total} · {fmt.format(enJuego)} pts
      </span>
      <span className="ov-suave font-[Barlow_Condensed] text-[17px] font-semibold tracking-wide">
        {concursante} · <strong className="ov-acento text-[19px]">{fmt.format(puntos)}</strong> pts
      </span>
    </div>
  )
}

function CajaPregunta({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <>
      <div className="ov-panel mb-2.5 px-8 py-6">
        <p className="ov-sombra-texto text-center text-[28px] font-bold leading-snug">{texto}</p>
      </div>
      {children}
    </>
  )
}

function Respuestas({ v }: { v: VistaYonkoPublica }) {
  const p = v.pregunta!
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {p.opciones.map((o, i) => {
        const fuera = v.eliminadas.includes(i)
        const marcada = v.marcada === i
        const buena = v.correcta === i
        const mala = v.correcta !== null && marcada && !buena
        return (
          <div key={i} className={`ov-respuesta ${fuera ? 'fuera' : ''} ${buena ? 'buena' : mala ? 'mala' : marcada ? 'marcada' : ''}`}>
            <span className="ov-letra">{LETRAS[i]}</span>
            <span className="ov-respuesta-texto ov-sombra-texto">{fuera ? '' : o}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Mismo orden y nombres que el overlay antiguo. */
const ORDEN_OBS = ['cambio', 'cincuenta', 'sacrificio', 'llamada', 'ruleta', 'voto'] as const
const NOMBRE_OBS: Record<(typeof COMODINES)[number], string> = { ...NOMBRE_COMODIN, voto: 'Chat' }

function Comodines({ v }: { v: VistaYonkoPublica }) {
  return (
    <div className="flex justify-end gap-3">
      {ORDEN_OBS.map((c) => {
        const usado = v.usados.includes(c)
        return (
          <div key={c} className={`flex flex-col items-center gap-1 transition-[opacity,filter] duration-500 ${usado ? 'opacity-15 grayscale' : ''}`}>
            <img src={fuente(v.imagenes[c])} alt="" className="size-[72px] rounded-xl border-[3px] border-black object-cover shadow-[0_4px_14px_rgb(0_0_0/0.7)]" />
            <span className="font-[Barlow_Condensed] text-[13px] font-bold uppercase tracking-wider text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]">{NOMBRE_OBS[c]}</span>
          </div>
        )
      })}
    </div>
  )
}

function Tiempo({ fin, duracion }: { fin: number | null; duracion: number }) {
  const s = useCuentaAtras(fin)
  if (s === null) return null
  const pct = duracion > 0 ? Math.max(0, Math.min(100, ((s * 1000) / duracion) * 100)) : 0
  return (
    <>
      <p className={`ov-titulo ov-acento text-center text-[44px] ${s <= 5 ? 'ov-urgente' : ''}`}>{s}</p>
      <div className="ov-barra mt-1.5">
        <div style={{ width: `${pct}%` }} />
      </div>
    </>
  )
}

function Voto({ v }: { v: VistaYonkoPublica }) {
  const x = v.activo?.t === 'voto' ? v.activo : null
  const restante = useCuentaAtras(x?.abierta ? x.fin : null)
  if (!x) return null
  const abierta = x.abierta && restante !== 0
  return (
    <div className="ov-entra ov-panel px-4 py-4">
      <p className="ov-etiqueta mb-3 text-center text-[12px]">{abierta ? 'Vota en el chat' : 'Ha votado el chat'}</p>
      {LETRAS.map((l, i) => {
        if (v.eliminadas.includes(i)) return null
        const pct = x.total ? Math.round((x.porOpcion[i] / x.total) * 100) : 0
        return (
          <div key={l} className="mb-2 flex items-center gap-2">
            <span className="ov-titulo ov-acento w-4 text-[18px]">{l}</span>
            <div className="ov-barra h-2 flex-1">
              <div style={{ width: `${pct}%`, transition: 'width 300ms' }} />
            </div>
            <span className="ov-suave w-9 text-right text-[13px]">{pct}%</span>
          </div>
        )
      })}
      <p className="ov-suave mt-1 text-center text-[12px]">{x.total} votos</p>
      {abierta && <Tiempo fin={x.fin} duracion={x.duracion} />}
    </div>
  )
}

function Llamada({ v }: { v: VistaYonkoPublica }) {
  const x = v.activo?.t === 'llamada' ? v.activo : null
  if (!x) return null
  return (
    <div className="ov-entra ov-panel px-4 py-5 text-center">
      <p className="ov-etiqueta mb-2 text-[12px]">Llamada</p>
      <svg viewBox="0 0 24 24" className="ov-suena mx-auto size-8" style={{ fill: 'var(--c-acento)' }} aria-hidden>
        <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
      </svg>
      <Tiempo fin={x.fin} duracion={x.duracion} />
    </div>
  )
}

function Sacrificio({ v }: { v: VistaYonkoPublica }) {
  const a = v.activo?.t === 'sacrificio' ? v.activo : null
  const restante = useCuentaAtras(a?.abierto ? a.fin : null)
  const rojo = { borderColor: 'var(--c-fallo)' }
  if (v.sacrificado) {
    const s = v.sacrificado
    return (
      <div className="ov-entra ov-panel px-6 py-6 text-center" style={rojo}>
        <p className="ov-titulo mb-1 text-[28px] tracking-[0.12em]" style={{ color: 'var(--c-fallo)' }}>
          {s.suerte === 'salvado' ? 'Se salva' : s.suerte === 'castigado' ? 'Paga el pato' : 'Sacrificado'}
        </p>
        <p className="ov-titulo truncate text-[40px]">{s.usuario}</p>
      </div>
    )
  }
  if (!a) return null
  return (
    <div className="ov-entra ov-panel px-6 py-6 text-center" style={rojo}>
      <p className="ov-titulo mb-1 text-[28px] tracking-[0.12em]" style={{ color: 'var(--c-fallo)' }}>
        Sacrificio
      </p>
      <p className="ov-suave mb-3 text-[15px] tracking-wide">
        Escribe <strong style={{ color: 'var(--c-texto)' }}>{a.comando}</strong> · {a.apuntados} {a.apuntados === 1 ? 'valiente' : 'valientes'}
      </p>
      {a.abierto && restante !== 0 && <Tiempo fin={a.fin} duracion={a.duracion} />}
    </div>
  )
}

function Ruleta({ resultado, desde }: { resultado: number; desde: number }) {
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
    <div className="ov-entra ov-panel px-6 py-5 text-center">
      <p className="ov-etiqueta text-[13px]">Ruleta</p>
      <p className={`ov-titulo text-[110px] ${parada ? 'ov-acento' : 'opacity-60'}`}>{n}</p>
      {parada && <p className="text-[20px] font-semibold">{resultado === 0 ? 'Sin suerte' : resultado === 3 ? 'Solo queda la buena' : `${resultado} fuera`}</p>}
    </div>
  )
}

const idYoutube = (u: string) => u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? null
const esImagen = (s: string) => /\.(gif|png|jpe?g|webp|avif)(\?|$)/i.test(s)

function Explicacion({ info }: { info: Info }) {
  const v = info.video
  const yt = v ? idYoutube(v) : null
  return (
    <article className="ov-entra ov-panel space-y-3 p-5">
      {yt ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&controls=0&rel=0`} title="Vídeo de la respuesta" allow="autoplay; encrypted-media" className="aspect-video w-full rounded" />
      ) : v && esImagen(v) ? (
        <img src={fuente(v)} alt="" referrerPolicy="no-referrer" className="max-h-[320px] w-full rounded object-contain" />
      ) : v ? (
        <video src={fuente(v)} autoPlay muted loop playsInline className="w-full rounded" />
      ) : info.imagen ? (
        <img src={fuente(info.imagen)} alt="" referrerPolicy="no-referrer" className="max-h-[320px] w-full rounded object-contain" />
      ) : null}
      {info.texto && <p className="text-[22px] leading-snug">{info.texto}</p>}
    </article>
  )
}

function Final({ final, concursante }: { final: { puntos: number; titulo: string }; concursante: string }) {
  return (
    <article className="ov-entra ov-panel px-12 py-12 text-center">
      <p className="ov-titulo ov-acento text-[72px]">{final.titulo}</p>
      <p className="mt-2 font-[Barlow_Condensed] text-[24px] font-bold uppercase tracking-[0.3em]">{concursante}</p>
      <p className="ov-titulo mt-4 text-[60px]">{fmt.format(final.puntos)} pts</p>
    </article>
  )
}

function Ranking({ lista }: { lista: Campeon[] }) {
  return (
    <article className="ov-entra ov-panel space-y-3 px-10 py-8">
      <h1 className="ov-titulo ov-acento text-center text-[56px]">Campeones</h1>
      <ol className="space-y-2 text-[26px]">
        {lista.map((c, i) => (
          <li key={`${c.nombre}-${c.cuando}`} className="flex items-baseline gap-5 border-b border-white/5 pb-1.5">
            <span className={`ov-titulo w-10 text-right text-[30px] ${i === 0 ? 'ov-acento' : 'ov-suave'}`}>{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{c.nombre}</span>
            <span className="ov-suave text-[20px]">{c.titulo}</span>
            <span className="ov-titulo w-40 text-right text-[32px]">{fmt.format(c.puntos)}</span>
          </li>
        ))}
      </ol>
    </article>
  )
}

function Escalera({ rondas, ronda }: { rondas: Peldano[]; ronda: number }) {
  return (
    <ol className="ov-panel space-y-0.5 px-4 py-3 text-[22px]">
      {[...rondas].reverse().map((r) => (
        <li
          key={r.ronda}
          className={`flex items-center gap-3 rounded px-3 ${r.ronda === ronda ? 'font-bold' : r.ronda < ronda ? 'opacity-40' : r.seguro ? 'ov-acento' : ''}`}
          style={r.ronda === ronda ? { background: 'var(--c-acento)', color: 'var(--c-panel-solido)' } : undefined}
        >
          <span className="w-7 text-right">{r.ronda}</span>
          <span className="ov-titulo flex-1 text-right text-[26px]">{fmt.format(r.puntos)}</span>
        </li>
      ))}
    </ol>
  )
}

export function OverlayYonkoncurso({ v }: { v: VistaYonkoPublica }) {
  const enPartida = v.fase === 'pregunta' || v.fase === 'resuelta'
  const enJuego = v.rondas[v.ronda - 1]?.puntos ?? 0
  return (
    <>
      <Caja id="comodines">{enPartida && !v.campeones && <Comodines v={v} />}</Caja>
      <Caja id="pregunta">
        {enPartida && !v.campeones && v.pregunta && (
          <div key={v.pregunta.texto} className="ov-entra">
            <Rondas rondas={v.rondas} ronda={v.ronda} />
            <Fila ronda={v.ronda} total={v.rondas.length} concursante={v.concursante} puntos={v.puntos} enJuego={enJuego} />
            <CajaPregunta texto={v.pregunta.texto}>
              <Respuestas v={v} />
            </CajaPregunta>
          </div>
        )}
      </Caja>
      <Caja id="voto">{enPartida && v.activo?.t === 'voto' ? <Voto v={v} /> : null}</Caja>
      <Caja id="llamada">{enPartida && v.activo?.t === 'llamada' ? <Llamada v={v} /> : null}</Caja>
      <Caja id="sacrificio">{enPartida && (v.activo?.t === 'sacrificio' || v.sacrificado) ? <Sacrificio v={v} /> : null}</Caja>
      <Caja id="ruleta">{enPartida && v.activo?.t === 'ruleta' ? <Ruleta resultado={v.activo.resultado} desde={v.activo.desde} /> : null}</Caja>
      <Caja id="explicacion">{v.info && (v.info.texto || v.info.imagen || v.info.video) ? <Explicacion info={v.info} /> : null}</Caja>
      <Caja id="final">{v.fase === 'fin' && v.final && !v.campeones ? <Final final={v.final} concursante={v.concursante} /> : null}</Caja>
      <Caja id="campeones">{v.campeones ? <Ranking lista={v.campeones} /> : null}</Caja>
      <Caja id="escalera">{enPartida ? <Escalera rondas={v.rondas} ronda={v.ronda} /> : null}</Caja>
      <Momento evento={v.evento} />
    </>
  )
}

export function OverlayQuizz({ v }: { v: VistaQuizzPublica }) {
  const enPartida = v.fase === 'pregunta' || v.fase === 'resuelta'
  const enJuego = v.rondas[v.ronda - 1]?.puntos ?? 0
  return (
    <>
      <Caja id="pregunta">
        {enPartida && !v.campeones && v.pregunta && (
          <div key={v.pregunta.texto} className="ov-entra">
            <Rondas rondas={v.rondas} ronda={v.ronda} />
            <Fila ronda={v.ronda} total={v.rondas.length} concursante={v.concursante} puntos={v.puntos} enJuego={enJuego} />
            <CajaPregunta texto={v.pregunta.texto}>
              {(v.respuesta || v.acierto !== null) && (
                <div className={`ov-respuesta justify-center ${v.acierto === true ? 'buena' : v.acierto === false ? 'mala' : ''}`}>
                  <span className="ov-respuesta-texto ov-sombra-texto text-[24px]">{v.respuesta ?? (v.acierto ? '¡Correcto!' : 'Incorrecto')}</span>
                </div>
              )}
            </CajaPregunta>
          </div>
        )}
      </Caja>
      <Caja id="explicacion">{v.info && (v.info.texto || v.info.imagen || v.info.video) ? <Explicacion info={v.info} /> : null}</Caja>
      <Caja id="final">{v.fase === 'fin' && v.final && !v.campeones ? <Final final={v.final} concursante={v.concursante} /> : null}</Caja>
      <Caja id="campeones">{v.campeones ? <Ranking lista={v.campeones} /> : null}</Caja>
      <Caja id="escalera">{enPartida ? <Escalera rondas={v.rondas} ronda={v.ronda} /> : null}</Caja>
      <Momento evento={v.evento} />
    </>
  )
}
