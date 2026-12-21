import { useEffect, useRef, useState } from 'react'
import { MAX_CONCURSANTES, MEZCLA, type EstadoLetra, type VistaConcursante, type VistaPasaControl } from '../../shared/juegos/pasapalabra'
import type { VistaControl } from '../../shared/protocolo'
import { COLORES, useRestante } from '../comun/reloj-rosco'
import type { Enviar } from './main'
import { Preguntas } from './Preguntas'

const COLOR_LETRA: Record<EstadoLetra, string> = {
  pendiente: 'bg-white/10',
  pasada: 'bg-[#3b82f6] text-white',
  acierto: 'bg-acierto text-white',
  fallo: 'bg-fallo text-white',
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Reloj({ c, grande }: { c: VistaConcursante; grande?: boolean }) {
  const s = useRestante(c)
  return <span className={`font-display font-bold tabular-nums ${grande ? 'text-4xl' : ''} ${s <= 10 ? 'text-sombrero' : ''} ${c.desde ? '' : 'opacity-60'}`}>{mmss(s)}</span>
}

const nombreRosco = (r: string) => (r === MEZCLA ? 'Mezcla de todos' : r)

function Preparar({ e, a, nombres }: { e: VistaPasaControl; a: (x: unknown) => void; nombres: string[] }) {
  const roscos = e.roscos.filter((r) => r.preguntas > 0)
  const propios = roscos.filter((r) => r.nombre !== MEZCLA)
  const [filas, setFilas] = useState(() => [{ nombre: '', rosco: propios[0]?.nombre ?? MEZCLA }])
  const [segundos, setSegundos] = useState(String(e.segundos || 0))
  const poner = (i: number, cambio: Partial<{ nombre: string; rosco: string }>) => setFilas(filas.map((f, k) => (k === i ? { ...f, ...cambio } : f)))
  if (!roscos.length) return <p className="panel p-5 text-niebla">Sube primero los CSV de Pasapalabra (columnas Letra, Pregunta, Respuesta). Cada archivo es un rosco.</p>
  return (
    <form
      className="panel space-y-4 p-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        a({ t: 'empezar', concursantes: filas, segundos: Number(segundos) || 0 })
      }}
    >
      <h2 className="font-display text-xl font-bold">Nuevo rosco</h2>
      <div className="space-y-2">
        {filas.map((f, i) => (
          <div key={i} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_14rem_auto]">
            <span className="size-3 rounded-full" style={{ background: COLORES[i] }} aria-hidden />
            <input className="campo" maxLength={30} placeholder={`Concursante ${i + 1}`} value={f.nombre} onChange={(x) => poner(i, { nombre: x.target.value })} aria-label={`Nombre del concursante ${i + 1}`} />
            <select className="campo" value={f.rosco} onChange={(x) => poner(i, { rosco: x.target.value })} aria-label={`Rosco de ${f.nombre || `concursante ${i + 1}`}`}>
              {roscos.map((r) => (
                <option key={r.nombre} value={r.nombre}>
                  {nombreRosco(r.nombre)} ({r.preguntas})
                </option>
              ))}
            </select>
            {filas.length > 1 ? (
              <button type="button" className="boton px-3" aria-label="Quitar concursante" onClick={() => setFilas(filas.filter((_, k) => k !== i))}>
                ✕
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>
      {nombres.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {nombres.map((n) => (
            <button
              type="button"
              key={n}
              className="rounded-full bg-white/8 px-3 py-1 text-sm hover:bg-white/14"
              onClick={() => {
                const libre = filas.findIndex((f) => !f.nombre.trim())
                if (libre >= 0) poner(libre, { nombre: n })
              }}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        {filas.length < MAX_CONCURSANTES && (
          <button
            type="button"
            className="boton"
            onClick={() => setFilas([...filas, { nombre: '', rosco: propios[filas.length % Math.max(1, propios.length)]?.nombre ?? MEZCLA }])}
          >
            Añadir concursante
          </button>
        )}
        <label className="space-y-1">
          <span className="etiqueta">Segundos por concursante (0 = sin reloj)</span>
          <input className="campo w-40" type="number" min={0} max={3600} value={segundos} onChange={(x) => setSegundos(x.target.value)} />
        </label>
        <button className="boton boton-principal ml-auto">Empezar</button>
      </div>
    </form>
  )
}

function Jugadores({ e }: { e: VistaPasaControl }) {
  if (e.concursantes.length < 2) return null
  return (
    <div className="flex flex-wrap gap-2">
      {e.concursantes.map((c, i) => (
        <div
          key={i}
          className={`flex items-center gap-3 rounded-xl border-l-4 px-3 py-2 ${i === e.turno && e.fase === 'jugando' ? 'bg-white/12 ring-1 ring-berry' : 'bg-white/5'} ${c.terminado || c.sinTiempo ? 'opacity-50' : ''}`}
          style={{ borderColor: COLORES[i] }}
        >
          <strong>{c.nombre}</strong>
          <span className="text-sm">
            <span className="text-acierto">{c.aciertos}✓</span> <span className="text-fallo">{c.fallos}✗</span>
          </span>
          {e.segundos > 0 && <Reloj c={c} />}
          {c.terminado && <span className="text-xs text-niebla">terminado</span>}
          {!c.terminado && c.sinTiempo && <span className="text-xs text-sombrero">sin tiempo</span>}
        </div>
      ))}
    </div>
  )
}

function Jugando({ e, a }: { e: VistaPasaControl; a: (x: unknown) => void }) {
  const c = e.concursantes[e.turno]
  const p = e.pregunta
  const sinTiempo = c.sinTiempo && !c.terminado
  // Atajos: Intro acierto, F fallo, P pasapalabra, espacio seguir/pausar, Ctrl+Z deshacer.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return
      const k = ev.key.toLowerCase()
      if ((ev.ctrlKey || ev.metaKey) && k === 'z') a({ t: 'deshacer' })
      else if (ev.ctrlKey || ev.metaKey || ev.altKey) return
      else if (k === 'enter') a({ t: 'marcar', estado: 'acierto' })
      else if (k === 'f') a({ t: 'marcar', estado: 'fallo' })
      else if (k === 'p') a({ t: 'marcar', estado: 'pasada' })
      else if (k === ' ') a(e.cambioTurno || !c.desde ? { t: 'seguir' } : { t: 'pausar' })
      else return
      ev.preventDefault()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [a, e.cambioTurno, c.desde])

  return (
    <section className="panel space-y-4 p-5">
      <Jugadores e={e} />
      <header className="flex flex-wrap items-center gap-4">
        <span className="size-3 rounded-full" style={{ background: COLORES[e.turno] }} aria-hidden />
        <h2 className="font-display text-2xl font-bold">{c.nombre}</h2>
        <span className="text-sm text-niebla">Rosco: {nombreRosco(c.rosco)}</span>
        {e.segundos > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <button className="boton px-2 text-sm" onClick={() => a({ t: 'tiempo', segundos: -10 })} aria-label="Quitar 10 segundos">
              −10
            </button>
            <Reloj c={c} grande />
            <button className="boton px-2 text-sm" onClick={() => a({ t: 'tiempo', segundos: 10 })} aria-label="Sumar 10 segundos">
              +10
            </button>
          </div>
        )}
      </header>

      {e.cambioTurno ? (
        <div className="space-y-3 rounded-xl bg-white/6 p-4">
          <p className="text-lg">
            {e.ultima ? 'Cambio de turno: ' : 'Listo para empezar: '}le toca a <strong style={{ color: COLORES[e.turno] }}>{c.nombre}</strong>. El reloj está parado.
          </p>
          <button className="boton boton-principal text-lg" onClick={() => a({ t: 'seguir' })}>
            Seguir <kbd className="text-xs opacity-70">Espacio</kbd>
          </button>
        </div>
      ) : (
        p && (
          <>
            <div className="flex items-start gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-berry font-display text-4xl font-extrabold text-mar">{p.letra}</span>
              <div className="min-w-0 space-y-2">
                <p className="text-sm text-niebla">{p.contiene ? `Contiene la ${p.letra}` : `Empieza por ${p.letra}`}{p.estado === 'pasada' && ' · ya la pasó una vez'}</p>
                <p className="font-display text-2xl font-bold leading-snug">{p.texto}</p>
                <p className="rounded-xl bg-acierto/20 px-3 py-2 text-lg">
                  Respuesta: <strong>{p.respuesta}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="boton bg-acierto/60 text-lg" onClick={() => a({ t: 'marcar', estado: 'acierto' })}>
                Acierto <kbd className="text-xs opacity-70">Intro</kbd>
              </button>
              <button className="boton bg-fallo/60 text-lg" onClick={() => a({ t: 'marcar', estado: 'fallo' })}>
                Fallo <kbd className="text-xs opacity-70">F</kbd>
              </button>
              <button className="boton bg-[#3b82f6]/50 text-lg" onClick={() => a({ t: 'marcar', estado: 'pasada' })}>
                Pasapalabra <kbd className="text-xs opacity-70">P</kbd>
              </button>
              {e.segundos > 0 && (
                <button className="boton" onClick={() => a(c.desde ? { t: 'pausar' } : { t: 'seguir' })}>
                  {c.desde ? 'Parar reloj' : 'Arrancar reloj'} <kbd className="text-xs opacity-70">Espacio</kbd>
                </button>
              )}
            </div>
          </>
        )
      )}

      {sinTiempo && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-fallo/25 p-3" role="status">
          <strong>A {c.nombre} se le ha acabado el tiempo.</strong>
          <button className="boton ml-auto" onClick={() => a({ t: 'siguienteTurno' })}>
            {e.concursantes.length > 1 ? 'Siguiente concursante' : 'Terminar rosco'}
          </button>
        </div>
      )}
      {e.ultima?.estado === 'fallo' && (
        <p className="text-sm text-niebla">
          {e.concursantes[e.ultima.concursante].nombre} falló la {e.ultima.letra}: era <strong className="text-papel">{e.ultima.respuesta}</strong>
        </p>
      )}

      <div className="space-y-1">
        <span className="etiqueta">Rosco de {c.nombre} (pulsa una letra para saltar a ella)</span>
        <div className="flex flex-wrap gap-1.5">
          {c.letras.map((l, i) => (
            <button
              key={l.letra}
              disabled={l.estado === 'acierto' || l.estado === 'fallo'}
              onClick={() => a({ t: 'irA', i })}
              className={`grid size-9 place-items-center rounded-full font-display font-bold disabled:cursor-default ${COLOR_LETRA[l.estado]} ${i === c.actual && !e.cambioTurno ? 'ring-2 ring-berry ring-offset-2 ring-offset-mar' : ''}`}
              aria-label={`${l.letra}: ${l.estado}`}
            >
              {l.letra}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <button className="text-niebla underline disabled:opacity-40" disabled={!e.puedeDeshacer} onClick={() => a({ t: 'deshacer' })}>
          Deshacer la última (Ctrl+Z)
        </button>
        <button className="ml-auto text-niebla underline" onClick={() => confirm('¿Terminar el rosco ahora?') && a({ t: 'terminar' })}>
          Terminar rosco
        </button>
      </div>
    </section>
  )
}

function Fin({ e, a }: { e: VistaPasaControl; a: (x: unknown) => void }) {
  return (
    <section className="panel space-y-3 p-5" role="status">
      <h2 className="font-display text-2xl font-bold">Resultado</h2>
      <ol className="space-y-1 text-lg">
        {e.clasificacion.map((c, k) => (
          <li key={c.i} className="flex items-center gap-3">
            <span className="w-6 text-right text-niebla">{k + 1}</span>
            <span className="size-3 rounded-full" style={{ background: COLORES[c.i] }} aria-hidden />
            <strong className="flex-1">{c.nombre}</strong>
            <span className="text-acierto">{c.aciertos} aciertos</span>
            <span className="text-fallo">{c.fallos} fallos</span>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <button className="boton boton-principal" onClick={() => a({ t: 'nuevo' })}>
          Nuevo rosco
        </button>
        {e.puedeDeshacer && (
          <button className="boton" onClick={() => a({ t: 'deshacer' })}>
            Deshacer
          </button>
        )}
      </div>
    </section>
  )
}

export function PanelPasapalabra({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.pasapalabra as VistaPasaControl | undefined
  const aRef = useRef((x: unknown) => enviar('pasapalabra', x))
  aRef.current = (x: unknown) => enviar('pasapalabra', x)
  const [a] = useState(() => (x: unknown) => aRef.current(x))
  if (!e) return null
  return (
    <div className="space-y-4">
      {e.fase === 'preparar' && <Preparar e={e} a={a} nombres={v.sala.jugadores.map((j) => j.nombre)} />}
      {e.fase === 'jugando' && <Jugando e={e} a={a} />}
      {e.fase === 'fin' && <Fin e={e} a={a} />}
      {e.fase !== 'jugando' && <Preguntas v={v} enviar={enviar} solo="pasapalabra" />}
    </div>
  )
}
