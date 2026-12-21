/** Secciones de Inicio: notas de versión, atajos y Stream Deck, copia de seguridad e historial. */
import { useEffect, useRef, useState } from 'react'
import { ATAJOS, teclaDeEvento } from '../../shared/atajos'
import { NOTAS } from '../../shared/notas'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { pinGuardado } from '../comun/conexion'

const esLocal = () => ['127.0.0.1', 'localhost'].includes(location.hostname)
const fechaCorta = (ms: number) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms))
const fechaDia = (iso: string) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(new Date(`${iso}T12:00:00`))

/** La versión, que al pulsarla abre las notas de versión. */
export function BotonVersion({ version }: { version: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="text-niebla underline decoration-dotted underline-offset-4 hover:text-papel" onClick={() => ref.current?.showModal()} title="Ver las notas de versión">
        Versión {version}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-tinta p-0 text-papel shadow-2xl backdrop:bg-black/60"
        onClick={(e) => e.target === ref.current && ref.current.close()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-2xl font-bold">Notas de versión</h2>
          <button className="boton ml-auto" onClick={() => ref.current?.close()} autoFocus>
            Cerrar
          </button>
        </div>
        <div className="max-h-[70vh] space-y-6 overflow-y-auto px-6 py-5">
          {NOTAS.map((n) => (
            <section key={n.version} className="space-y-2">
              <h3 className="font-display text-lg font-bold">
                {n.version}
                {n.version === version && <span className="ml-2 rounded-full bg-berry/15 px-2 py-0.5 text-xs text-berry">la tuya</span>}
                <span className="ml-2 text-sm font-normal text-niebla">{fechaDia(n.fecha)}</span>
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-niebla">
                {n.cambios.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </dialog>
    </>
  )
}

/** Campo que espera a que pulses una tecla. */
function Tecla({ valor, fallida, onCambiar }: { valor: string | undefined; fallida: boolean; onCambiar: (t: string | null) => void }) {
  const [esperando, setEsperando] = useState(false)
  useEffect(() => {
    if (!esperando) return
    const oir = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') return setEsperando(false)
      if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey) {
        onCambiar(null)
        return setEsperando(false)
      }
      const t = teclaDeEvento(e)
      if (t) {
        onCambiar(t)
        setEsperando(false)
      }
    }
    addEventListener('keydown', oir, true)
    return () => removeEventListener('keydown', oir, true)
  }, [esperando, onCambiar])
  return (
    <button
      className={`min-w-36 rounded-lg px-3 py-1.5 text-left font-mono text-sm ring-1 ${esperando ? 'bg-berry/15 ring-berry' : fallida ? 'ring-red-400/60' : 'ring-white/15 hover:ring-white/30'}`}
      onClick={() => setEsperando(true)}
      onBlur={() => setEsperando(false)}
      title={fallida ? 'Otra app ya usa esta tecla' : 'Pulsa y luego la tecla (Supr para quitarla)'}
    >
      {esperando ? 'Pulsa la tecla…' : valor ?? <span className="text-niebla">Sin tecla</span>}
      {fallida && !esperando && <span className="ml-2 text-xs text-red-300">ocupada</span>}
    </button>
  )
}

function Copiar({ texto, etiqueta = 'Copiar enlace' }: { texto: string; etiqueta?: string }) {
  const [hecho, setHecho] = useState(false)
  return (
    <button
      className="rounded-md px-2 py-1 text-sm text-niebla ring-1 ring-white/15 hover:text-papel"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto)
        } catch {
          prompt('Copia este enlace:', texto)
        }
        setHecho(true)
        setTimeout(() => setHecho(false), 1500)
      }}
    >
      {hecho ? 'Copiado' : etiqueta}
    </button>
  )
}

