/** Adivina el opening en OBS, como el antiguo: «???» con ecualizador y, al resolver, la solución con su imagen. */
import { useEffect, useRef } from 'react'
import { ahoraNucleo } from '../comun/conexion'
import type { VistaOpeningPublica } from '../../shared/juegos/opening'
import { Imagen } from '../comun/Imagen'
import { Momento } from './Concurso'
import { Caja, fuente } from './diseno'
import { useDestello } from './Tops'

/** Si suena en OBS: un <audio> que sigue al núcleo (play, pausa, segundo y volumen). */
function Audio({ a }: { a: NonNullable<VistaOpeningPublica['audio']> }) {
  const ref = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.volume = a.volumen / 100
    if (!a.sonando) {
      el.pause()
      return
    }
    const seg = a.sonando.offset + Math.max(0, ahoraNucleo() - a.sonando.desde) / 1000
    if (Math.abs(el.currentTime - seg) > 0.6) el.currentTime = seg
    void el.play().catch(() => {})
  }, [a.sonando, a.volumen, a.clave])
  return <audio ref={ref} key={a.clave} src={fuente(a.src)} preload="auto" />
}

export function OverlayOpening({ v }: { v: VistaOpeningPublica }) {
  const destello = useDestello(v.fallo)
  return (
    <>
      {v.audio && <Audio a={v.audio} />}
      <Caja id="caja">
        {v.fase !== 'parado' ? (
          <div className="ov-panel ov-entra flex flex-col items-center gap-3 px-10 py-5 text-center" style={destello ? { borderColor: 'var(--c-fallo)', boxShadow: '0 0 30px var(--c-fallo)' } : undefined}>
            <p className="ov-etiqueta">Adivina el opening{v.chat && v.fase === 'jugando' ? ' · escribe en el chat' : ''}</p>
            {v.solucion ? (
              <div key="sol" className="ov-entra flex items-center gap-5">
                {v.solucion.imagen && <Imagen src={fuente(v.solucion.imagen)} alt="" className="h-[76px] w-[134px] shrink-0 rounded-lg border-2 text-3xl" />}
                <div className="min-w-0 text-left">
                  <p className="ov-titulo text-[40px] leading-none">{v.solucion.nombre}</p>
                  {v.solucion.sub && <p className="ov-suave mt-1 text-[18px]">{v.solucion.sub}</p>}
                  <p className="mt-2 font-[Barlow_Condensed] text-[18px] font-bold uppercase tracking-[0.15em]" style={{ color: v.como === 'acierto' ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
                    {v.como === 'acierto' ? `✓ ${v.ganador ? `¡Lo adivina ${v.ganador}!` : '¡Adivinado!'}` : 'Rendición'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex h-9 items-end gap-1" aria-hidden>
                  {[40, 100, 65, 90, 50].map((h, i) => (
                    <span key={i} className="ov-eq w-1.5 rounded-sm" style={{ height: `${h}%`, background: 'var(--c-acento)', animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
                <p className="ov-titulo text-[44px] tracking-[0.2em]">???</p>
              </div>
            )}
          </div>
        ) : null}
      </Caja>
      <Caja id="ranking">
        {v.ranking && v.ranking.length ? (
          <div className="ov-panel ov-entra space-y-1.5 px-5 py-4">
            <p className="ov-etiqueta mb-1">Ranking del chat</p>
            {v.ranking.map((r, i) => (
              <p key={r.nombre} className="flex items-baseline gap-3 font-[Barlow_Condensed] text-[24px] font-bold">
                <span className="ov-acento w-6">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{r.nombre}</span>
                <span>{r.n}</span>
              </p>
            ))}
          </div>
        ) : null}
      </Caja>
      <Momento evento={v.fallo} />
    </>
  )
}
