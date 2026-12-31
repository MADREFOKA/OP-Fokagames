/** Overlays de los juegos con móviles: El impostor y Adivina el personaje. OBS solo ve lo público. */
import type { VistaImpostorPublica } from '../../shared/juegos/impostor'
import type { VistaAdivinaPublica } from '../../shared/juegos/adivina'
import { Imagen } from '../comun/Imagen'
import { Caja } from './diseno'

const acento = { background: 'var(--c-acento)', color: 'var(--c-panel-solido)', borderColor: 'var(--c-acento)' }

export function OverlayImpostor({ v }: { v: VistaImpostorPublica }) {
  if (v.fase === 'lobby') return null
  const nombre = (i: number | null) => (i === null ? '' : v.jugadores[i]?.nombre ?? '')
  return (
    <>
      <Caja id="estado">
        <div key={`${v.ronda}-${v.fase}`} className="ov-panel ov-entra flex items-center justify-center gap-6 px-8 py-4">
          <span className="ov-etiqueta">Ronda {v.ronda}</span>
          <p className="ov-titulo text-[44px]">
            {v.fase === 'ronda' ? (
              <>
                Empieza <span className="ov-acento">{nombre(v.habla)}</span>
              </>
            ) : v.fase === 'votar' ? (
              '¡A votar!'
            ) : v.ganan ? (
              'Fin de la partida'
            ) : (
              'Resultado'
            )}
          </p>
        </div>
      </Caja>
      <Caja id="jugadores">
        <div className="flex flex-wrap justify-center gap-2.5">
          {v.jugadores.map((j, i) => (
            <div
              key={i}
              className={`ov-panel ov-escalon relative flex items-center gap-2 px-5 py-3 transition-opacity duration-500 ${j.fuera ? 'opacity-40' : ''}`}
              style={{ '--i': i, ...(j.impostor ? { borderColor: 'var(--c-fallo)' } : v.habla === i ? { borderColor: 'var(--c-acento)' } : {}) } as unknown as React.CSSProperties}
            >
              {v.habla === i && v.fase === 'ronda' && <span key={`h${v.ronda}`} className="ov-anillo" aria-hidden />}
              <span className={`ov-titulo text-[30px] ${j.fuera ? 'line-through' : ''}`}>{j.nombre}</span>
              {j.votado && <span className="ov-letra size-8 text-[18px]" style={acento}>✓</span>}
              {j.impostor && <span className="font-[Barlow_Condensed] text-[20px] font-bold uppercase" style={{ color: 'var(--c-fallo)' }}>impostor</span>}
            </div>
          ))}
        </div>
      </Caja>
      <Caja id="resultado">
        {v.fase === 'resultado' && v.ultimo ? (
          <div key={v.ronda} className="ov-panel ov-revelar space-y-4 px-10 py-8 text-center">
            {v.ultimo.expulsado === null ? (
              <p className="ov-titulo text-[56px]">Empate: no sale nadie</p>
            ) : (
              <>
                <p className="ov-etiqueta">Sale</p>
                <p className="ov-titulo ov-acento text-[72px]">{nombre(v.ultimo.expulsado)}</p>
                <p className="ov-titulo text-[40px]" style={{ color: v.ultimo.eraImpostor ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
                  {v.ultimo.eraImpostor ? 'Era impostor' : 'Era inocente'}
                </p>
              </>
            )}
            {v.ganan && (
              <div className="space-y-3 pt-2">
                <p className="ov-titulo text-[60px]" style={{ color: v.ganan === 'inocentes' ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
                  Ganan los {v.ganan}
                </p>
                {v.secreto && (
                  <div className="flex items-center justify-center gap-4">
                    <Imagen src={v.secreto.imagen} alt={v.secreto.nombre} className="size-24 rounded-lg text-5xl" />
                    <p className="ov-titulo text-[40px]">{v.secreto.nombre}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </Caja>
    </>
  )
}

export function OverlayAdivina({ v }: { v: VistaAdivinaPublica }) {
  if (v.fase === 'lobby') return null
  const ganadores = [...v.jugadores].filter((j) => j.acertado !== null).sort((a, b) => a.acertado! - b.acertado!)
  return (
    <>
      <Caja id="jugadores">
        <div className="flex flex-wrap items-end justify-center gap-3">
          {v.jugadores.map((j, i) => (
            <div key={i} className="ov-escalon flex w-[200px] flex-col items-center gap-1.5" style={{ '--i': i } as React.CSSProperties}>
              <div className="ov-panel relative w-full p-0" style={v.turno === i ? { borderColor: 'var(--c-acento)' } : j.acertado !== null ? { borderColor: 'var(--c-acierto)' } : undefined}>
                {v.turno === i && <span key={`t${v.turno}`} className="ov-anillo" aria-hidden />}
                <div className="overflow-hidden rounded-[inherit]">
                  {j.personaje ? (
                    <div key={j.personaje.nombre} className="ov-girar">
                      <Imagen src={j.personaje.imagen} alt={j.personaje.nombre} className="aspect-[3/4] w-full text-6xl" />
                    </div>
                  ) : (
                    <div className="ov-titulo grid aspect-[3/4] w-full place-items-center text-[90px] opacity-50">?</div>
                  )}
                </div>
                {j.acertado !== null && (
                  <span className="ov-titulo ov-revelar absolute left-2 top-2 grid size-9 place-items-center rounded-full text-[22px]" style={{ background: 'var(--c-acierto)', color: '#fff' }}>
                    {j.acertado}º
                  </span>
                )}
                {j.personaje && (
                  <span className="absolute inset-x-0 bottom-0 line-clamp-2 rounded-b-[inherit] bg-black/65 px-2 py-1 text-center font-[Barlow_Condensed] text-[18px] leading-tight font-bold uppercase">{j.personaje.nombre}</span>
                )}
              </div>
              <span className={`ov-sombra-texto max-w-full truncate font-[Barlow_Condensed] text-[24px] font-bold uppercase tracking-wide ${v.turno === i ? 'ov-acento' : ''}`}>{j.nombre}</span>
            </div>
          ))}
        </div>
      </Caja>
      <Caja id="fin">
        {v.fase === 'fin' && ganadores.length ? (
          <div className="ov-panel ov-revelar space-y-3 px-10 py-8 text-center">
            <p className="ov-etiqueta">Orden de aciertos</p>
            {ganadores.map((j) => (
              <p key={j.nombre} className="ov-titulo text-[44px]">
                <span className="ov-acento">{j.acertado}º</span> {j.nombre}
              </p>
            ))}
          </div>
        ) : null}
      </Caja>
    </>
  )
}
