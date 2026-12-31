import { useEffect, useRef, useState } from 'react'
import { puntosDe, RONDAS } from '../../shared/juegos/escalera'
import { EditarEscalera } from './EditarEscalera'
import { ElegirMedio } from './Medios'
import type { VistaQuizzControl } from '../../shared/juegos/quizz'
import type { VistaControl } from '../../shared/protocolo'
import { Campeones, EscaleraPanel, Empezar, pts } from './Escalera'
import type { Enviar } from './main'
import { Preguntas } from './Preguntas'

function Juego({ e, a }: { e: VistaQuizzControl; a: (x: unknown) => void }) {
  const p = e.p
  const rondas = e.rondas ?? RONDAS
  const r = rondas[e.ronda - 1]
  // Atajos: M mostrar, V vale, F falla, espacio siguiente.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const k = ev.key.toLowerCase()
      if (k === 'm') a({ t: 'mostrar' })
      else if (k === 'v') a({ t: 'resolver', acierto: true })
      else if (k === 'f') a({ t: 'resolver', acierto: false })
      else if (k === ' ' && e.fase === 'resuelta') {
        ev.preventDefault()
        a({ t: 'siguiente' })
      }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [a, e.fase])

  const superadas = e.fase === 'resuelta' && e.acierto ? e.ronda : e.ronda - 1
  return (
    <section className="panel space-y-4 p-5">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-bold">{e.concursante}</h2>
        <span>
          Ronda <strong>{e.ronda}</strong>/{rondas.length} · en juego <strong className="text-berry">{pts(r.puntos)}</strong>
        </span>
        <span className="text-sm text-niebla">Fallos: {e.fallos}</span>
        <button className="boton ml-auto" onClick={() => confirm(`¿${e.concursante} se planta con ${pts(puntosDe(superadas, rondas))}?`) && a({ t: 'plantarse' })}>
          Plantarse
        </button>
      </header>
      {!p ? (
        <p className="rounded-xl bg-fallo/25 p-3">No hay preguntas de Quizz de nivel {r.dificultad}. Sube más o termina la partida.</p>
      ) : (
        <>
          <div className="space-y-1">
            <p className="text-sm text-niebla">
              {p.categoria || 'Sin categoría'} · nivel {p.dificultad}
              {e.repetida && <span className="text-berry"> · ya salió en otro directo</span>}
            </p>
            <p className="font-display text-2xl font-bold leading-snug">{p.pregunta}</p>
            <p className="rounded-xl bg-acierto/20 p-3 text-lg">
              Respuesta: <strong>{p.respuesta}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!e.mostrada && (
              <button className="boton boton-principal text-lg" onClick={() => a({ t: 'mostrar' })}>
                Enseñar en OBS <kbd className="text-xs opacity-70">M</kbd>
              </button>
            )}
            {e.fase === 'pregunta' ? (
              <>
                <button className="boton bg-acierto/60 text-lg" onClick={() => a({ t: 'resolver', acierto: true })}>
                  Vale <kbd className="text-xs opacity-70">V</kbd>
                </button>
                <button className="boton bg-fallo/60 text-lg" onClick={() => a({ t: 'resolver', acierto: false })}>
                  Falla <kbd className="text-xs opacity-70">F</kbd>
                </button>
                <button className="boton" title="Otra pregunta de la misma ronda, sin contar fallo" onClick={() => a({ t: 'saltar' })}>
                  Saltar pregunta
                </button>
              </>
            ) : (
              <button className="boton boton-principal text-lg" onClick={() => a({ t: 'siguiente' })}>
                {e.acierto ? (e.ronda >= rondas.length ? '¡Final!' : 'Siguiente ronda') : 'Otra pregunta (misma ronda)'} <kbd className="text-xs opacity-70">Espacio</kbd>
              </button>
            )}
            <button className={`boton ${e.verRespuesta ? 'ring-1 ring-berry' : ''}`} onClick={() => a({ t: 'verRespuesta', ver: !e.verRespuesta })}>
              {e.verRespuesta ? 'Ocultar respuesta en OBS' : 'Enseñar respuesta en OBS'}
            </button>
          </div>
          {e.fase === 'resuelta' && (
            <p className={`rounded-xl p-3 font-semibold ${e.acierto ? 'bg-acierto/25' : 'bg-fallo/25'}`} role="status">
              {e.acierto ? `¡Vale! ${pts(r.puntos)}` : 'Falla: no pasa nada, sale otra pregunta de esta ronda.'}
            </p>
          )}
        </>
      )}
    </section>
  )
}

export function PanelQuizz({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.quizz as VistaQuizzControl | undefined
  const aRef = useRef((x: unknown) => enviar('quizz', x))
  aRef.current = (x: unknown) => enviar('quizz', x)
  const [a] = useState(() => (x: unknown) => aRef.current(x))
  if (!e) return null
  const enPartida = e.fase === 'pregunta' || e.fase === 'resuelta'
  const hay = v.sistema.preguntas.quizz.total.some((n) => n > 0)
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_12rem]">
      <div className="min-w-0 space-y-4">
        {enPartida ? (
          <Juego e={e} a={a} />
        ) : (
          <>
            {e.final && (
              <section className="panel space-y-2 p-5" role="status">
                <p className="etiqueta">{e.final.motivo === 'completo' ? '¡Ha completado el Quizz!' : 'Se ha plantado'}</p>
                <p className="font-display text-3xl font-extrabold">
                  {e.concursante}: <span className="texto-atardecer">{e.final.titulo}</span>
                </p>
                <p className="text-lg">
                  {pts(e.final.puntos)} · {e.fallos} fallos
                </p>
                <button className="boton" onClick={() => a({ t: 'terminar' })}>
                  Quitar de OBS
                </button>
              </section>
            )}
            <Empezar nombres={v.sala.jugadores.map((j) => j.nombre)} hayPreguntas={hay} alEmpezar={(concursante) => a({ t: 'empezar', concursante })} />
          </>
        )}
        {enPartida && (
          <button className="text-sm text-niebla underline" onClick={() => confirm('¿Terminar sin guardar en el ranking?') && a({ t: 'terminar' })}>
            Terminar sin guardar
          </button>
        )}
        <Campeones lista={e.campeones} visible={e.verCampeones} accion={a} />
        <Preguntas v={v} enviar={enviar} solo="quizz" />
        <details className="solo-completo panel p-5">
          <summary className="cursor-pointer font-display text-xl font-bold">Ajustes</summary>
          <div className="mt-4 space-y-6">
            <EditarEscalera rondas={e.rondas ?? RONDAS} bloqueada={enPartida} onGuardar={(rondas) => a({ t: 'ajustes', rondas })} />
            <div className="space-y-2">
              <span className="etiqueta">Sonidos</span>
              {(['bien', 'mal'] as const).map((k) => (
                <div key={k} className="flex flex-wrap items-center gap-3">
                  <span className="w-20 font-semibold">{k === 'bien' ? 'Acierto' : 'Fallo'}</span>
                  <ElegirMedio tipo="sonido" etiqueta={k === 'bien' ? 'Sonido de acierto' : 'Sonido de fallo'} valor={e.sonidos?.[k] ?? ''} defecto={`app:sonidos/${k}.ogg`} medios={v.sistema.medios.archivos} enviar={enviar} onCambio={(s) => a({ t: 'ajustes', sonidos: { [k]: s } })} />
                </div>
              ))}
            </div>
          </div>
        </details>
      </div>
      <aside className="panel h-fit p-3">
        <EscaleraPanel ronda={enPartida ? e.ronda : 0} rondas={e.rondas ?? RONDAS} />
      </aside>
    </div>
  )
}
