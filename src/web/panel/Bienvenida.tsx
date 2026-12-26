/**
 * Perfil del streamer, asistente de la primera vez y tutorial del panel.
 * El asistente sale solo la primera vez en el panel del PC; el tutorial, al acabar el asistente si se quiere.
 * Los dos se pueden volver a abrir desde Inicio → App.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COLORES_PERFIL, type Perfil } from '../../shared/perfil'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { ElegirMedio, urlMedio } from './Medios'
import { Tapado } from './Tapado'

export const logoPerfil = (p: Perfil) => (p.logo ? urlMedio(p.logo) : 'logo.png')

/** Campos del perfil (se usan en Inicio y en el asistente). */
function CamposPerfil({ v, enviar, compacto = false }: { v: VistaControl; enviar: Enviar; compacto?: boolean }) {
  const p = v.perfil
  const [nombre, setNombre] = useState(p.nombre)
  const [twitch, setTwitch] = useState(p.twitch)
  const [kick, setKick] = useState(p.kick)
  useEffect(() => setNombre(p.nombre), [p.nombre])
  useEffect(() => setTwitch(p.twitch), [p.twitch])
  useEffect(() => setKick(p.kick), [p.kick])
  const poner = (x: Partial<Perfil>, colorObs = false) => enviar(null, { t: 'perfil', perfil: x, colorObs })
  const guardarAlSalir = (campo: keyof Perfil, valor: string) => ({
    onBlur: () => valor !== p[campo] && poner({ [campo]: valor }),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && (e.target as HTMLInputElement).blur(),
  })
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Nombre del canal o del programa</span>
          <input className="campo" value={nombre} maxLength={40} placeholder="Madrefoka" onChange={(e) => setNombre(e.target.value)} {...guardarAlSalir('nombre', nombre)} />
        </label>
        <div className="space-y-1">
          <span className="etiqueta">Logo</span>
          <div className="flex items-center gap-3">
            <img src={logoPerfil(p)} alt="" className="size-9 rounded object-contain" />
            <ElegirMedio tipo="imagen" valor={p.logo} defecto="" medios={v.sistema.medios.archivos} onCambio={(logo) => poner({ logo })} enviar={enviar} etiqueta="Logo del canal" />
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="etiqueta">Color principal</span>
        <div className="flex flex-wrap items-center gap-2">
          {COLORES_PERFIL.map((c) => (
            <button
              key={c}
              onClick={() => poner({ color: c }, true)}
              className={`size-8 rounded-md ring-offset-2 ring-offset-tinta ${p.color === c ? 'ring-2 ring-papel' : 'hover:ring-1 hover:ring-white/40'}`}
              style={{ background: c }}
              aria-label={`Color ${c}`}
              aria-pressed={p.color === c}
            />
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-niebla">
            <input type="color" value={p.color} onChange={(e) => poner({ color: e.target.value }, true)} className="h-8 w-10 cursor-pointer rounded border border-filo bg-transparent" />
            Otro
          </label>
        </div>
        {!compacto && <p className="text-sm text-niebla">Se usa en los botones del panel, en la página de los móviles y como acento de OBS (se puede cambiar aparte en «Diseño de OBS»).</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Canal de Twitch (opcional)</span>
          <input className="campo" value={twitch} placeholder="madrefoka" onChange={(e) => setTwitch(e.target.value)} {...guardarAlSalir('twitch', twitch)} />
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Canal de Kick (opcional)</span>
          <input className="campo" value={kick} placeholder="madrefoka" onChange={(e) => setKick(e.target.value)} {...guardarAlSalir('kick', kick)} />
        </label>
      </div>
    </div>
  )
}

export function SeccionPerfil({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  return (
    <section className="panel space-y-3 p-5">
      <h2 className="font-display text-xl font-bold">Perfil del streamer</h2>
      <p className="text-niebla">Tu nombre, logo y color. Salen en el panel y en la página de los móviles, para que la app lleve tu marca.</p>
      <CamposPerfil v={v} enviar={enviar} />
    </section>
  )
}

/* ───────────── Asistente de la primera vez ───────────── */

const INTERESES = [
  { id: 'concursos', nombre: 'Concursos de preguntas', juegos: ['yonkoncurso', 'quizz', 'pasapalabra', 'davybackfight'] },
  { id: 'chat', nombre: 'Juegos con el chat', juegos: ['opening', 'odle', 'votacion'] },
  { id: 'moviles', nombre: 'Juegos con los móviles de los invitados', juegos: ['impostor', 'adivina', 'linea', 'recompensa'] },
  { id: 'debate', nombre: 'Rankings y debates', juegos: ['top8', 'toplibre', 'draft'] },
]

const PASOS = ['Tu canal', 'OBS', 'Tus directos', 'Tablet', 'Listo'] as const

export function Asistente({ v, enviar, alCerrar, alAbrirJuego, alAbrirChat, alEmpezarTour }: {
  v: VistaControl
  enviar: Enviar
  alCerrar: () => void
  alAbrirJuego: (id: string) => void
  alAbrirChat: () => void
  alEmpezarTour: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [paso, setPaso] = useState(0)
  const [intereses, setIntereses] = useState<string[]>([])
  const [tablet, setTablet] = useState<boolean | null>(null)
  const s = v.sistema
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const terminar = (despues?: () => void) => {
    enviar(null, { t: 'primeraVez', hecho: { asistente: true } })
    ref.current?.close()
    alCerrar()
    despues?.()
  }
  const recomendados = [...new Set(INTERESES.filter((i) => intereses.includes(i.id)).flatMap((i) => i.juegos))]
    .map((id) => v.juegos.find((j) => j.id === id))
    .filter((j) => !!j)
  const urlObs = `${location.origin}/overlay`
  const conChat = !!(v.perfil.twitch || v.perfil.kick)
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        terminar()
      }}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-xl border border-filo bg-tinta p-0 text-papel shadow-2xl backdrop:bg-black/70"
      aria-labelledby="asistente-titulo"
    >
      <div className="flex items-center gap-3 border-b border-filo px-6 py-4">
        <img src={logoPerfil(v.perfil)} alt="" className="size-8 object-contain" />
        <h2 id="asistente-titulo" className="font-display text-2xl font-bold">
          {paso === 0 ? 'Bienvenido a OP-Fokagames' : PASOS[paso]}
        </h2>
        <button className="ml-auto text-sm text-niebla underline" onClick={() => terminar()}>
          Saltar
        </button>
      </div>
      <ol className="flex gap-1 px-6 pt-4" aria-label="Pasos">
        {PASOS.map((t, i) => (
          <li key={t} className="flex-1">
            <span className={`block h-1 rounded-full ${i <= paso ? 'bg-sombrero' : 'bg-white/10'}`} />
            <span className={`mt-1 block text-xs ${i === paso ? 'text-papel' : 'text-niebla'}`}>{t}</span>
          </li>
        ))}
      </ol>

      <div className="min-h-[22rem] space-y-4 px-6 py-5">
        {paso === 0 && (
          <>
            <p className="text-niebla">En cinco pasos dejas la app lista para tu directo. Empieza por tu canal: el nombre y el color salen en el panel y en los móviles.</p>
            <CamposPerfil v={v} enviar={enviar} compacto />
          </>
        )}
        {paso === 1 && (
          <>
            <ol className="list-decimal space-y-1.5 pl-5 text-niebla">
              <li>
                En OBS, en tu escena, pulsa <strong className="text-papel">+</strong> y añade una <strong className="text-papel">Fuente de navegador</strong>.
              </li>
              <li>Pega esta dirección, con ancho 1920 y alto 1080:</li>
            </ol>
            <div className="flex gap-2">
              <code className="campo flex items-center overflow-x-auto whitespace-nowrap">{urlObs}</code>
              <button className="boton" onClick={() => void navigator.clipboard?.writeText(urlObs)}>
                Copiar
              </button>
            </div>
            <ol start={3} className="list-decimal space-y-1.5 pl-5 text-niebla">
              <li>
                Ponla <strong className="text-papel">encima de las cámaras</strong>: el fondo es transparente.
              </li>
              <li>
                Para oír los juegos con sonido, marca <strong className="text-papel">Controlar audio vía OBS</strong>.
              </li>
            </ol>
            <p className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${s.pantallas.publica ? 'border-acierto/40 text-papel' : 'border-filo text-niebla'}`} role="status">
              <span className={`size-2.5 rounded-full ${s.pantallas.publica ? 'bg-acierto' : 'animate-pulse bg-white/30'}`} aria-hidden />
              {s.pantallas.publica ? 'OBS conectado. Ya lo tienes.' : 'Esperando a OBS… (puedes seguir y hacerlo luego)'}
            </p>
          </>
        )}
        {paso === 2 && (
          <>
            <p className="text-niebla">¿Qué te apetece hacer en tus directos? Elige los que quieras y te digo por qué juegos empezar.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {INTERESES.map((i) => {
                const on = intereses.includes(i.id)
                return (
                  <button
                    key={i.id}
                    aria-pressed={on}
                    onClick={() => setIntereses((l) => (on ? l.filter((x) => x !== i.id) : [...l, i.id]))}
                    className={`rounded-lg border p-3 text-left ${on ? 'border-sombrero bg-sombrero/10' : 'border-filo hover:border-white/25'}`}
                  >
                    <span className="block font-semibold">{i.nombre}</span>
                    <span className="block text-sm text-niebla">{i.juegos.map((id) => v.juegos.find((j) => j.id === id)?.nombre).filter(Boolean).join(', ')}</span>
                  </button>
                )
              })}
            </div>
            {intereses.includes('chat') && !conChat && <p className="text-sm text-berry">Para los juegos con el chat tendrás que conectar Twitch o Kick en la página «Chat».</p>}
            {(intereses.includes('concursos') || intereses.includes('debate')) && <p className="text-sm text-niebla">Los concursos usan tus preguntas en CSV: se suben desde la página de cada juego.</p>}
          </>
        )}
        {paso === 3 && (
          <>
            <p className="text-niebla">¿Vas a llevar los juegos desde una tablet o el móvil, en vez de desde este PC?</p>
            <div className="flex gap-2">
              <button className={`boton ${tablet === true ? 'boton-principal' : ''}`} onClick={() => setTablet(true)}>
                Sí, con tablet
              </button>
              <button className={`boton ${tablet === false ? 'boton-principal' : ''}`} onClick={() => setTablet(false)}>
                No, desde el PC
              </button>
            </div>
            {tablet && (
              <div className="flex flex-wrap items-start gap-4">
                <Tapado etiqueta="el QR de la tablet" bloque>
                  <div className="size-40 rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: s.qrPanel }} role="img" aria-label="QR para abrir el panel en la tablet" />
                </Tapado>
                <div className="space-y-1 text-sm text-niebla">
                  <p>Conecta la tablet a la misma wifi y escanea el QR.</p>
                  <p>
                    Te pedirá el PIN:{' '}
                    <Tapado etiqueta="el PIN">
                      <strong className="font-display text-lg tracking-[0.2em] text-berry">{s.pin}</strong>
                    </Tapado>
                  </p>
                  <p>Si Windows pregunta por el firewall, acepta para «Redes privadas».</p>
                </div>
              </div>
            )}
            {tablet === false && <p className="text-niebla">Perfecto. Si algún día quieres usar una, el QR está en Inicio.</p>}
          </>
        )}
        {paso === 4 && (
          <>
            <p className="text-niebla">Ya está. {recomendados.length ? 'Puedes empezar por uno de estos:' : 'Elige un juego en el menú de la izquierda cuando quieras.'}</p>
            {recomendados.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {recomendados.map((j) => (
                  <button key={j.id} className="boton" onClick={() => terminar(() => alAbrirJuego(j.id))}>
                    {j.nombre}
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-lg border border-filo p-4">
              <p className="font-semibold">¿Te enseño el panel en 30 segundos?</p>
              <p className="text-sm text-niebla">Un recorrido rápido por el menú, los pilotos de estado y la vista previa de OBS.</p>
              <div className="mt-3 flex gap-2">
                <button className="boton boton-principal" onClick={() => terminar(alEmpezarTour)}>
                  Ver el tutorial
                </button>
                {intereses.includes('chat') && !conChat && (
                  <button className="boton" onClick={() => terminar(alAbrirChat)}>
                    Conectar el chat
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-filo px-6 py-4">
        {paso > 0 && (
          <button className="boton" onClick={() => setPaso((p) => p - 1)}>
            Atrás
          </button>
        )}
        {paso < PASOS.length - 1 ? (
          <button className="boton boton-principal ml-auto" onClick={() => setPaso((p) => p + 1)}>
            Siguiente
          </button>
        ) : (
          <button className="boton ml-auto" onClick={() => terminar()}>
            Terminar
          </button>
        )}
      </div>
    </dialog>
  )
}

/* ───────────── Tutorial del panel ───────────── */

const PARADAS: { sel: string; titulo: string; texto: string }[] = [
  { sel: '[data-tour="menu"]', titulo: 'Los juegos', texto: 'Aquí están todos los juegos, agrupados por cómo se juegan. Al abrir uno, OBS empieza a enseñarlo.' },
  { sel: '[data-tour="pilotos"]', titulo: 'Pilotos de estado', texto: 'OBS se enciende en rojo cuando la fuente de navegador está conectada; al lado, el chat y las tablets.' },
  { sel: '[data-tour="previa"]', titulo: 'Salida de OBS', texto: 'Lo que está saliendo ahora en el directo. Los cuadros son la parte transparente, donde se ven tus cámaras.' },
  { sel: '[data-tour="diseno"]', titulo: 'Diseño de OBS', texto: 'Mueve y cambia el tamaño de cada cosa del overlay, como en OBS, y elige colores y transparencia.' },
  { sel: '[data-tour="chat"]', titulo: 'Chat', texto: 'Conecta Twitch y Kick para las votaciones y los juegos en los que adivina el chat. Hay un simulador para probar sin directo.' },
  { sel: '[data-tour="indice"]', titulo: 'Ajustes', texto: 'En Inicio tienes tu perfil, la tablet, los móviles, las preguntas, los atajos, la copia de seguridad y el historial.' },
]

export function Tutorial({ alCerrar, enviar }: { alCerrar: () => void; enviar: Enviar }) {
  const [i, setI] = useState(0)
  const [caja, setCaja] = useState<DOMRect | null>(null)
  const parada = PARADAS[i]
  useLayoutEffect(() => {
    const medir = () => {
      const el = document.querySelector(parada.sel)
      if (!el) return setCaja(null)
      el.scrollIntoView({ block: 'nearest' })
      setCaja(el.getBoundingClientRect())
    }
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [parada.sel])
  const cerrar = () => {
    enviar(null, { t: 'primeraVez', hecho: { tour: true } })
    alCerrar()
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar()
      if (e.key === 'ArrowRight') setI((x) => Math.min(PARADAS.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  const m = 6
  // El globo va debajo o al lado del elemento, sin salirse de la pantalla.
  const abajo = caja ? caja.bottom + 180 < innerHeight : true
  const left = caja ? Math.min(Math.max(12, caja.left), innerWidth - 352) : innerWidth / 2 - 170
  const top = caja ? (abajo ? caja.bottom + 12 : Math.max(12, caja.top - 172)) : innerHeight / 2 - 80
  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      {caja ? (
        <div
          className="pointer-events-none absolute rounded-lg ring-2 ring-sombrero transition-all duration-200"
          style={{ left: caja.left - m, top: caja.top - m, width: caja.width + m * 2, height: caja.height + m * 2, boxShadow: '0 0 0 9999px rgba(5,8,14,.72)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(5,8,14,.72)]" />
      )}
      <div className="absolute w-[340px] rounded-lg border border-filo bg-tinta p-4 shadow-2xl" style={{ left, top }}>
        <p className="text-xs text-niebla">
          {i + 1} de {PARADAS.length}
        </p>
        <h2 id="tour-titulo" className="font-display text-xl font-bold">
          {parada.titulo}
        </h2>
        <p className="mt-1 text-sm text-niebla">{parada.texto}</p>
        <div className="mt-3 flex items-center gap-2">
          <button className="text-sm text-niebla underline" onClick={cerrar}>
            Salir
          </button>
          {i > 0 && (
            <button className="boton ml-auto" onClick={() => setI(i - 1)}>
              Atrás
            </button>
          )}
          <button className={`boton boton-principal ${i === 0 ? 'ml-auto' : ''}`} onClick={() => (i < PARADAS.length - 1 ? setI(i + 1) : cerrar())} autoFocus>
            {i < PARADAS.length - 1 ? 'Siguiente' : 'Entendido'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ───────────── Modo sin spoilers ───────────── */

export function SeccionSpoilers({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.spoilers
  const [cap, setCap] = useState(String(s.cap))
  useEffect(() => setCap(String(s.cap)), [s.cap])
  const poner = (x: Partial<typeof s>) => enviar(null, { t: 'spoilers', spoilers: x })
  const arcoActual = [...v.sistema.arcosSpoiler].reverse().find((a) => a.capFin <= s.cap)
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Sin spoilers</h2>
        <label className={`ml-auto flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold ${s.activo ? 'border-berry/50 bg-berry/10' : 'border-filo text-niebla'}`}>
          <input type="checkbox" checked={s.activo} onChange={(e) => poner({ activo: e.target.checked })} />
          {s.activo ? `Activado: hasta el capítulo ${s.cap}` : 'Desactivado'}
        </label>
      </div>
      <p className="text-niebla">
        Los juegos solo usan lo que se sabe hasta ese capítulo: personajes que ya han salido, y su recompensa, afiliación, fruta, haki y estado de entonces. También arcos, islas y barcos. Vale para el azar, el buscador, OBS y los móviles.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="etiqueta">Hasta el capítulo</span>
          <input
            className="campo w-28"
            type="number"
            min={1}
            max={2000}
            value={cap}
            onChange={(e) => setCap(e.target.value)}
            onBlur={() => Number(cap) !== s.cap && poner({ cap: Number(cap) })}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </label>
        {v.sistema.arcosSpoiler.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="etiqueta">O hasta el final de un arco</span>
            <select className="campo w-auto" value={arcoActual?.capFin === s.cap ? String(s.cap) : ''} onChange={(e) => e.target.value && poner({ cap: Number(e.target.value) })}>
              <option value="">Elige un arco…</option>
              {v.sistema.arcosSpoiler.map((a) => (
                <option key={a.nombre} value={a.capFin}>
                  {a.nombre} (cap. {a.capFin})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="text-sm text-niebla">
        Las preguntas de tus CSV (Yonkoncurso, Quizz, Pasapalabra, Davy Back Fight) no llevan capítulo, así que no se filtran: revísalas tú. Lo que ya estaba en pantalla al activarlo no cambia hasta la siguiente ronda.
      </p>
    </section>
  )
}
