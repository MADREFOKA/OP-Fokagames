/** Paneles de los juegos con móviles: El impostor y Adivina el personaje. */
import { MAX_IMPOSTOR, MIN_IMPOSTOR, type VistaImpostorControl } from '../../shared/juegos/impostor'
import { MIN_ADIVINA, type VistaAdivinaControl } from '../../shared/juegos/adivina'
import type { VistaControl } from '../../shared/protocolo'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { Sala } from './Sala'
import { PresentadorJuega } from './PresentadorJuega'

const opcion = (activo: boolean) => `boton opcion ${activo ? 'boton-principal' : ''}`

const DIFICULTADES = [
  [2, 'Muy conocidos'],
  [3, 'Conocidos'],
  [5, 'Todos'],
] as const

export function PanelImpostor({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.impostor as VistaImpostorControl | undefined
  const a = (x: unknown) => enviar('impostor', x)
  if (!e) return null
  const fin = e.fase === 'resultado' && !!e.ganan
  const nombre = (i: number | null) => (i === null ? '' : e.jugadores[i]?.nombre ?? '')
  const puedeConfig = e.fase === 'lobby' || fin
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-bold">Impostor</h2>
          <span className="text-sm text-niebla">
            {e.fase === 'lobby' ? `${e.conectados} móviles conectados (de ${MIN_IMPOSTOR} a ${MAX_IMPOSTOR})` : `Partida ${e.partida} · ronda ${e.ronda}`}
          </span>
          {e.fase !== 'lobby' && (
            <button className="boton ml-auto" onClick={() => confirm('¿Terminar esta partida y volver a la espera?') && a({ t: 'lobby' })}>
              Terminar partida
            </button>
          )}
        </div>

        {puedeConfig && (
          <div className="grid gap-4 md:grid-cols-3">
            <fieldset className="space-y-2">
              <legend className="etiqueta">Impostores</legend>
              <div className="flex gap-2">
                {([1, 2] as const).map((n) => (
                  <button key={n} className={opcion(e.config.impostores === n)} disabled={n > e.maxImpostores} onClick={() => a({ t: 'config', config: { impostores: n } })}>
                    {n}
                  </button>
                ))}
              </div>
              {e.maxImpostores < 2 && <p className="text-xs text-niebla">2 impostores con 6 jugadores o más.</p>}
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="etiqueta">El impostor recibe</legend>
              <div className="flex flex-wrap gap-2">
                <button className={opcion(e.config.tipo === 'pista')} onClick={() => a({ t: 'config', config: { tipo: 'pista' } })}>
                  Una pista
                </button>
                <button className={opcion(e.config.tipo === 'parecido')} onClick={() => a({ t: 'config', config: { tipo: 'parecido' } })}>
                  Un parecido
                </button>
              </div>
              <p className="text-xs text-niebla">{e.config.tipo === 'pista' ? 'Sabe que es el impostor.' : 'Recibe otro personaje y no sabe que es el impostor.'}</p>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="etiqueta">Personajes</legend>
              <div className="flex flex-wrap gap-2">
                {DIFICULTADES.map(([d, t]) => (
                  <button key={d} className={opcion(e.config.dificultad === d)} onClick={() => a({ t: 'config', config: { dificultad: d } })}>
                    {t}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {e.fase === 'lobby' && (
            <button className="boton boton-principal" disabled={e.conectados < MIN_IMPOSTOR} onClick={() => a({ t: 'empezar' })}>
              Repartir cartas
            </button>
          )}
          {e.fase === 'ronda' && (
            <button className="boton boton-principal" onClick={() => a({ t: 'votar' })}>
              Abrir votación
            </button>
          )}
          {e.fase === 'votar' && (
            <button className="boton boton-principal" onClick={() => a({ t: 'recuento' })}>
              Cerrar votación ({e.votado.filter(Boolean).length} votos)
            </button>
          )}
          {e.fase === 'resultado' && !e.ganan && (
            <button className="boton boton-principal" onClick={() => a({ t: 'siguiente' })}>
              Siguiente ronda
            </button>
          )}
          {fin && (
            <button className="boton boton-principal" disabled={e.conectados < MIN_IMPOSTOR} onClick={() => a({ t: 'otra' })}>
              Otra partida
            </button>
          )}
          <div className="ml-auto">
            <PresentadorJuega si={!e.verCartas} onCambio={(si) => a({ t: 'verCartas', ver: !si })} texto="no ves las cartas ni el personaje hasta el final" />
          </div>
        </div>

        {e.fase !== 'lobby' && (
          <>
            {e.fase === 'ronda' && <p className="text-lg">Empieza a hablar <strong className="text-berry">{nombre(e.habla)}</strong>.</p>}
            {e.fase === 'resultado' && e.ultimo && (
              <p className="text-lg">
                {e.ultimo.expulsado === null ? 'Empate: no sale nadie.' : `Sale ${nombre(e.ultimo.expulsado)}: ${e.ultimo.eraImpostor ? 'era impostor' : 'era inocente'}.`}
                {e.ganan && <strong className="ml-2 text-berry">Ganan los {e.ganan}.</strong>}
              </p>
            )}
            <ul className="grid gap-2 sm:grid-cols-2">
              {e.jugadores.map((j, i) => {
                const c = e.cartas[i]
                return (
                  <li key={j.id} className={`flex items-center gap-3 rounded-xl bg-white/4 p-2 ${e.expulsados.includes(i) ? 'opacity-40' : ''}`}>
                    {c?.personaje ? <Imagen src={c.personaje.imagen} alt="" className="size-10 shrink-0 rounded text-lg" /> : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{j.nombre}</span>
                      {c && <span className={`line-clamp-2 break-words leading-tight text-sm ${c.impostor ? 'text-red-300' : 'text-niebla'}`}>{c.impostor ? `Impostor · ${c.pista ?? c.personaje?.nombre}` : c.personaje?.nombre}</span>}
                    </span>
                    {e.fase === 'votar' && <span className="text-sm text-niebla">{e.votado[i] ? 'ha votado' : '…'}</span>}
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <p className="text-sm text-niebla">Cada jugador ve su carta en el móvil manteniéndola pulsada. OBS solo enseña la ronda, quién habla, los votos (no a quién) y el resultado.</p>
      </section>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}

export function PanelAdivina({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.adivina as VistaAdivinaControl | undefined
  const a = (x: unknown) => enviar('adivina', x)
  if (!e) return null
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-bold">Adivina el personaje</h2>
          <span className="text-sm text-niebla">
            {e.fase === 'lobby' ? `${e.conectados} móviles conectados (mínimo ${MIN_ADIVINA})` : `${e.jugadores.filter((j) => j.acertado !== null).length} de ${e.jugadores.length} acertados`}
          </span>
          {e.fase !== 'lobby' && (
            <button className="boton ml-auto" onClick={() => confirm('¿Terminar y volver a la espera?') && a({ t: 'lobby' })}>
              Nueva partida
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="etiqueta mr-1">Personajes</span>
          {DIFICULTADES.map(([d, t]) => (
            <button key={d} className={opcion(e.dificultad === d)} disabled={e.fase === 'jugando'} onClick={() => a({ t: 'dificultad', dificultad: d })}>
              {t}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm text-niebla">
            <input type="checkbox" checked={e.verPersonajes} onChange={(x) => a({ t: 'verPersonajes', ver: x.target.checked })} />
            OBS enseña los personajes
          </label>
          <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves ningún personaje hasta que se acierta" />
        </div>
        <div className="flex flex-wrap gap-2">
          {e.fase !== 'jugando' && (
            <button className="boton boton-principal" disabled={e.conectados < MIN_ADIVINA} onClick={() => a({ t: 'empezar' })}>
              {e.fase === 'fin' ? 'Repartir otra vez' : 'Repartir personajes'}
            </button>
          )}
          {e.fase === 'jugando' && (
            <>
              <button className="boton boton-principal" onClick={() => a({ t: 'siguienteTurno' })}>
                Siguiente turno
              </button>
              <button className="boton" onClick={() => a({ t: 'terminar' })}>
                Terminar
              </button>
            </>
          )}
        </div>
        {e.fase !== 'lobby' && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {e.jugadores.map((j, i) => (
              <li key={j.id} className={`flex items-center gap-3 rounded-xl p-2 ${e.turno === i ? 'bg-berry/15 ring-1 ring-berry' : 'bg-white/4'}`}>
                <Imagen src={j.personaje.imagen} alt="" className="size-12 shrink-0 rounded text-lg" />
                <button className="min-w-0 flex-1 text-left" onClick={() => a({ t: 'turno', i })} title="Darle el turno">
                  <span className="block truncate font-semibold">{j.nombre}</span>
                  <span className="line-clamp-2 break-words leading-tight text-sm text-niebla">{j.personaje.nombre}</span>
                </button>
                {j.acertado !== null ? (
                  <button className="boton min-h-8 px-2 text-sm" onClick={() => a({ t: 'acertado', i, si: false })} title="Deshacer">
                    {j.acertado}º ✓
                  </button>
                ) : (
                  <>
                    <button className="boton min-h-8 px-2 text-sm" onClick={() => a({ t: 'acertado', i, si: true })}>
                      Acertado
                    </button>
                    <button className="boton min-h-8 px-2 text-sm" onClick={() => confirm(`¿Otro personaje para ${j.nombre}?`) && a({ t: 'otro', i })} title="Cambiar el personaje">
                      ↻
                    </button>
                  </>
                )}
                <button className="boton min-h-8 px-2 text-sm" onClick={() => confirm(`¿Quitar a ${j.nombre} de la partida?`) && a({ t: 'quitar', i })} title="Quitar de la partida" aria-label={`Quitar a ${j.nombre}`}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {e.fuera.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-filo p-3 text-sm">
            <span className="text-niebla">En la sala pero fuera de la partida:</span>
            {e.fuera.map((j) => (
              <button key={j.id} className="boton min-h-8 px-2.5 text-sm" onClick={() => a({ t: 'anadir', id: j.id })}>
                Añadir a {j.nombre}
              </button>
            ))}
            <span className="text-xs text-niebla">(también pueden unirse ellos desde el móvil)</span>
          </div>
        )}
        <p className="text-sm text-niebla">
          Cada móvil enseña los personajes de los demás, nunca el suyo. Desde el móvil se pueden ocultar los ya acertados y pulsar «¡He acertado el mío!».
        </p>
      </section>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
