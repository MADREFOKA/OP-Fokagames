/** Overlays de El interrogatorio, Código secreto y La bomba. */
import type { VistaIntPublica } from '../../shared/juegos/interrogatorio'
import type { VistaCodigoPublica } from '../../shared/juegos/codigo'
import type { VistaBombaPublica } from '../../shared/juegos/bomba'
import { Imagen } from '../comun/Imagen'
import { Caja } from './diseno'
import { useDestello } from './Tops'
import { ETIQUETA_TIPO, ICONO_TIPO } from '../comun/tipos'

export function OverlayInterrogatorio({ v }: { v: VistaIntPublica }) {
  if (v.fase === 'lobby') return null
  return (
    <>
      <Caja id="turno">
        {v.fase === 'jugando' && v.turno !== null ? (
          <div key={v.turno} className="ov-panel ov-entra flex items-center justify-center gap-4 px-6 py-3">
            <span className="ov-etiqueta">Pregunta</span>
            <span className="ov-titulo ov-acento text-[44px]">{v.jugadores[v.turno]?.nombre}</span>
            {v.extra && <span className="font-[Barlow_Condensed] text-[22px] font-bold uppercase" style={{ color: 'var(--c-acierto)' }}>+ pregunta extra</span>}
          </div>
        ) : v.fase === 'fin' ? (
          <div className="ov-panel ov-revelar px-6 py-3 text-center">
            <span className="ov-titulo text-[44px]">Gana {[...v.jugadores].sort((a, b) => b.puntos - a.puntos)[0]?.nombre}</span>
          </div>
        ) : null}
      </Caja>
      <Caja id="jugadores">
        <div className="flex flex-wrap items-end justify-center gap-3">
          {v.jugadores.map((j, i) => (
            <div key={i} className="ov-escalon flex w-[190px] flex-col items-center gap-1.5" style={{ '--i': i } as React.CSSProperties}>
              <div className="ov-panel relative w-full p-0" style={v.turno === i ? { borderColor: 'var(--c-acento)' } : j.acertado ? { borderColor: 'var(--c-acierto)' } : undefined}>
                {v.turno === i && <span key={`t${v.turno}`} className="ov-anillo" aria-hidden />}
                <div className="overflow-hidden rounded-[inherit]">
                {j.personaje ? (
                  <div key={j.personaje.nombre} className="ov-girar">
                    <Imagen src={j.personaje.imagen} alt={j.personaje.nombre} className="aspect-[3/4] w-full text-6xl" />
                  </div>
                ) : (
                  <div className="ov-titulo grid aspect-[3/4] w-full place-items-center text-[80px] opacity-50">{j.elegido ? '?' : '…'}</div>
                )}
                </div>
                {j.personaje && <span className="absolute inset-x-0 bottom-0 line-clamp-2 rounded-b-[inherit] bg-black/65 px-2 py-1 text-center font-[Barlow_Condensed] text-[18px] leading-tight font-bold uppercase">{j.personaje.nombre}</span>}
                <span className="ov-titulo absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-black/60 text-[22px]">{j.puntos}</span>
              </div>
              <span className={`ov-sombra-texto max-w-full truncate font-[Barlow_Condensed] text-[24px] font-bold uppercase ${v.turno === i ? 'ov-acento' : ''}`}>{j.nombre}</span>
            </div>
          ))}
        </div>
      </Caja>
    </>
  )
}

const COLOR = { rojo: '#c8323f', azul: '#2f6fd0', neutral: '#cdbf9e', bomba: '#0b0b0b' } as const

