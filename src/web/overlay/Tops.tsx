/** Overlays del Top 8 a ciegas y del Top libre, con el estilo de los antiguos. */
import { useEffect, useRef, useState } from 'react'
import type { VistaTop8Publica, VistaTopLibrePublica } from '../../shared/juegos/tops'
import { Imagen } from '../comun/Imagen'
import { Momento } from './Concurso'
import { Caja } from './diseno'

export function OverlayTop8({ v }: { v: VistaTop8Publica }) {
  return (
    <>
      <Caja id="titulo">{v.titulo && (v.actual || v.salidos) ? <p className="ov-titulo ov-acento ov-sombra-texto ov-entra text-center text-[64px] tracking-[0.08em]">{v.titulo}</p> : null}</Caja>
      <Caja id="actual">
        {v.actual ? (
          <article key={v.actual.n} className="ov-entra ov-panel overflow-hidden">
            <Imagen src={v.actual.imagen} alt={v.actual.nombre} className="aspect-[4/5] w-full text-[160px]" />
            <div className="flex items-center gap-4 px-6 py-4">
              <span className="ov-letra size-14 text-[32px]" style={{ background: 'var(--c-acento)', color: 'var(--c-panel-solido)', borderColor: 'var(--c-acento)' }}>
                {v.actual.n}
              </span>
              <p className="ov-titulo min-w-0 flex-1 line-clamp-2 break-words text-[48px] leading-[0.95]">{v.actual.nombre}</p>
            </div>
          </article>
        ) : null}
      </Caja>
      <Caja id="salidos">
        {v.salidos ? (
          <div className="flex justify-center gap-2.5">
            {v.salidos.map((x, i) => (
              <div key={`${i}-${x.nombre}`} className="ov-entra flex w-[190px] flex-col items-center gap-1.5">
                <div className="ov-panel relative w-full overflow-hidden p-0">
                  <Imagen src={x.imagen} alt={x.nombre} className="aspect-[3/4] w-full text-6xl" />
                  <span className="ov-titulo absolute left-2 top-2 grid size-8 place-items-center rounded-full text-[22px]" style={{ background: 'var(--c-acento)', color: 'var(--c-panel-solido)' }}>
                    {i + 1}
                  </span>
                </div>
                <span className="ov-sombra-texto max-w-full line-clamp-2 break-words leading-tight font-[Barlow_Condensed] text-[18px] font-bold uppercase tracking-wide">{x.nombre}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Caja>
    </>
  )
}

/** Destello rojo al marcar fallo (como el antiguo). */
export function useDestello(fallo: { n: number } | null) {
  const visto = useRef<number | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!fallo) return
    if (visto.current === null) {
      visto.current = fallo.n
      return
    }
    if (fallo.n === visto.current) return
    visto.current = fallo.n
    setOn(true)
    const t = setTimeout(() => setOn(false), 500)
    return () => clearTimeout(t)
  }, [fallo])
  return on
}

export function OverlayTopLibre({ v }: { v: VistaTopLibrePublica }) {
  const destello = useDestello(v.fallo)
  return (
    <>
      <Caja id="ranking">
        {v.puestos ? (
          <section className="ov-entra space-y-2" style={destello ? { filter: 'drop-shadow(0 0 24px var(--c-fallo))' } : undefined}>
            {v.titulo && <p className="ov-titulo ov-acento ov-sombra-texto mb-3 text-center text-[52px] tracking-[0.08em]">{v.titulo}</p>}
            {v.puestos.map((p) => (
              <div
                key={p.n}
                className="ov-panel flex items-center gap-4 px-5 py-2 transition-[opacity,transform] duration-500"
                style={p.nombre ? { borderColor: 'var(--c-borde)' } : { opacity: 0.75 }}
              >
                <span className="ov-titulo ov-acento w-12 text-center text-[34px]">#{p.n}</span>
                {p.imagen ? <Imagen src={p.imagen} alt="" className="h-14 w-20 shrink-0 rounded text-2xl" /> : <span className="h-14 w-20 shrink-0" />}
                <span className={`min-w-0 flex-1 truncate font-[Barlow_Condensed] text-[30px] font-bold tracking-wide ${p.nombre ? '' : 'ov-suave'}`}>{p.nombre ?? '???'}</span>
              </div>
            ))}
          </section>
        ) : null}
      </Caja>
      <Momento evento={v.fallo} />
    </>
  )
}
