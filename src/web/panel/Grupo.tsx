/** Paneles de El interrogatorio, Código secreto y La bomba. */
import { useState } from 'react'
import { MIN_INTERROGATORIO, type VistaIntControl } from '../../shared/juegos/interrogatorio'
import { TIPOS_CARTA, type Equipo, type TipoCarta, type VistaCodigoControl } from '../../shared/juegos/codigo'
import { CartaCodigo } from '../comun/CartaCodigo'
import type { VistaBombaControl } from '../../shared/juegos/bomba'
import type { VistaControl } from '../../shared/protocolo'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { PresentadorJuega } from './PresentadorJuega'
import { Sala } from './Sala'

const opcion = (activo: boolean) => `boton opcion ${activo ? 'boton-principal' : ''}`

function ComoSeJuega({ children }: { children: React.ReactNode }) {
  return (
    <details className="solo-completo rounded-lg border border-filo px-4 py-3 text-sm text-niebla">
      <summary className="cursor-pointer font-semibold text-papel">Cómo se juega</summary>
      <div className="mt-2 space-y-1.5">{children}</div>
    </details>
  )
}

/* ───────────── El interrogatorio ───────────── */

export function PanelInterrogatorio({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.interrogatorio as VistaIntControl | undefined
  const a = (x: unknown) => enviar('interrogatorio', x)
  if (!e) return null
  const eligiendo = e.jugadores.filter((j) => !j.personaje).length
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Adivina Battle Royale</h2>
          <span className="text-sm text-niebla">
            {e.fase === 'lobby' ? `${e.conectados} móviles conectados (mínimo ${MIN_INTERROGATORIO})` : eligiendo ? `${eligiendo} eligiendo personaje` : `${e.aciertos} acertados`}
          </span>
          <div className="ml-auto flex gap-2">
            {e.fase !== 'jugando' ? (
              <button className="boton boton-principal" disabled={e.conectados < MIN_INTERROGATORIO} onClick={() => a({ t: 'empezar' })}>
                {e.fase === 'fin' ? 'Otra partida' : 'Empezar'}
              </button>
            ) : (
              <>
                <button className="boton boton-principal" onClick={() => a({ t: 'siguienteTurno' })}>
                  Siguiente turno
                </button>
                <button className="boton" onClick={() => a({ t: 'extra', si: !e.extra })}>
                  {e.extra ? 'Quitar pregunta extra' : 'Dar pregunta extra'}
                </button>
                <button className="boton" onClick={() => confirm('¿Terminar la partida?') && a({ t: 'terminar' })}>
                  Terminar
                </button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 text-niebla">
            <input type="checkbox" checked={e.verPersonajes} onChange={(x) => a({ t: 'verPersonajes', ver: x.target.checked })} />
            OBS enseña los personajes
          </label>
          <div className="ml-auto">
            <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves los personajes elegidos" />
          </div>
        </div>
        {e.fase !== 'lobby' && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {e.jugadores.map((j, i) => (
              <li key={j.id} className={`flex items-center gap-3 rounded-lg p-2 ${e.turno === i ? 'bg-sombrero/10 ring-1 ring-sombrero' : 'bg-white/4'}`}>
                <Imagen src={j.personaje?.imagen ?? null} alt="" className="size-11 shrink-0 rounded text-lg" />
                <button className="min-w-0 flex-1 text-left" onClick={() => a({ t: 'turno', i })} title="Darle el turno">
                  <span className="block truncate font-semibold">
                    {j.nombre} <span className="text-sm font-normal text-niebla">· {j.puntos} {j.puntos === 1 ? 'punto' : 'puntos'}</span>
                  </span>
                  <span className="block truncate text-sm text-niebla">
                    {j.personaje?.nombre ?? 'eligiendo…'}
                    {j.acertadoPor && <span className="text-acierto"> · acertado por {e.jugadores.find((x) => x.id === j.acertadoPor)?.nombre}</span>}
                  </span>
                </button>
                {j.acertadoPor ? (
                  <button className="boton min-h-8 px-2 text-sm" onClick={() => a({ t: 'acertado', i, por: null })} title="Deshacer">
                    ✓
                  </button>
                ) : (
                  j.personaje && (
                    <select className="campo w-28 py-1 text-sm" value="" onChange={(x) => x.target.value && a({ t: 'acertado', i, por: x.target.value })} aria-label={`Quién acierta a ${j.nombre}`}>
                      <option value="">Acertado por…</option>
                      {e.jugadores
                        .filter((x) => x.id !== j.id)
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nombre}
                          </option>
                        ))}
                    </select>
                  )
                )}
                <button className="boton min-h-8 px-2 text-sm" onClick={() => confirm(`¿Quitar a ${j.nombre}?`) && a({ t: 'quitar', i })} aria-label={`Quitar a ${j.nombre}`}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {e.fuera.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-filo p-3 text-sm">
            <span className="text-niebla">Fuera de la partida:</span>
            {e.fuera.map((j) => (
              <button key={j.id} className="boton min-h-8 px-2.5 text-sm" onClick={() => a({ t: 'anadir', id: j.id })}>
                Añadir a {j.nombre}
              </button>
            ))}
          </div>
        )}
      </section>
      <ComoSeJuega>
        <p>Cada jugador elige en su móvil el personaje que los demás tienen que adivinar. Ve el suyo y los de los demás tapados.</p>
        <p>Por turnos, quien pregunta hace una pregunta de sí o no a todos y apunta en su móvil qué responde cada uno. La app no responde nada: si alguien se equivoca, es parte del juego.</p>
        <p>Si acierta un personaje, o si todos responden lo mismo, puede hacer una pregunta más. Cuando te aciertan el tuyo, lo marcas tú en tu móvil: se destapa y el que acertó suma un punto.</p>
      </ComoSeJuega>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}

/* ───────────── Código secreto ───────────── */

const FONDO = { rojo: 'bg-[#c8323f] text-white', azul: 'bg-[#2f6fd0] text-white', neutral: 'bg-[#cdbf9e] text-[#2b2418]', bomba: 'bg-black text-white' } as const

export function PanelCodigo({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.codigo as VistaCodigoControl | undefined
  const a = (x: unknown) => enviar('codigo', x)
  const [palabra, setPalabra] = useState('')
  const [numero, setNumero] = useState(1)
  if (!e) return null
  const fin = e.fase === 'fin'
  const capitan = (q: Equipo) => e.sala.find((j) => j.id === e.capitanes[q])?.nombre
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Código secreto</h2>
          {e.fase !== 'lobby' && (
            <span className="text-sm text-niebla">
              Quedan: {e.nombres.rojo} {e.quedan.rojo} · {e.nombres.azul} {e.quedan.azul}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            {e.fase === 'jugando' ? (
              <button className="boton" onClick={() => confirm('¿Terminar y volver a preparar los equipos?') && a({ t: 'lobby' })}>
                Volver a los equipos
              </button>
            ) : (
              <button className="boton boton-principal" onClick={() => a({ t: 'empezar' })}>
                {fin ? 'Otra partida' : 'Repartir el tablero'}
              </button>
            )}
          </div>
        </div>
        <div className={`flex flex-wrap items-center gap-3 ${e.fase === 'jugando' ? 'solo-completo' : ''}`}>
          <span className="etiqueta">Personajes</span>
          {([
            [1, 'Muy conocidos'],
            [2, 'Conocidos'],
            [3, 'Medios'],
            [5, 'Todos'],
          ] as const).map(([d, t]) => (
            <button key={d} className={opcion(e.dificultad === d)} onClick={() => a({ t: 'dificultad', d })}>
              {t}
            </button>
          ))}
          <div className="ml-auto">
            <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves los colores de las cartas" />
          </div>
        </div>
        <div className={`flex flex-wrap items-center gap-2 ${e.fase === 'jugando' ? 'solo-completo' : ''}`}>
          <span className="etiqueta mr-1">En el tablero</span>
          {e.fase === 'jugando' ? (
            <span className="text-sm">{(e.tipos ?? ['personaje']).map((t) => TIPOS_CARTA[t]).join(', ')}</span>
          ) : (Object.keys(TIPOS_CARTA) as TipoCarta[]).map((t) => {
            const tipos = e.tipos ?? ['personaje']
            const on = tipos.includes(t)
            return (
              <button
                key={t}
                className={opcion(on)}
                aria-pressed={on}
                disabled={on && tipos.length === 1}
                onClick={() => a({ t: 'tipos', tipos: on ? tipos.filter((x) => x !== t) : [...tipos, t] })}
              >
                {TIPOS_CARTA[t]}
              </button>
            )
          })}
          {e.fase !== 'jugando' && <span className="text-xs text-niebla">Se mezclan a partes iguales. «Personajes» usa lo conocidos que elijas.</span>}
        </div>
        <div className={`flex flex-wrap items-center gap-2 ${e.fase === 'jugando' ? 'solo-completo' : ''}`}>
          <span className="etiqueta mr-1">Bombas</span>
          {e.fase === 'jugando' ? (
            <span className="text-sm">{e.bombas ?? 1}</span>
          ) : (
            <>
              {[1, 2, 3].map((n) => (
                <button key={n} className={opcion((e.bombas ?? 1) === n)} onClick={() => a({ t: 'bombas', n })}>
                  {n}
                </button>
              ))}
              <span className="text-xs text-niebla">Salen de las neutrales: tocar una neutral solo acaba el turno; tocar una bomba hace perder la partida.</span>
            </>
          )}
        </div>

        {/* Equipos */}
        <div className="grid gap-3 md:grid-cols-2">
          {(['rojo', 'azul'] as Equipo[]).map((q) => (
            <div key={q} className={`rounded-lg border p-3 ${e.fase === 'jugando' && e.turno === q ? 'border-papel' : 'border-filo'}`}>
              <div className={`mb-2 flex items-center gap-2 rounded px-2 py-1 ${FONDO[q]}`}>
                <input
                  className="min-w-0 flex-1 bg-transparent font-bold outline-none"
                  defaultValue={e.nombres[q]}
                  onBlur={(x) => x.target.value.trim() && x.target.value !== e.nombres[q] && a({ t: 'nombres', [q]: x.target.value })}
                  aria-label={`Nombre del equipo ${q}`}
                />
                {e.fase === 'jugando' && e.turno === q && <span className="text-xs font-bold">TURNO</span>}
              </div>
              <p className="text-sm text-niebla">Capitán: {capitan(q) ?? 'sin elegir'}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {e.sala
                  .filter((j) => j.equipo === q)
                  .map((j) => (
                    <li key={j.id}>
                      <button
                        className={`rounded-md border px-2 py-0.5 text-sm ${e.capitanes[q] === j.id ? 'border-berry text-berry' : 'border-filo'}`}
                        onClick={() => a({ t: 'capitan', equipo: q, id: e.capitanes[q] === j.id ? null : j.id })}
                        title="Hacer capitán"
                      >
                        {j.nombre}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
        {e.sala.some((j) => !j.equipo) && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-niebla">Sin equipo:</span>
            {e.sala
              .filter((j) => !j.equipo)
              .map((j) => (
                <span key={j.id} className="flex items-center gap-1 rounded-md border border-filo px-2 py-0.5">
                  {j.nombre}
                  <button className="text-[#e25563]" onClick={() => a({ t: 'equipo', id: j.id, equipo: 'rojo' })} aria-label={`${j.nombre} al equipo rojo`}>
                    ●
                  </button>
                  <button className="text-[#5a92e8]" onClick={() => a({ t: 'equipo', id: j.id, equipo: 'azul' })} aria-label={`${j.nombre} al equipo azul`}>
                    ●
                  </button>
                </span>
              ))}
          </div>
        )}

        {e.fase !== 'lobby' && (
          <>
            {e.fase === 'jugando' && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white/4 p-3">
                {e.pista ? (
                  <>
                    <span>
                      Pista de {e.nombres[e.pista.equipo]}: <strong className="text-berry">{e.pista.palabra}, {e.pista.numero || '∞'}</strong>
                    </span>
                    <button className="boton ml-auto" onClick={() => a({ t: 'pasar' })}>
                      Pasar el turno
                    </button>
                  </>
                ) : (
                  <form
                    className="flex flex-1 flex-wrap items-center gap-2"
                    onSubmit={(x) => {
                      x.preventDefault()
                      if (!palabra.trim()) return
                      a({ t: 'pista', palabra, numero })
                      setPalabra('')
                    }}
                  >
                    <span className="text-sm text-niebla">Pista de {e.nombres[e.turno]} (si el capitán la dice en voz alta):</span>
                    <input className="campo w-44" value={palabra} placeholder="Palabra" onChange={(x) => setPalabra(x.target.value)} />
                    <select className="campo w-20" value={numero} onChange={(x) => setNumero(Number(x.target.value))}>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
                        <option key={n} value={n}>
                          {n || '∞'}
                        </option>
                      ))}
                    </select>
                    <button className="boton boton-principal">Poner pista</button>
                  </form>
                )}
              </div>
            )}
            {fin && e.ganador && (
              <p className="font-display text-2xl font-bold">
                Gana {e.nombres[e.ganador]}
                {e.porBomba && <span className="text-base font-normal text-niebla"> (el otro equipo tocó la bomba)</span>}
              </p>
            )}
            <div className="grid grid-cols-5 gap-1.5">
              {e.cartas.map((c, i) => (
                <CartaCodigo
                  key={i}
                  grande
                  c={{ ...c, color: c.oculto ? null : c.color }}
                  puedo={!c.destapada && !fin && !!e.pista}
                  onTocar={() => confirm(`¿Tocar a ${c.nombre}?`) && a({ t: 'tocar', i })}
                />
              ))}
            </div>
          </>
        )}
      </section>
      <ComoSeJuega>
        <p>Cada jugador elige equipo en su móvil y uno de cada equipo se hace capitán. El capitán ve de qué color es cada personaje: 9 del equipo que empieza, 8 del otro, 7 neutrales y 1 bomba (o hasta 3 bombas, quitándolas de las neutrales).</p>
        <p>El capitán da una pista de una palabra y un número («Espadas, 2»). Su equipo toca personajes en el móvil: si es de su color, sigue (hasta el número + 1); si es neutral o del rival, se acaba el turno; si es la bomba, pierde.</p>
        <p>Sin móviles también se juega: pon la pista y toca las cartas desde aquí.</p>
      </ComoSeJuega>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}

/* ───────────── La bomba ───────────── */

export function PanelBomba({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.bomba as VistaBombaControl | undefined
  const a = (x: unknown) => enviar('bomba', x)
  const [t, setT] = useState('')
  const [ver, setVer] = useState(false)
  if (!e) return null
  const tiene = e.jugadores[e.tiene]
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">La bomba</h2>
          {e.ronda > 0 && <span className="text-sm text-niebla">Ronda {e.ronda}</span>}
          <div className="ml-auto flex gap-2">
            {e.fase === 'lobby' || e.fase === 'fin' ? (
              <button className="boton boton-principal" onClick={() => a({ t: 'empezar' })}>
                {e.fase === 'fin' ? 'Otra partida' : 'Empezar'}
              </button>
            ) : e.fase === 'explotado' ? (
              <button className="boton boton-principal" onClick={() => a({ t: 'ronda' })}>
                Siguiente ronda
              </button>
            ) : (
              <button className="boton" onClick={() => a({ t: 'otraCategoria' })}>
                Otra categoría
              </button>
            )}
            {e.fase !== 'lobby' && (
              <button className="boton" onClick={() => confirm('¿Terminar la partida?') && a({ t: 'lobby' })}>
                Terminar
              </button>
            )}
          </div>
        </div>
        {(e.fase === 'lobby' || e.fase === 'fin') && (
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1">
              <span className="etiqueta">Vidas</span>
              <input className="campo w-20" type="number" min={1} max={5} value={e.vidas} onChange={(x) => a({ t: 'config', vidas: Number(x.target.value) })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="etiqueta">Explota entre (s)</span>
              <span className="flex items-center gap-1">
                <input className="campo w-20" type="number" min={5} max={120} value={e.segundos[0]} onChange={(x) => a({ t: 'config', segundos: [Number(x.target.value), e.segundos[1]] })} />y
                <input className="campo w-20" type="number" min={5} max={180} value={e.segundos[1]} onChange={(x) => a({ t: 'config', segundos: [e.segundos[0], Number(x.target.value)] })} />
              </span>
            </label>
            <div className="flex gap-2">
              <button className={opcion(e.facil)} onClick={() => a({ t: 'config', facil: true })}>
                Categorías fáciles
              </button>
              <button className={opcion(!e.facil)} onClick={() => a({ t: 'config', facil: false })}>
                Más difíciles
              </button>
            </div>
          </div>
        )}
        {e.categoria && e.fase !== 'lobby' && (
          <div className="space-y-3 rounded-lg bg-white/4 p-4">
            <p className="font-display text-2xl font-bold">{e.categoria.texto}</p>
            <p className="text-sm text-niebla">
              {e.posibles} personajes valen
              <button className="ml-2 underline" onClick={() => setVer((x) => !x)}>
                {ver ? 'ocultar ejemplos' : 'ver ejemplos'}
              </button>
              {ver && <span className="block text-papel">{e.ejemplos.join(', ')}…</span>}
            </p>
            {e.fase === 'jugando' && tiene && (
              <>
                <p className="text-lg">
                  💣 La tiene <strong className="text-berry">{tiene.nombre}</strong>
                </p>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(x) => {
                    x.preventDefault()
                    if (!t.trim()) return
                    a({ t: 'responder', texto: t })
                    setT('')
                  }}
                >
                  <input className="campo w-64" value={t} placeholder={`Lo que dice ${tiene.nombre}…`} onChange={(x) => setT(x.target.value)} />
                  <button className="boton boton-principal">Comprobar</button>
                  <button
                    type="button"
                    className="boton"
                    onClick={() => {
                      a({ t: 'vale', texto: t })
                      setT('')
                    }}
                    title="Darla por buena aunque la app no la reconozca"
                  >
                    Vale (a mano)
                  </button>
                </form>
                {e.fallo && <p className="text-sm text-fallo">{e.fallo.texto}</p>}
              </>
            )}
            {e.fase === 'explotado' && e.exploto !== null && <p className="text-lg">💥 Ha explotado a {e.jugadores[e.exploto]?.nombre}.</p>}
            {e.respuestas.length > 0 && <p className="text-sm text-niebla">Han dicho: {e.respuestas.map((r) => r.nombre).join(', ')}</p>}
          </div>
        )}
        {e.fase === 'fin' && <p className="font-display text-2xl font-bold">Gana {e.jugadores.find((j) => j.vidas > 0)?.nombre ?? 'nadie'}</p>}
        {e.jugadores.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {e.jugadores.map((j, i) => (
              <li key={j.id} className={`flex items-center gap-2 rounded-md border px-2.5 py-1 text-sm ${e.fase === 'jugando' && e.tiene === i ? 'border-sombrero' : 'border-filo'} ${j.vidas ? '' : 'opacity-40'}`}>
                {j.nombre} <span className="text-fallo">{'❤'.repeat(j.vidas)}</span>
                {j.vidas > 0 && e.fase !== 'lobby' && (
                  <button className="text-niebla" onClick={() => confirm(`¿Quitar a ${j.nombre}?`) && a({ t: 'quitar', i })} aria-label={`Quitar a ${j.nombre}`}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <ComoSeJuega>
        <p>Sale una categoría y la bomba pasa de uno a otro. El que la tiene escribe en su móvil un personaje que cumpla la categoría, sin repetir; si vale, la bomba pasa al siguiente.</p>
        <p>Explota en un momento al azar que nadie ve, ni tú. Quien la tenga pierde una vida. Gana el último que quede con vidas.</p>
        <p>La app comprueba cada respuesta con los datos de OPBD (y respeta el modo sin spoilers). Si alguien lo dice en voz alta o la app no lo reconoce, «Vale (a mano)» la da por buena.</p>
      </ComoSeJuega>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
