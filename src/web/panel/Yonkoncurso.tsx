import { useEffect, useRef, useState } from 'react'
import type { VistaControl } from '../../shared/protocolo'
import { puntosDe, seguroAntesDe } from '../../shared/juegos/escalera'
import { COMODINES, EVENTOS, IMAGEN_COMODIN, NOMBRE_COMODIN, RONDA_CAMBIO, rondasDe, SONIDO_EVENTO, type Ajustes, type Comodin, type Evento, type VistaYonkoControl } from '../../shared/juegos/yonkoncurso'
import { EditarEscalera } from './EditarEscalera'
import { ElegirMedio } from './Medios'
import { useCuentaAtras } from '../comun/useReloj'
import { Campeones, EscaleraPanel, Empezar, pts } from './Escalera'
import type { Enviar } from './main'
import { Preguntas } from './Preguntas'

const LETRAS = ['A', 'B', 'C', 'D']
const NOMBRE_EVENTO: Record<Evento, string> = { bien: 'Acierto', mal: 'Fallo', ...NOMBRE_COMODIN }

function Cuenta({ fin }: { fin: number | null }) {
  const s = useCuentaAtras(fin)
  return s === null ? null : <span className="font-display text-2xl font-bold tabular-nums text-berry">{s} s</span>
}