export function OverlayCodigo({ v }: { v: VistaCodigoPublica }) {
  if (v.fase === 'lobby') return null
  return (
    <>
      <Caja id="marcador">
        <div className="flex h-full items-stretch gap-3">
          {(['rojo', 'azul'] as const).map((q) => (
            <div key={q} className="ov-panel flex flex-1 items-center gap-4 px-5" style={{ borderColor: v.turno === q && v.fase === 'jugando' ? COLOR[q] : undefined, boxShadow: v.ganador === q ? `0 0 30px ${COLOR[q]}` : undefined }}>
              <span className="size-5 rounded-full" style={{ background: COLOR[q] }} />
              <span className="ov-titulo min-w-0 flex-1 truncate text-[36px]">{v.nombres[q]}</span>
              <span className="ov-titulo text-[52px]">{v.quedan[q]}</span>
            </div>
          ))}
          <div className="ov-panel flex w-[380px] flex-col justify-center px-5 text-center">
            {v.ganador ? (
              <p className="ov-titulo ov-revelar text-[36px]">Gana {v.nombres[v.ganador]}{v.porBomba ? ' 💣' : ''}</p>
            ) : v.pista ? (
              <div key={v.pista.palabra + v.pista.numero} className="ov-entra">
                <p className="ov-etiqueta">Pista</p>
                <p className="ov-titulo ov-acento text-[40px] leading-none">
                  {v.pista.palabra}, {v.pista.numero || '∞'}
                </p>
              </div>
            ) : (
              <p className="ov-suave text-[22px]">{v.nombres[v.turno]} piensa la pista…</p>
            )}
          </div>
        </div>
      </Caja>
      <Caja id="tablero">
        <div className={`grid h-full grid-cols-5 grid-rows-5 gap-2 ${v.porBomba ? 'ov-sacudida' : ''}`}>
          {v.cartas.map((c, i) => (
            <div
              key={i}
              className={`ov-panel relative flex flex-col overflow-hidden p-0 ${v.ultimo?.i === i ? 'ov-girar' : ''}`}
              style={c.destapada && c.color ? { background: COLOR[c.color], borderColor: COLOR[c.color] } : undefined}
            >
              <Imagen src={c.imagen} alt={c.nombre} sinImagen={ICONO_TIPO[c.tipo]} className={`min-h-0 w-full flex-1 text-4xl ${c.destapada ? 'opacity-30' : ''}`} />
              {c.tipo !== 'personaje' && <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 text-[13px] font-bold uppercase tracking-wide">{ETIQUETA_TIPO[c.tipo]}</span>}
              <span className={`line-clamp-2 px-1.5 py-1 text-center font-[Barlow_Condensed] text-[18px] leading-[1.05] font-bold uppercase ${c.destapada && c.color === 'neutral' ? 'text-[#2b2418]' : ''}`}>{c.nombre}</span>
              {c.destapada && c.color === 'bomba' && <span className="absolute inset-0 grid place-items-center text-[64px]">💣</span>}
            </div>
          ))}
        </div>
      </Caja>
    </>
  )
}

export function OverlayBomba({ v }: { v: VistaBombaPublica }) {
  const destello = useDestello(v.fallo)
  if (v.fase === 'lobby') return null
  return (
    <>
      <Caja id="categoria">
        <div className={`ov-panel flex h-full items-center gap-6 px-8 ${v.fase === 'explotado' || v.fase === 'fin' ? 'ov-sacudida' : 'ov-entra'}`} style={destello ? { borderColor: 'var(--c-fallo)' } : undefined} key={`${v.ronda}-${v.fase}`}>
          <span className={`text-[84px] leading-none ${v.fase === 'jugando' ? 'ov-latido' : ''}`} aria-hidden>
            {v.fase === 'explotado' || v.fase === 'fin' ? '💥' : '💣'}
          </span>
          <div className="min-w-0">
            <p className="ov-etiqueta">{v.fase === 'fin' ? 'Fin' : `Ronda ${v.ronda}`}</p>
            <p className="ov-titulo text-[46px] leading-tight">{v.fase === 'fin' ? `¡Gana ${v.ganador ?? 'nadie'}!` : v.categoria}</p>
            <p className="ov-acento font-[Barlow_Condensed] text-[30px] font-bold">
              {v.fase === 'jugando' ? `La tiene ${v.tiene}` : v.fase === 'explotado' ? `¡Ha explotado a ${v.exploto}!` : ''}
            </p>
          </div>
        </div>
      </Caja>
      <Caja id="respuestas">
        {v.respuestas.length > 0 && v.fase !== 'fin' ? (
          <div className="ov-panel space-y-1 px-5 py-4">
            {[...v.respuestas].reverse().map((r, i) => (
              <p key={r.n} className={`flex items-baseline gap-2 font-[Barlow_Condensed] text-[22px] font-bold ${i === 0 ? 'ov-entra' : 'opacity-80'}`}>
                <span className="min-w-0 flex-1 truncate">{r.nombre}</span>
                <span className="ov-suave text-[16px]">{r.quien}</span>
              </p>
            ))}
          </div>
        ) : null}
      </Caja>
      <Caja id="jugadores">
        <div className="flex flex-wrap items-end justify-center gap-2.5">
          {v.jugadores.map((j, i) => (
            <div key={i} className={`ov-panel relative flex items-center gap-2 px-4 py-2.5 transition-opacity duration-500 ${j.vidas ? '' : 'opacity-35'}`} style={j.tiene ? { borderColor: 'var(--c-acento)', boxShadow: '0 0 20px var(--c-acento)' } : undefined}>
              {j.tiene && <span key={`b${v.tiene}${v.ronda}`} className="ov-anillo" aria-hidden />}
              {j.tiene && <span className="text-[26px]">💣</span>}
              <span className="ov-titulo text-[30px]">{j.nombre}</span>
              <span className="text-[22px]" style={{ color: 'var(--c-fallo)' }}>
                {'❤'.repeat(j.vidas)}
              </span>
            </div>
          ))}
        </div>
      </Caja>
    </>
  )
}
