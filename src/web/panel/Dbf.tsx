import { useEffect, useRef, useState } from 'react'
import { COLORES_DBF, COMODINES_DBF, NOMBRE_COMODIN_DBF, type ComodinDbf, type VistaDbfControl } from '../../shared/juegos/dbf'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { Preguntas } from './Preguntas'

const LETRAS = ['A', 'B', 'C', 'D']
type A = (x: unknown) => void

function Preparar({ e, a, nombres }: { e: VistaDbfControl; a: A; nombres: string[] }) {
  const [equipos, setEquipos] = useState([
    { nombre: '', jugadores: '' },
    { nombre: '', jugadores: '' },
  ])
  const [sagas, setSagas] = useState<number[]>(() => e.sagasDatos.filter((s) => s.arcos > 0).map((s) => s.id))
  const [x2, setX2] = useState(e.x2Azar)
  const [comodines, setComodines] = useState<ComodinDbf[]>(e.comodines)
  const poner = (i: number, c: Partial<{ nombre: string; jugadores: string }>) => setEquipos(equipos.map((q, k) => (k === i ? { ...q, ...c } : q)))
  const lista = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
  return (
    <form
      className="panel space-y-5 p-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        a({ t: 'empezar', equipos: equipos.map((q) => ({ nombre: q.nombre, jugadores: lista(q.jugadores) })), sagas, x2Azar: x2, comodines })
      }}
    >
      <h2 className="font-display text-xl font-bold">Nueva partida</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {equipos.map((q, i) => (
          <fieldset key={i} className="space-y-2 rounded-xl border-l-4 bg-white/4 p-3" style={{ borderColor: COLORES_DBF[i] }}>
            <legend className="sr-only">Equipo {i + 1}</legend>
            <input className="campo" maxLength={30} placeholder={`Equipo ${i + 1}`} value={q.nombre} onChange={(x) => poner(i, { nombre: x.target.value })} aria-label={`Nombre del equipo ${i + 1}`} />
            <textarea
              className="campo min-h-20"
              placeholder="Jugadores, separados por comas"
              value={q.jugadores}
              onChange={(x) => poner(i, { jugadores: x.target.value })}
              aria-label={`Jugadores del equipo ${i + 1}`}
            />
            {nombres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {nombres.map((n) => (
                  <button type="button" key={n} className="rounded-full bg-white/8 px-2.5 py-0.5 text-sm hover:bg-white/14" onClick={() => poner(i, { jugadores: [...lista(q.jugadores), n].join(', ') })}>
                    + {n}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="etiqueta">Sagas (una ronda cada una)</span>
          <button type="button" className="text-sm text-niebla underline" onClick={() => setSagas(e.sagasDatos.filter((s) => s.arcos > 0).map((s) => s.id))}>
            Todas
          </button>
          <button type="button" className="text-sm text-niebla underline" onClick={() => setSagas([])}>
            Ninguna
          </button>
        </div>
        {e.sagasDatos.length === 0 ? (
          <p className="text-sm text-berry">No hay sagas en los datos de OPBD. Actualiza los datos en Inicio.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {e.sagasDatos.map((s) => {
              const on = sagas.includes(s.id)
              return (
                <button
                  type="button"
                  key={s.id}
                  disabled={!s.arcos}
                  aria-pressed={on}
                  onClick={() => setSagas(on ? sagas.filter((x) => x !== s.id) : [...sagas, s.id])}
                  className={`rounded-full px-3 py-1 text-sm ${on ? 'bg-berry text-mar' : 'bg-white/8 text-niebla'}`}
                >
                  {s.nombre} <span className="opacity-70">({s.arcos})</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={x2} onChange={(x) => setX2(x.target.checked)} />
          Un arco x2 al azar en cada saga
        </label>
        <span className="etiqueta">Comodines:</span>
        {COMODINES_DBF.map((c) => (
          <label key={c} className="flex items-center gap-1.5">
            <input type="checkbox" checked={comodines.includes(c)} onChange={(x) => setComodines(x.target.checked ? [...comodines, c] : comodines.filter((y) => y !== c))} />
            {NOMBRE_COMODIN_DBF[c]}
          </label>
        ))}
      </div>
      <button className="boton boton-principal" disabled={!sagas.length}>
        Empezar
      </button>
    </form>
  )
}

function Marcador({ e, a }: { e: VistaDbfControl; a: A }) {
  const [tarjetas, setTarjetas] = useState<number | null>(null)
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {e.equipos.map((q, i) => (
        <section key={i} className="panel space-y-2 border-l-4 p-4" style={{ borderColor: COLORES_DBF[i] }}>
          <div className="flex items-center gap-3">
            <h3 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{q.nombre}</h3>
            <button className="boton px-2 text-sm" onClick={() => a({ t: 'puntos', equipo: i, delta: -1 })} aria-label={`Quitar un punto a ${q.nombre}`}>
              −1
            </button>
            <span className="font-display text-4xl font-extrabold tabular-nums">{q.puntos}</span>
            <button className="boton px-2 text-sm" onClick={() => a({ t: 'puntos', equipo: i, delta: 1 })} aria-label={`Sumar un punto a ${q.nombre}`}>
              +1
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-sm">
            {e.comodines.map((c) =>
              q.usados.includes(c) ? (
                <button key={c} className="rounded-full bg-white/5 px-2.5 py-0.5 text-niebla line-through" title="Usado: pulsa para devolverlo" onClick={() => confirm(`¿Devolver ${NOMBRE_COMODIN_DBF[c]} a ${q.nombre}?`) && a({ t: 'restaurar', equipo: i, c })}>
                  {NOMBRE_COMODIN_DBF[c]}
                </button>
              ) : (
                <span key={c} className="rounded-full bg-white/10 px-2.5 py-0.5">
                  {NOMBRE_COMODIN_DBF[c]}
                </span>
              ),
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>
              🟨 {q.amarillas} · 🟥 {q.rojas}
            </span>
            <button className="ml-auto text-niebla underline" onClick={() => setTarjetas(tarjetas === i ? null : i)} aria-expanded={tarjetas === i}>
              Tarjetas
            </button>
          </div>
          {tarjetas === i && (
            <ul className="space-y-1">
              {q.jugadores.map((j) => (
                <li key={j.nombre} className="flex items-center gap-2 text-sm">
                  <span className="flex-1">
                    {j.nombre}
                    {j.fuera === e.sagaIdx && <span className="text-sombrero"> · no juega esta saga</span>}
                    {j.fuera !== null && j.fuera > e.sagaIdx && <span className="text-sombrero"> · no jugará la siguiente</span>}
                  </span>
                  <span className="text-niebla">
                    {j.amarillas ? `🟨${j.amarillas}` : ''} {j.rojas ? `🟥${j.rojas}` : ''}
                  </span>
                  <button className="boton px-2 py-0.5 text-sm" onClick={() => a({ t: 'tarjeta', equipo: i, jugador: j.nombre, tipo: 'amarilla' })}>
                    Amarilla
                  </button>
                  <button className="boton px-2 py-0.5 text-sm" onClick={() => confirm(`¿Roja a ${j.nombre}? No jugará la saga siguiente.`) && a({ t: 'tarjeta', equipo: i, jugador: j.nombre, tipo: 'roja' })}>
                    Roja
                  </button>
                </li>
              ))}
              {!q.jugadores.length && <li className="text-sm text-niebla">Este equipo no tiene jugadores apuntados.</li>}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}

function Elegir({ e, a }: { e: VistaDbfControl; a: A }) {
  const saga = e.sagas[e.sagaIdx]
  const q = e.equipos[e.elige]
  return (
    <section className="panel space-y-4 p-5">
      <header className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-display text-2xl font-bold">
          {e.desempate && <span className="text-berry">Desempate · </span>}
          {saga.nombre}
        </h2>
        <span className="text-sm text-niebla">
          Saga {e.sagaIdx + 1} de {e.sagas.length}
        </span>
      </header>
      <p className="text-lg">
        Elige arco <strong style={{ color: COLORES_DBF[e.elige] }}>{q.nombre}</strong>
        {e.elecciones.length === 0 && <span className="text-sm text-niebla"> · antes de elegir puedes cambiar cuál es x2 con el botón pequeño</span>}
      </p>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {saga.arcos.map((x) => {
          const de = e.elecciones.find((c) => c.arcoId === x.id)
          const libre = e.libres.includes(x.id)
          return (
            <div key={x.id} className={`flex items-center gap-2 rounded-xl p-1 ${de ? 'ring-2' : ''}`} style={de ? { ['--tw-ring-color' as string]: COLORES_DBF[de.equipo] } : undefined}>
              <button
                disabled={!libre}
                onClick={() => a({ t: 'elegirArco', arcoId: x.id })}
                className={`flex min-h-12 flex-1 items-center gap-2 rounded-lg px-3 text-left font-semibold ${libre ? 'bg-white/8 hover:bg-white/14' : 'bg-white/3 text-niebla'}`}
              >
                <span className="flex-1">{x.nombre}</span>
                {x.x2 && <span className="rounded bg-sombrero px-1.5 text-sm font-extrabold text-mar">x2</span>}
                {de && <span className="text-sm" style={{ color: COLORES_DBF[de.equipo] }}>{e.equipos[de.equipo].nombre}</span>}
              </button>
              {e.elecciones.length === 0 && (
                <button className="rounded px-1.5 text-xs text-niebla hover:text-papel" onClick={() => a({ t: 'marcarX2', arcoId: x.id })} aria-label={`${x.x2 ? 'Quitar' : 'Poner'} x2 en ${x.nombre}`}>
                  {x.x2 ? '−x2' : '+x2'}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Responder({ e, a }: { e: VistaDbfControl; a: A }) {
  const t = e.turnos[e.turnoIdx]
  const q = e.equipos[t.equipo]
  const rival = e.equipos[t.equipo === 0 ? 1 : 0]
  const arco = e.sagas[e.sagaIdx].arcos.find((x) => x.id === t.arcoId)!
  const [elegirOtra, setElegirOtra] = useState(false)
  const pts = t.x2 ? 2 : 1
  const robo = t.robo
  const puedeTreta = t.resultado === 'fallo' && !robo && e.comodines.includes('treta') && !rival.usados.includes('treta')
  const terminado = !!t.resultado && (!robo || !!robo.resultado)

  // Atajos: M enseñar, V acierto, F fallo, espacio siguiente.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement || ev.target instanceof HTMLSelectElement || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const k = ev.key.toLowerCase()
      if (k === 'm') a({ t: 'mostrar' })
      else if (k === 'v') a(robo && !robo.resultado ? { t: 'resolverRobo', acierto: true } : { t: 'resolver', acierto: true })
      else if (k === 'f') a(robo && !robo.resultado ? { t: 'resolverRobo', acierto: false } : { t: 'resolver', acierto: false })
      else if (k === ' ' && terminado) {
        ev.preventDefault()
        a({ t: 'siguiente' })
      }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [a, robo, terminado])

  return (
    <section className="panel space-y-4 border-t-4 p-5" style={{ borderColor: COLORES_DBF[t.equipo] }}>
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-bold" style={{ color: COLORES_DBF[t.equipo] }}>
          {q.nombre}
        </h2>
        <span className="text-lg">
          {e.sagas[e.sagaIdx].nombre} · <strong>{arco.nombre}</strong> {t.x2 && <span className="rounded bg-sombrero px-1.5 text-sm font-extrabold text-mar">x2</span>}
        </span>
        <span className="text-sm text-niebla">
          Pregunta {e.turnoIdx + 1} de {e.turnos.length} · vale {pts}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className="etiqueta">Responde</span>
        {q.jugadores.length ? (
          q.jugadores.map((j) => {
            const fuera = j.fuera === e.sagaIdx
            return (
              <button
                key={j.nombre}
                disabled={fuera || !!t.resultado}
                onClick={() => a({ t: 'responde', nombre: t.responde === j.nombre ? null : j.nombre })}
                className={`rounded-full px-3 py-1 text-sm ${t.responde === j.nombre ? 'bg-berry text-mar' : 'bg-white/8'} ${fuera ? 'line-through opacity-40' : ''}`}
                title={fuera ? 'Tiene roja: no juega esta saga' : q.yaRespondieron.includes(j.nombre) ? 'Ya contestó en esta vuelta' : undefined}
              >
                {j.nombre}
                {q.yaRespondieron.includes(j.nombre) && !fuera && ' ✓'}
              </button>
            )
          })
        ) : (
          <span className="text-sm text-niebla">Sin jugadores apuntados</span>
        )}
        {t.companero && <span className="text-sm text-berry">· Compañero: puede contestar otro del equipo</span>}
      </div>

      {t.p ? (
        <div className="space-y-2">
          <p className="font-display text-2xl font-bold leading-snug">{t.p.pregunta}</p>
          <p className="rounded-xl bg-acierto/20 px-3 py-2 text-lg">
            Respuesta: <strong>{t.p.respuesta}</strong>
          </p>
          {t.p.pista && <p className="text-sm">Pista{t.verPista ? ' (en OBS)' : ''}: <span className="text-niebla">{t.p.pista}</span></p>}
          {t.p.opciones.length > 0 && (
            <p className="text-sm">
              Opciones{t.verOpciones ? ' (en OBS)' : ''}:{' '}
              {t.p.opciones.map((o, i) => (
                <span key={i} className={i === t.p!.correcta ? 'font-bold text-acierto' : 'text-niebla'}>
                  {LETRAS[i]}) {o}
                  {i < 3 ? ' · ' : ''}
                </span>
              ))}
            </p>
          )}
          {t.p.info && <p className="text-sm text-niebla">Info: {t.p.info}</p>}
        </div>
      ) : (
        <p className="rounded-xl bg-white/6 p-3">
          {e.hayPreguntas ? `No hay preguntas de «${arco.nombre}» en tu CSV.` : 'No hay preguntas del Davy Back Fight subidas.'} Haz tú la pregunta en voz alta y marca si acierta.
        </p>
      )}

      {!t.resultado && (
        <div className="flex flex-wrap gap-2">
          {t.p && (
            <button className="text-sm text-niebla underline disabled:no-underline disabled:opacity-40" onClick={() => a({ t: 'otraPregunta' })} disabled={!e.delArco.some((x) => !x.usada)}>
              Otra pregunta al azar de este arco
            </button>
          )}
          <button className="text-sm text-niebla underline" onClick={() => setElegirOtra(!elegirOtra)} aria-expanded={elegirOtra}>
            Elegir pregunta
          </button>
        </div>
      )}
      {elegirOtra && !t.resultado && (
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl bg-white/4 p-2 text-sm">
          <button className="block w-full rounded px-2 py-1 text-left hover:bg-white/10" onClick={() => (a({ t: 'elegirPregunta', id: null }), setElegirOtra(false))}>
            <em>Pregunta libre (la digo yo en voz alta)</em>
          </button>
          {e.delArco.map((x) => (
            <button key={x.id} className={`block w-full rounded px-2 py-1 text-left hover:bg-white/10 ${x.usada ? 'text-niebla' : ''}`} onClick={() => (a({ t: 'elegirPregunta', id: x.id }), setElegirOtra(false))}>
              {x.pregunta}
              {x.usada && ' (usada)'}
            </button>
          ))}
        </div>
      )}

      {!t.resultado && (
        <>
          <div className="flex flex-wrap gap-2">
            {t.p && !t.mostrada && (
              <button className="boton boton-principal text-lg" onClick={() => a({ t: 'mostrar' })}>
                Enseñar en OBS <kbd className="text-xs opacity-70">M</kbd>
              </button>
            )}
            <button className="boton bg-acierto/60 text-lg" onClick={() => a({ t: 'resolver', acierto: true })}>
              Acierta +{pts} <kbd className="text-xs opacity-70">V</kbd>
            </button>
            <button className="boton bg-fallo/60 text-lg" onClick={() => a({ t: 'resolver', acierto: false })}>
              Falla <kbd className="text-xs opacity-70">F</kbd>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="etiqueta">Comodines de {q.nombre}</span>
            {(['pista', 'opciones', 'companero'] as const)
              .filter((c) => e.comodines.includes(c))
              .map((c) => {
                const usado = q.usados.includes(c)
                const falta = (c === 'pista' && !t.p?.pista) || (c === 'opciones' && !t.p?.opciones.length)
                return (
                  <button
                    key={c}
                    className={`boton ${usado ? 'line-through opacity-50' : ''}`}
                    disabled={usado || falta}
                    title={falta ? 'Esta pregunta no tiene ' + (c === 'pista' ? 'pista' : 'opciones') : undefined}
                    onClick={() => a({ t: 'comodin', c })}
                  >
                    {NOMBRE_COMODIN_DBF[c]}
                  </button>
                )
              })}
          </div>
        </>
      )}

      {t.resultado && (
        <div className={`space-y-3 rounded-xl p-3 ${t.resultado === 'acierto' ? 'bg-acierto/25' : 'bg-fallo/25'}`} role="status">
          <p className="font-semibold">{t.resultado === 'acierto' ? `${q.nombre} acierta: +${pts}` : `${q.nombre} falla.`}</p>
          {puedeTreta && (
            <button className="boton" onClick={() => a({ t: 'comodin', c: 'treta' })}>
              {rival.nombre} usa la treta (roba: ±{pts})
            </button>
          )}
          {robo && !robo.resultado && (
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Treta de <strong>{e.equipos[robo.equipo].nombre}</strong>:
              </span>
              <button className="boton bg-acierto/60" onClick={() => a({ t: 'resolverRobo', acierto: true })}>
                Acierta +{pts}
              </button>
              <button className="boton bg-fallo/60" onClick={() => a({ t: 'resolverRobo', acierto: false })}>
                Falla −{pts}
              </button>
            </div>
          )}
          {robo?.resultado && (
            <p>
              Treta de {e.equipos[robo.equipo].nombre}: {robo.resultado === 'acierto' ? `acierta, +${pts}` : `falla, −${pts}`}
            </p>
          )}
          {terminado && (
            <button className="boton boton-principal" onClick={() => a({ t: 'siguiente' })}>
              {e.turnoIdx + 1 < e.turnos.length ? 'Siguiente pregunta' : 'Cerrar la saga'} <kbd className="text-xs opacity-70">Espacio</kbd>
            </button>
          )}
        </div>
      )}
      {!t.resultado && t.p && (
        <button className={`text-sm underline ${t.verRespuesta ? 'text-berry' : 'text-niebla'}`} onClick={() => a({ t: 'verRespuesta', ver: !t.verRespuesta })}>
          {t.verRespuesta ? 'Ocultar la respuesta en OBS' : 'Enseñar la respuesta en OBS'}
        </button>
      )}
    </section>
  )
}

function FinSaga({ e, a }: { e: VistaDbfControl; a: A }) {
  const ultima = !e.desempate && e.sagaIdx + 1 >= e.sagas.length
  const empate = e.equipos[0].puntos === e.equipos[1].puntos
  return (
    <section className="panel space-y-3 p-5">
      <h2 className="font-display text-2xl font-bold">Fin de {e.sagas[e.sagaIdx].nombre}</h2>
      <p className="text-lg">
        {e.equipos[0].nombre} <strong>{e.equipos[0].puntos}</strong> – <strong>{e.equipos[1].puntos}</strong> {e.equipos[1].nombre}
      </p>
      <button className="boton boton-principal" onClick={() => a({ t: 'siguienteSaga' })}>
        {(ultima || e.desempate) && !empate ? 'Ver ganador' : ultima || e.desempate ? 'Empate: saga de desempate' : `Siguiente: ${e.sagas[e.sagaIdx + 1].nombre}`}
      </button>
    </section>
  )
}

function Fin({ e, a }: { e: VistaDbfControl; a: A }) {
  return (
    <section className="panel space-y-3 p-5" role="status">
      <h2 className="font-display text-2xl font-bold">{e.ganador === 'empate' ? 'Empate' : `Gana ${e.equipos[e.ganador].nombre}`}</h2>
      <p className="text-lg">
        {e.equipos[0].nombre} <strong>{e.equipos[0].puntos}</strong> – <strong>{e.equipos[1].puntos}</strong> {e.equipos[1].nombre}
      </p>
      <button className="boton boton-principal" onClick={() => a({ t: 'nuevo' })}>
        Nueva partida
      </button>
    </section>
  )
}

export function PanelDbf({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.davybackfight as VistaDbfControl | undefined
  const aRef = useRef((x: unknown) => enviar('davybackfight', x))
  aRef.current = (x: unknown) => enviar('davybackfight', x)
  const [a] = useState(() => (x: unknown) => aRef.current(x))
  if (!e) return null
  return (
    <div className="space-y-4">
      {e.fase === 'preparar' ? (
        <Preparar e={e} a={a} nombres={v.sala.jugadores.map((j) => j.nombre)} />
      ) : (
        <>
          <Marcador e={e} a={a} />
          {e.fase === 'elegir' && <Elegir e={e} a={a} />}
          {e.fase === 'responder' && <Responder key={`${e.sagaIdx}-${e.turnoIdx}`} e={e} a={a} />}
          {e.fase === 'saga-fin' && <FinSaga e={e} a={a} />}
          {e.fase === 'fin' && <Fin e={e} a={a} />}
          <details className="panel p-4 text-sm">
            <summary className="cursor-pointer text-niebla">Historial ({e.historial.length})</summary>
            <ol className="mt-2 space-y-0.5">
              {[...e.historial].reverse().map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ol>
          </details>
          {e.fase !== 'fin' && (
            <button className="text-sm text-niebla underline" onClick={() => confirm('¿Terminar la partida ahora?') && a({ t: 'terminar' })}>
              Terminar partida
            </button>
          )}
        </>
      )}
      {(e.fase === 'preparar' || e.fase === 'fin') && <Preguntas v={v} enviar={enviar} solo="dbf" />}
    </div>
  )
}
