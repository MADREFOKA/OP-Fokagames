/** Panel de Adivina el opening: lista, reproductor y botones de acierto, rendición y fallo. */
import { useEffect, useRef, useState } from 'react'
import { idYoutube, type EstadoOpening, type Opening } from '../../shared/juegos/opening'
import type { VistaControl } from '../../shared/protocolo'
import { ahoraNucleo } from '../comun/conexion'
import type { Enviar } from './main'
import { ElegirMedio, urlMedio } from './Medios'

const VACIO: Partial<Opening> = { nombre: '', sub: '', imagen: '', audio: '', respuestas: '', inicio: 0 }

function Formulario({ v, enviar, editar, alTerminar }: { v: VistaControl; enviar: Enviar; editar: Opening | null; alTerminar: () => void }) {
  const [f, setF] = useState<Partial<Opening>>(editar ?? VACIO)
  const p = (x: Partial<Opening>) => setF((y) => ({ ...y, ...x }))
  const guardar = () => {
    if (!f.nombre?.trim()) return
    enviar('opening', editar ? { t: 'editar', id: editar.id, op: f } : { t: 'anadir', op: f })
    alTerminar()
  }
  return (
    <form
      className="space-y-3 rounded-xl bg-white/4 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        guardar()
      }}
    >
      <h3 className="font-display text-lg font-bold">{editar ? 'Editar opening' : 'Añadir opening'}</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Nombre (la respuesta)</span>
          <input className="campo" value={f.nombre} onChange={(e) => p({ nombre: e.target.value })} placeholder="We Are!" autoFocus maxLength={120} />
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Debajo del nombre</span>
          <input className="campo" value={f.sub} onChange={(e) => p({ sub: e.target.value })} placeholder="Opening 1 · Hiroshi Kitadani" maxLength={160} />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="etiqueta">Otras respuestas que valen en el chat (separadas por comas)</span>
          <input className="campo" value={f.respuestas} onChange={(e) => p({ respuestas: e.target.value })} placeholder="we are, op 1, opening 1" maxLength={300} />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <span className="etiqueta">Audio o vídeo (de Medios o un enlace de YouTube)</span>
          <ElegirMedio tipo="audio" valor={f.audio ?? ''} defecto="" medios={v.sistema.medios.archivos} onCambio={(audio) => p({ audio })} enviar={enviar} etiqueta="Audio del opening" />
        </div>
        <div className="space-y-1">
          <span className="etiqueta">Imagen de la solución</span>
          <ElegirMedio tipo="imagen" valor={f.imagen ?? ''} defecto="" medios={v.sistema.medios.archivos} onCambio={(imagen) => p({ imagen })} enviar={enviar} etiqueta="Imagen del opening" />
        </div>
        <label className="space-y-1">
          <span className="etiqueta">Empieza en (s)</span>
          <input className="campo w-24" type="number" min={0} max={3600} value={f.inicio ?? 0} onChange={(e) => p({ inicio: Number(e.target.value) })} />
        </label>
      </div>
      <div className="flex gap-2">
        <button className="boton boton-principal" disabled={!f.nombre?.trim()}>
          Guardar
        </button>
        <button type="button" className="boton" onClick={alTerminar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

/** Reproductor del panel (suena en este PC; OBS lo coge con el audio del escritorio). */
function Reproductor({ op, volumen }: { op: Opening; volumen: number }) {
  const ref = useRef<HTMLMediaElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.volume = volumen / 100
  }, [volumen])
  const yt = idYoutube(op.audio)
  if (!op.audio) return <p className="text-sm text-niebla">Este opening no tiene audio: ponlo tú desde otro sitio.</p>
  if (yt) return <iframe className="aspect-video w-full max-w-xl rounded-xl" src={`https://www.youtube-nocookie.com/embed/${yt}?start=${op.inicio}&controls=1`} title="Opening" allow="autoplay; encrypted-media" />
  const src = `${urlMedio(op.audio)}#t=${op.inicio}`
  // Vídeo sin imagen a la vista: que no se vea la solución en el panel.
  return /\.(mp4|webm)$/i.test(op.audio) ? (
    <video ref={ref as React.RefObject<HTMLVideoElement>} key={op.id} src={src} controls className="h-14 w-full max-w-xl" />
  ) : (
    <audio ref={ref as React.RefObject<HTMLAudioElement>} key={op.id} src={src} controls className="w-full max-w-xl" />
  )
}