function Activo({ e, a }: { e: VistaYonkoControl; a: (x: unknown) => void }) {
  const x = e.activo
  const restanteVoto = useCuentaAtras(x?.t === 'voto' && x.abierta ? x.fin : null)
  const restanteSac = useCuentaAtras(x?.t === 'sacrificio' && x.abierto ? x.fin : null)
  // El sacrificio se sortea solo al acabar el tiempo, como en el original.
  const sorteado = useRef(false)
  useEffect(() => {
    if (x?.t !== 'sacrificio') sorteado.current = false
    else if (restanteSac === 0 && !e.sacrificado && !sorteado.current) {
      sorteado.current = true
      a({ t: 'elegirSacrificado' })
    }
  }, [x?.t, restanteSac, e.sacrificado, a])
  if (!x) return null
  if (x.t === 'voto') {
    const abierta = x.abierta && restanteVoto !== 0
    return (
      <div className="space-y-2 rounded-xl bg-white/6 p-3">
        <div className="flex items-center gap-3">
          <strong>Voto del chat</strong>
          {abierta && <Cuenta fin={x.fin} />}
          <span className="text-sm text-niebla">{x.total} votos</span>
          <div className="ml-auto flex gap-2">
            {abierta ? (
              <button className="boton" onClick={() => a({ t: 'cerrarVoto' })}>
                Cerrar voto
              </button>
            ) : (
              <button className="boton" onClick={() => a({ t: 'quitarActivo' })}>
                Quitar de OBS
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {x.porOpcion.slice(0, 4).map((n, i) => (
            <div key={i} className={`rounded-lg p-2 ${e.eliminadas.includes(i) ? 'opacity-30' : x.ganadoras.includes(i) ? 'bg-berry text-mar' : 'bg-white/8'}`}>
              <div className="font-display text-xl font-bold">{LETRAS[i]}</div>
              <div className="tabular-nums">{x.total ? Math.round((n / x.total) * 100) : 0}%</div>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (x.t === 'sacrificio')
    return (
      <div className="space-y-2 rounded-xl bg-white/6 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <strong>Sacrificio</strong>
          {!e.sacrificado && <Cuenta fin={x.abierto ? x.fin : null} />}
          <span className="text-sm text-niebla">
            {x.apuntados} apuntados con {x.comando}
          </span>
          <div className="ml-auto flex gap-2">
            {e.sacrificado ? (
              <button className="boton" onClick={() => a({ t: 'quitarActivo' })}>
                Quitar de OBS
              </button>
            ) : (
              <>
                <button className="boton boton-principal" onClick={() => a({ t: 'elegirSacrificado' })}>
                  Elegir ya
                </button>
                <button className="boton" onClick={() => a({ t: 'cancelarSacrificio' })}>
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
        {!e.sacrificado && x.ultimos.length > 0 && <p className="text-sm text-niebla">Últimos: {x.ultimos.join(', ')}</p>}
      </div>
    )
  if (x.t === 'llamada')
    return (
      <div className="flex items-center gap-3 rounded-xl bg-white/6 p-3">
        <strong>Llamada</strong>
        <Cuenta fin={x.fin} />
        <button className="boton ml-auto" onClick={() => a({ t: 'quitarActivo' })}>
          Colgar
        </button>
      </div>
    )
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/6 p-3">
      <strong>Ruleta:</strong>
      <span>{x.resultado === 0 ? 'no quita ninguna' : x.resultado === 3 ? 'solo queda la buena' : `quita ${x.resultado}`}</span>
      <button className="boton ml-auto" onClick={() => a({ t: 'quitarActivo' })}>
        Quitar de OBS
      </button>
    </div>
  )
}

function Comodines({ e, a }: { e: VistaYonkoControl; a: (x: unknown) => void }) {
  const ocupado = e.activo?.t === 'voto' || (e.activo?.t === 'sacrificio' && !e.sacrificado)
  return (
    <div className="space-y-2">
      <div className="flex items-center">
        <span className="etiqueta">Comodines</span>
        {e.usados.length > 0 && (
          <button className="ml-auto text-sm text-niebla underline" onClick={() => a({ t: 'restaurar', c: 'todos' })}>
            Devolver todos
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {COMODINES.map((c: Comodin) => {
          const usado = e.usados.includes(c)
          const bloqueado = e.fase !== 'pregunta' || ocupado || (c === 'cambio' && e.ronda < RONDA_CAMBIO) || (c === 'sacrificio' && !!e.sacrificado)
          return usado ? (
            <button key={c} className="boton line-through opacity-60" title="Usado: pulsa para devolverlo" onClick={() => a({ t: 'restaurar', c })}>
              {NOMBRE_COMODIN[c]}
            </button>
          ) : (
            <button
              key={c}
              className="boton"
              disabled={bloqueado}
              title={c === 'cambio' && e.ronda < RONDA_CAMBIO ? `Desde la ronda ${RONDA_CAMBIO}` : undefined}
              onClick={() => (c !== 'cambio' || confirm('¿Cambiar la pregunta?')) && a({ t: 'comodin', c })}
            >
              {NOMBRE_COMODIN[c]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Juego({ e, a }: { e: VistaYonkoControl; a: (x: unknown) => void }) {
  const p = e.p
  const rondas = rondasDe(e)
  const enJuego = rondas[e.ronda - 1]
  // Atajos: M mostrar, A–D marcar, R revelar, espacio siguiente.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const k = ev.key.toLowerCase()
      if (k === 'm') a({ t: 'mostrar' })
      else if (['a', 'b', 'c', 'd'].includes(k)) a({ t: 'marcar', i: k.charCodeAt(0) - 97 })
      else if (k === 'r') a({ t: 'revelar' })
      else if (k === ' ' && e.fase === 'resuelta') {
        ev.preventDefault()
        a({ t: 'siguiente' })
      } else return
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [a, e.fase])

  return (
    <section className="panel space-y-4 p-5">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-bold">{e.concursante}</h2>
        <span>
          Ronda <strong>{e.ronda}</strong>/{rondas.length} · en juego <strong className="text-berry">{pts(enJuego.puntos)}</strong>
        </span>
        <span className="text-sm text-niebla">Asegurado: {pts(seguroAntesDe(e.ronda, rondas))}</span>
        <button className="boton ml-auto" disabled={e.fase !== 'pregunta'} onClick={() => confirm(`¿${e.concursante} se rinde? Se lleva ${pts(seguroAntesDe(e.ronda, rondas))}.`) && a({ t: 'rendirse' })}>
          Rendirse
        </button>
      </header>

      {!p ? (
        <p className="rounded-xl bg-fallo/25 p-3">No hay preguntas de nivel {enJuego.dificultad}. Sube más preguntas y pulsa «Cambio» o termina la partida.</p>
      ) : (
        <>
          <div className="space-y-1">
            <p className="text-sm text-niebla">
              {p.categoria || 'Sin categoría'} · nivel {p.dificultad}
              {e.repetida && <span className="text-berry"> · ya salió en otro directo (no quedan nuevas)</span>}
            </p>
            <p className="font-display text-2xl font-bold leading-snug">{p.pregunta}</p>
            <p className="text-sm">
              Correcta: <strong className="text-acierto">{p.letra}</strong> <span className="text-niebla">(solo la ves tú)</span>
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {p.opciones.map((o, i) => {
              const fuera = e.eliminadas.includes(i)
              const marcada = e.marcada === i
              const resuelta = e.fase === 'resuelta'
              const color = resuelta && i === p.correcta ? 'bg-acierto/80' : resuelta && marcada ? 'bg-fallo/80' : marcada ? 'bg-berry text-mar' : 'bg-white/6'
              return (
                <button
                  key={i}
                  disabled={fuera || !e.mostrada || resuelta}
                  onClick={() => a({ t: 'marcar', i })}
                  className={`flex min-h-14 items-center gap-3 rounded-xl px-4 text-left text-lg font-semibold transition-colors disabled:cursor-default ${color} ${fuera ? 'opacity-25 line-through' : ''}`}
                >
                  <span className="font-display text-xl font-extrabold">{LETRAS[i]}</span>
                  {o}
                  {i === p.correcta && !resuelta && <span className="ml-auto size-2 rounded-full bg-acierto" aria-label="correcta" />}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {!e.mostrada ? (
              <button className="boton boton-principal text-lg" onClick={() => a({ t: 'mostrar' })}>
                Enseñar pregunta en OBS <kbd className="text-xs opacity-70">M</kbd>
              </button>
            ) : e.fase === 'pregunta' ? (
              <button className="boton boton-principal text-lg" disabled={e.marcada === null} onClick={() => a({ t: 'revelar' })}>
                {e.marcada === null ? 'Marca la respuesta del concursante' : `Revelar ${LETRAS[e.marcada]}`} <kbd className="text-xs opacity-70">R</kbd>
              </button>
            ) : (
              <>
                <button className="boton boton-principal text-lg" onClick={() => a({ t: 'siguiente' })}>
                  {e.acierto
                    ? e.ronda >= rondas.length
                      ? '¡Final!'
                      : 'Siguiente pregunta'
                    : e.sacrificado?.suerte === 'castigado'
                      ? 'Repetir ronda (sacrificio)'
                      : 'Terminar partida'}{' '}
                  <kbd className="text-xs opacity-70">Espacio</kbd>
                </button>
                {(p.info.texto || p.info.imagen || p.info.video) && (
                  <button className={`boton ${e.verInfo ? 'ring-1 ring-berry' : ''}`} onClick={() => a({ t: 'verInfo', ver: !e.verInfo })}>
                    {e.verInfo ? 'Quitar la explicación' : 'Enseñar la explicación'}
                  </button>
                )}
              </>
            )}
          </div>
          {e.fase === 'resuelta' && (
            <p className={`rounded-xl p-3 font-semibold ${e.acierto ? 'bg-acierto/25' : 'bg-fallo/25'}`} role="status">
              {e.acierto ? `¡Acierto! ${pts(puntosDe(e.ronda, rondas))}` : `Fallo. Era la ${p.letra}.`}
              {e.sacrificado?.suerte === 'salvado' && ` ${e.sacrificado.usuario} se salva.`}
              {e.sacrificado?.suerte === 'castigado' && ` ${e.sacrificado.usuario} paga el pato (timeout) y se repite la ronda.`}
            </p>
          )}
          {e.sacrificado?.suerte === 'pendiente' && (
            <p className="text-sm">
              Sacrificado: <strong className="text-berry">{e.sacrificado.usuario}</strong> ({e.sacrificado.plataforma}). Si falla, se lleva el timeout y se repite la
              ronda.
            </p>
          )}
        </>
      )}
      <Activo e={e} a={a} />
      <Comodines e={e} a={a} />
    </section>
  )
}

function AjustesYonko({ e, a, medios, enviar }: { e: VistaYonkoControl; a: (x: unknown) => void; medios: string[]; enviar: Enviar }) {
  const [x, setX] = useState<Ajustes>(e.ajustes)
  useEffect(() => setX(e.ajustes), [e.ajustes])
  const num = (k: keyof Ajustes, etiqueta: string) => (
    <label className="block space-y-1">
      <span className="etiqueta">{etiqueta}</span>
      <input className="campo" type="number" min={5} value={x[k] as number} onChange={(ev) => setX({ ...x, [k]: Number(ev.target.value) })} onBlur={() => a({ t: 'ajustes', ajustes: x })} />
    </label>
  )
  const medio = (ev: Evento) => x.medios[ev] ?? { anim: '', sonido: '' }
  const ponerMedio = (ev: Evento, campo: 'anim' | 'sonido', valor: string) => a({ t: 'ajustes', ajustes: { medios: { [ev]: { ...medio(ev), [campo]: valor } } } })
  const enPartida = e.fase === 'pregunta' || e.fase === 'resuelta'
  return (
    <details className="solo-completo panel p-5">
      <summary className="cursor-pointer font-display text-xl font-bold">Ajustes</summary>
      <div className="mt-4 space-y-6">
        <EditarEscalera rondas={rondasDe(e)} bloqueada={enPartida} onGuardar={(rondas) => a({ t: 'ajustes', ajustes: { rondas } })} />

        <div className="grid gap-3 sm:grid-cols-3">
          {num('segundosVoto', 'Voto (s)')}
          {num('segundosSacrificio', 'Sacrificio (s)')}
          {num('segundosLlamada', 'Llamada (s)')}
          {num('segundosTimeout', 'Timeout sacrificado (s)')}
          <label className="block space-y-1">
            <span className="etiqueta">Comando del sacrificio</span>
            <input className="campo" value={x.comando} onChange={(v) => setX({ ...x, comando: v.target.value })} onBlur={() => a({ t: 'ajustes', ajustes: x })} />
          </label>
        </div>

        <div className="space-y-2">
          <span className="etiqueta">Imágenes de los comodines</span>
          <div className="space-y-2">
            {COMODINES.map((c) => (
              <div key={c} className="flex items-center gap-3">
                <span className="w-28 shrink-0 font-semibold">{NOMBRE_COMODIN[c]}</span>
                <ElegirMedio
                  tipo="imagen"
                  etiqueta={`Imagen de ${NOMBRE_COMODIN[c]}`}
                  valor={x.imagenes?.[c] ?? ''}
                  defecto={IMAGEN_COMODIN[c]}
                  medios={medios}
                  enviar={enviar}
                  onCambio={(v) => a({ t: 'ajustes', ajustes: { imagenes: { [c]: v } } })}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="etiqueta">Sonidos y animaciones</span>
          <div className="space-y-2">
            {EVENTOS.map((ev) => (
              <div key={ev} className="space-y-1.5 border-b border-white/5 pb-2">
                <span className="font-semibold">{NOMBRE_EVENTO[ev]}</span>
                <span className="flex items-center gap-2 text-sm text-niebla"><span className="w-20">Sonido</span><ElegirMedio tipo="sonido" etiqueta={`Sonido de ${NOMBRE_EVENTO[ev]}`} valor={medio(ev).sonido} defecto={SONIDO_EVENTO[ev]} medios={medios} enviar={enviar} onCambio={(v) => ponerMedio(ev, 'sonido', v)} /></span>
                <span className="flex items-center gap-2 text-sm text-niebla"><span className="w-20">Animación</span><ElegirMedio tipo="anim" etiqueta={`Animación de ${NOMBRE_EVENTO[ev]}`} valor={medio(ev).anim} defecto="" medios={medios} enviar={enviar} onCambio={(v) => ponerMedio(ev, 'anim', v)} /></span>
              </div>
            ))}
          </div>
          <p className="text-sm text-niebla">«Probar» lo enseña o lo toca en OBS. Los sonidos se apagan en Diseño de OBS.</p>
        </div>
      </div>
    </details>
  )
}

export function PanelYonkoncurso({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.yonkoncurso as VistaYonkoControl | undefined
  const aRef = useRef((x: unknown) => enviar('yonkoncurso', x))
  aRef.current = (x: unknown) => enviar('yonkoncurso', x)
  const [a] = useState(() => (x: unknown) => aRef.current(x))
  if (!e) return null
  const hayPreguntas = e.hay.some((n) => n > 0)
  const enPartida = e.fase === 'pregunta' || e.fase === 'resuelta'
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_12rem]">
      <div className="min-w-0 space-y-4">
        {enPartida ? (
          <Juego e={e} a={a} />
        ) : (
          <>
            {e.final && (
              <section className="panel space-y-2 p-5" role="status">
                <p className="etiqueta">{e.final.motivo === 'completo' ? '¡Ha completado el concurso!' : e.final.motivo === 'rendido' ? 'Se ha rendido' : 'Ha fallado'}</p>
                <p className="font-display text-3xl font-extrabold">
                  {e.concursante}: <span className="texto-atardecer">{e.final.titulo}</span>
                </p>
                <p className="text-lg">{pts(e.final.puntos)}</p>
                <button className="boton" onClick={() => a({ t: 'terminar' })}>
                  Quitar de OBS
                </button>
              </section>
            )}
            <Empezar nombres={v.sala.jugadores.map((j) => j.nombre)} hayPreguntas={hayPreguntas} alEmpezar={(concursante) => a({ t: 'empezar', concursante })} />
          </>
        )}
        {enPartida && (
          <button className="text-sm text-niebla underline" onClick={() => confirm('¿Terminar la partida sin guardar en el ranking?') && a({ t: 'terminar' })}>
            Terminar sin guardar
          </button>
        )}
        <Campeones lista={e.campeones} visible={e.verCampeones} accion={a} />
        <Preguntas v={v} enviar={enviar} solo="yonkoncurso" />
        <AjustesYonko e={e} a={a} medios={v.sistema.medios.archivos} enviar={enviar} />
      </div>
      <aside className="panel h-fit p-3">
        <EscaleraPanel ronda={enPartida ? e.ronda : 0} rondas={rondasDe(e)} />
        <p className="mt-2 text-xs text-niebla">Cambio desde la ronda {RONDA_CAMBIO}</p>
      </aside>
    </div>
  )
}