export function Atajos({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.sistema
  const base = `http://127.0.0.1:${location.port || 4800}`
  const grupos = v.juegos.filter((j) => ATAJOS.some((a) => a.juego === j.id))
  const puestas = Object.keys(s.atajos.teclas).length
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Atajos y Stream Deck</h2>
        <span className="text-sm text-niebla">{puestas ? `${puestas} teclas puestas` : 'Ninguna tecla puesta'}</span>
      </div>
      <p className="text-niebla">
        Cada atajo hace una acción del juego que está abierto.{' '}
        {s.atajos.globales ? 'Las teclas funcionan aunque estés en OBS (usa F1–F24, el teclado numérico o combinaciones con Ctrl o Alt).' : 'Las teclas solo funcionan en la app de escritorio.'}
      </p>
      <details className="rounded-xl bg-white/4 p-3 text-sm text-niebla">
        <summary className="cursor-pointer font-semibold text-papel">Cómo ponerlo en el Stream Deck</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            Más fácil: pon una tecla aquí (p. ej. <code>Ctrl+Alt+1</code>) y en el Stream Deck usa la acción <strong className="text-papel">Tecla de acceso directo</strong> con esa misma tecla.
          </li>
          <li>
            Sin teclas: acción <strong className="text-papel">Sitio web</strong>, pega el enlace del atajo («Copiar enlace») y marca <strong className="text-papel">Acceder en segundo plano</strong> (GET).
          </li>
          <li>El enlace lleva el PIN: si cambias el PIN, vuelve a copiarlos.</li>
        </ol>
      </details>
      <div className="space-y-2">
        {grupos.map((j) => (
          <details key={j.id} className="rounded-xl bg-white/4 p-3">
            <summary className="cursor-pointer font-semibold">
              {j.nombre}
              <span className="ml-2 text-sm font-normal text-niebla">
                {ATAJOS.filter((a) => a.juego === j.id && s.atajos.teclas[a.id]).length || ''}
              </span>
            </summary>
            <ul className="mt-2 space-y-1.5">
              {ATAJOS.filter((a) => a.juego === j.id).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-44 flex-1">{a.nombre}</span>
                  <Tecla valor={s.atajos.teclas[a.id]} fallida={s.atajos.fallidas.includes(a.id)} onCambiar={(tecla) => enviar(null, { t: 'atajoTecla', id: a.id, tecla })} />
                  {esLocal() && <Copiar texto={`${base}/api/atajo/${a.id}?pin=${s.pin}`} />}
                  <button className="rounded-md px-2 py-1 text-sm text-niebla ring-1 ring-white/15 hover:text-papel" onClick={() => enviar(null, { t: 'atajoProbar', id: a.id })}>
                    Probar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}

export function CopiaSeguridad({ v }: { v: VistaControl }) {
  const [estado, setEstado] = useState<string | null>(null)
  const pin = v.sistema.pin
  const recuperar = async (f: File) => {
    if (!confirm(`¿Recuperar «${f.name}»? Se añaden sus preguntas y medios, y se cambian el diseño de OBS, los campeones, los openings, el historial y los atajos por los de la copia.`)) return
    setEstado('Recuperando…')
    try {
      const r = await fetch('/api/copia', { method: 'POST', body: f, headers: pinGuardado() ? { 'X-Pin': pinGuardado()! } : {} })
      const j = await r.json()
      setEstado(r.ok ? `Recuperada: ${j.preguntas} archivos de preguntas y ${j.medios} medios.` : `No se ha podido: ${j.error ?? r.status}`)
    } catch (e) {
      setEstado(`No se ha podido: ${(e as Error).message}`)
    }
  }
  return (
    <section className="panel space-y-3 p-5">
      <h2 className="font-display text-xl font-bold">Copia de seguridad</h2>
      <p className="text-niebla">
        Un .zip con tus preguntas, medios, diseño de OBS, campeones, openings, historial y atajos. Sirve para pasarlo todo a otro PC. No lleva el PIN ni las sesiones del chat.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <a className="boton boton-principal" href={`/api/copia${esLocal() ? '' : `?pin=${pin}`}`} download>
          Descargar copia
        </a>
        <label className="boton cursor-pointer">
          Recuperar una copia…
          <input type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => e.target.files?.[0] && void recuperar(e.target.files[0])} />
        </label>
        {estado && <span className="text-sm text-niebla" role="status">{estado}</span>}
      </div>
    </section>
  )
}

export function Historial({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const [filtro, setFiltro] = useState('')
  const l = [...v.sistema.historial].reverse().filter((x) => !filtro || x.juego === filtro)
  const juegos = [...new Map(v.sistema.historial.map((x) => [x.juego, x.nombreJuego])).entries()]
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Historial</h2>
        {juegos.length > 1 && (
          <select className="campo w-auto py-1" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por juego">
            <option value="">Todos los juegos</option>
            {juegos.map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
        )}
        {v.sistema.historial.length > 0 && (
          <button className="boton ml-auto" onClick={() => confirm('¿Borrar todo el historial?') && enviar(null, { t: 'historialBorrar' })}>
            Borrar historial
          </button>
        )}
      </div>
      {l.length ? (
        <ul className="max-h-96 divide-y divide-white/5 overflow-y-auto">
          {l.map((x) => (
            <li key={x.id} className="group flex items-baseline gap-3 py-2">
              <span className="w-36 shrink-0 text-sm text-niebla">{fechaCorta(x.cuando)}</span>
              <span className="w-40 shrink-0 text-sm text-berry">{x.nombreJuego}</span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{x.titulo}</span>
                {x.detalle && <span className="block text-sm text-niebla">{x.detalle}</span>}
              </span>
              <button className="text-niebla opacity-0 group-hover:opacity-100" aria-label="Quitar del historial" onClick={() => enviar(null, { t: 'historialBorrar', id: x.id })}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-niebla">Aquí aparecen las partidas al terminarlas: Yonkoncurso, Quizz, Pasapalabra, Davy Back Fight, El impostor, Adivina el personaje y Adivina el opening.</p>
      )}
    </section>
  )
}