/** Segundo por el que va en OBS. */
function useSegundo(s: EstadoOpening['sonando'], inicio: number) {
  const [, setT] = useState(0)
  useEffect(() => {
    if (!s) return
    const i = setInterval(() => setT((x) => x + 1), 500)
    return () => clearInterval(i)
  }, [s])
  return s ? Math.floor(s.offset + (ahoraNucleo() - s.desde) / 1000) : inicio
}

export function PanelOpening({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.opening as EstadoOpening | undefined
  const a = (x: unknown) => enviar('opening', x)
  const [form, setForm] = useState<Opening | 'nuevo' | null>(null)
  const [ganador, setGanador] = useState('')
  const actual = e?.lista.find((o) => o.id === e.actual) ?? null
  const segundo = useSegundo(e?.sonando ?? null, actual?.inicio ?? 0)
  if (!e) return null
  const jugados = e.lista.filter((o) => o.jugado).length
  const enObs = e.donde === 'obs'
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Adivina el opening</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${e.fase === 'jugando' ? 'bg-berry/20 text-berry' : e.fase === 'resuelto' ? 'bg-green-500/15 text-green-300' : 'bg-white/10 text-niebla'}`}>
            {{ parado: 'Parado', jugando: 'En juego', resuelto: 'Resuelto' }[e.fase]}
          </span>
          <div className="ml-auto flex gap-2">
            <button className="boton boton-principal" disabled={!e.lista.length} onClick={() => a({ t: 'azar' })}>
              Siguiente al azar
            </button>
            {e.fase !== 'parado' && (
              <button className="boton" onClick={() => a({ t: 'parar' })}>
                Quitar de OBS
              </button>
            )}
          </div>
        </div>

        {actual ? (
          <div className="space-y-4 rounded-xl bg-white/4 p-4">
            <p className="text-niebla">
              Ahora: <strong className="text-papel">{actual.nombre}</strong>
              {actual.sub && ` · ${actual.sub}`}
              <span className="ml-2 text-xs">(OBS enseña «???» hasta resolver)</span>
            </p>
            {enObs ? (
              <div className="flex flex-wrap items-center gap-2">
                {e.sonando ? (
                  <button className="boton" onClick={() => a({ t: 'pausa' })}>
                    Pausa
                  </button>
                ) : (
                  <button className="boton boton-principal" disabled={!actual.audio || !!idYoutube(actual.audio)} onClick={() => a({ t: 'play' })}>
                    Reproducir en OBS
                  </button>
                )}
                <span className="font-mono text-sm text-niebla">{segundo} s</span>
                {idYoutube(actual.audio) && <span className="text-sm text-berry">Los de YouTube solo suenan en el panel.</span>}
              </div>
            ) : ['127.0.0.1', 'localhost'].includes(location.hostname) ? (
              <Reproductor op={actual} volumen={e.volumen} />
            ) : (
              <p className="text-sm text-niebla">Suena en el panel del PC (o elige «En OBS»).</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input className="campo w-48" placeholder="Quién lo adivina (opcional)" value={ganador} onChange={(x) => setGanador(x.target.value)} maxLength={40} />
              <button
                className="boton bg-green-600/80 text-white hover:bg-green-600"
                disabled={e.fase !== 'jugando'}
                onClick={() => {
                  a({ t: 'acierto', ganador })
                  setGanador('')
                }}
              >
                ✓ Acierto
              </button>
              <button className="boton" disabled={e.fase !== 'jugando'} onClick={() => a({ t: 'rendirse' })}>
                Rendición
              </button>
              <button className="boton text-red-300" disabled={e.fase !== 'jugando'} onClick={() => a({ t: 'fallo' })}>
                ✗ Fallo
              </button>
            </div>
            {e.fase === 'resuelto' && (
              <p className="text-green-300">{e.como === 'acierto' ? `Adivinado${e.ganador ? ` por ${e.ganador}` : ''}.` : 'Rendición: OBS enseña la solución.'}</p>
            )}
          </div>
        ) : (
          <p className="text-niebla">{e.lista.length ? 'Elige un opening de la lista o pulsa «Siguiente al azar».' : 'Añade openings para empezar.'}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-lg font-bold">Lista</h3>
          <span className="text-sm text-niebla">
            {e.lista.length} openings · {jugados} jugados
          </span>
          <div className="ml-auto flex gap-2">
            {jugados > 0 && (
              <button className="boton" onClick={() => a({ t: 'reiniciarJugados' })}>
                Marcar todos sin jugar
              </button>
            )}
            <button className="boton" onClick={() => setForm('nuevo')}>
              Añadir opening
            </button>
          </div>
        </div>
        {form && <Formulario key={form === 'nuevo' ? 'nuevo' : form.id} v={v} enviar={enviar} editar={form === 'nuevo' ? null : form} alTerminar={() => setForm(null)} />}
        <ol className="space-y-1.5">
          {e.lista.map((o, i) => (
            <li key={o.id} className={`flex items-center gap-3 rounded-xl p-2 ${o.id === e.actual ? 'bg-berry/15 ring-1 ring-berry' : o.jugado ? 'bg-white/4 opacity-60' : 'bg-white/4'}`}>
              <span className="w-6 text-right font-display font-bold text-niebla">{i + 1}</span>
              {o.imagen ? <img src={urlMedio(o.imagen)} alt="" className="h-9 w-16 shrink-0 rounded object-cover" /> : <span className="grid h-9 w-16 shrink-0 place-items-center rounded bg-white/5">♪</span>}
              <button className="min-w-0 flex-1 text-left" onClick={() => a({ t: 'cargar', id: o.id })} title="Poner este opening">
                <span className="line-clamp-2 break-words leading-tight font-semibold">{o.nombre}</span>
                <span className="block truncate text-sm text-niebla">
                  {o.sub || ' '}
                  {!o.audio && <span className="text-berry"> · sin audio</span>}
                  {o.jugado && o.id !== e.actual && <span> · jugado</span>}
                </span>
              </button>
              <button className="boton min-h-8 px-2 text-sm" disabled={i === 0} onClick={() => a({ t: 'mover', id: o.id, a: i - 1 })} aria-label={`Subir ${o.nombre}`}>
                ↑
              </button>
              <button className="boton min-h-8 px-2 text-sm" onClick={() => setForm(o)}>
                Editar
              </button>
              <button className="boton min-h-8 px-2 text-sm" onClick={() => confirm(`¿Quitar «${o.nombre}»?`) && a({ t: 'quitar', id: o.id })} aria-label={`Quitar ${o.nombre}`}>
                ✕
              </button>
            </li>
          ))}
        </ol>
      </section>

      <aside className="panel space-y-4 p-5">
        <h3 className="font-display text-lg font-bold">Ajustes</h3>
        <fieldset className="space-y-2">
          <legend className="etiqueta">Dónde suena</legend>
          <div className="flex gap-2">
            <button className={`boton ${!enObs ? 'boton-principal' : ''}`} onClick={() => a({ t: 'donde', donde: 'panel' })}>
              En este PC
            </button>
            <button className={`boton ${enObs ? 'boton-principal' : ''}`} onClick={() => a({ t: 'donde', donde: 'obs' })}>
              En OBS
            </button>
          </div>
          <p className="text-xs text-niebla">
            {enObs ? 'Suena en la fuente de navegador: marca «Controlar audio vía OBS» para oírlo en el directo. YouTube no.' : 'Suena en el panel; OBS lo coge con el audio del escritorio, como el antiguo.'}
          </p>
        </fieldset>
        <label className="block space-y-1">
          <span className="etiqueta">Volumen {e.volumen} %</span>
          <input type="range" min={0} max={100} value={e.volumen} onChange={(x) => a({ t: 'volumen', v: Number(x.target.value) })} className="w-full" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={e.chat} onChange={(x) => a({ t: 'chat', si: x.target.checked })} />
          El chat puede adivinar escribiendo el nombre
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={e.verRanking} onChange={(x) => a({ t: 'verRanking', ver: x.target.checked })} />
          Enseñar el ranking del chat en OBS
        </label>
        {Object.keys(e.puntos).length > 0 && (
          <div className="space-y-1">
            <p className="etiqueta">Ranking del chat</p>
            <ol className="space-y-0.5 text-sm">
              {Object.values(e.puntos)
                .sort((x, y) => y.n - x.n)
                .slice(0, 10)
                .map((p) => (
                  <li key={p.nombre} className="flex justify-between">
                    <span>{p.nombre}</span>
                    <span className="text-niebla">{p.n}</span>
                  </li>
                ))}
            </ol>
            <button className="text-sm text-niebla underline" onClick={() => confirm('¿Borrar el ranking del chat?') && a({ t: 'limpiarPuntos' })}>
              Borrar ranking
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
