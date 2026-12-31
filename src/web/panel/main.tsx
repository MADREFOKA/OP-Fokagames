import '../comun/estilos.css'
import { StrictMode, useEffect, useState, type ButtonHTMLAttributes, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { PanelAdivina, PanelImpostor } from './Moviles'
import { PanelOpening } from './Opening'
import { PanelDraft, PanelLinea, PanelOdle, PanelRecompensa } from './Nuevos'
import { PanelBomba, PanelCodigo, PanelInterrogatorio } from './Grupo'
import { Asistente, logoPerfil, Tutorial } from './Bienvenida'
import { useColorPerfil } from '../comun/perfil'
import type { VistaControl } from '../../shared/protocolo'
import { guardarPin, useConexion, type EstadoConexion } from '../comun/conexion'
import { Inicio } from './Inicio'
import { PanelChat } from './Chat'
import { PanelFichas } from './Fichas'
import { PanelPulsador } from './Pulsador'
import { PanelDbf } from './Dbf'
import { PanelTop8, PanelTopLibre } from './Tops'
import { PanelPasapalabra } from './Pasapalabra'
import { PanelQuizz } from './Quizz'
import { PanelYonkoncurso } from './Yonkoncurso'
import { PanelVotacion } from './Votacion'
import { VistaPrevia } from './VistaPrevia'
import { PanelDiseno } from './Diseno'

export type Enviar = (juego: string | null, a: unknown) => void

function Punto({ estado }: { estado: EstadoConexion }) {
  const color = estado === 'conectado' ? 'bg-acierto' : estado === 'pin' ? 'bg-fallo' : 'bg-berry animate-pulse'
  const texto = { conectado: 'Conectado', conectando: 'Conectando…', reconectando: 'Reconectando…', pin: 'Falta el PIN' }[estado]
  return (
    <span className="ml-2 flex items-center gap-2 text-[0.8125rem] text-niebla" title="Conexión de este panel con la app">
      <span className={`size-2 rounded-full ${color}`} aria-hidden />
      {texto}
    </span>
  )
}

function PedirPin({ alEnviar }: { alEnviar: (pin: string) => void }) {
  const [pin, setPin] = useState('')
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <form
        className="panel w-full max-w-sm space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault()
          alEnviar(pin.trim())
        }}
      >
        <h1 className="font-display text-2xl font-bold">Entrar al panel</h1>
        <p className="text-niebla">Escribe el PIN que sale en el panel del PC (Inicio → Tablet), o escanea su QR.</p>
        <input
          className="campo text-center font-display text-2xl tracking-[0.4em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          aria-label="PIN de 6 cifras"
          autoFocus
        />
        <button className="boton boton-principal w-full" disabled={pin.length !== 6}>
          Entrar
        </button>
      </form>
    </main>
  )
}

function Panel() {
  const { vista, estado, enviar, reintentar } = useConexion('control')
  if (estado === 'pin')
    return (
      <PedirPin
        alEnviar={(pin) => {
          guardarPin(pin)
          reintentar()
        }}
      />
    )
  if (!vista) return <main className="grid min-h-dvh place-items-center text-niebla">Conectando con la app…</main>
  return <Contenido v={vista} estado={estado} enviar={enviar} />
}

/** El último aviso del núcleo (timeout hecho, fallo…), unos segundos. */
function Avisos({ avisos }: { avisos: VistaControl['sistema']['avisos'] }) {
  const ultimo = avisos.at(-1)
  const [visto, setVisto] = useState(0)
  useEffect(() => {
    if (!ultimo || ultimo.id === visto) return
    const t = setTimeout(() => setVisto(ultimo.id), 7000)
    return () => clearTimeout(t)
  }, [ultimo, visto])
  if (!ultimo || ultimo.id === visto || Date.now() - ultimo.cuando > 15000) return null
  return (
    <div role="status" className="panel fixed bottom-5 left-1/2 z-50 -translate-x-1/2 px-5 py-3 font-semibold">
      {ultimo.texto}
      <button className="ml-4 text-niebla" onClick={() => setVisto(ultimo.id)} aria-label="Cerrar aviso">
        ✕
      </button>
    </div>
  )
}

function puntoChat(c: VistaControl['sistema']['chat']) {
  const est = [c.twitch.estado, c.kick.estado]
  if (est.includes('conectado')) return 'bg-acierto'
  if (est.some((e) => e === 'reconectando' || e === 'conectando' || e === 'esperando-codigo')) return 'bg-berry'
  return 'bg-white/30'
}

/** Modo directo: una ventana pequeña (siempre encima en la app) con solo los controles de la partida. */
const COMPACTO = new URLSearchParams(location.search).has('compacto')

function abrirDirecto() {
  window.open('/panel?compacto=1', 'opf-directo', 'popup,width=480,height=820')
}

function Contenido({ v, estado, enviar }: { v: VistaControl; estado: EstadoConexion; enviar: Enviar }) {
  const [pagina, setPagina] = useState<'juego' | 'chat' | 'diseno'>('juego')
  const verChat = pagina === 'chat'
  const setVerChat = (x: boolean) => setPagina(x ? 'chat' : 'juego')
  const activo = v.juegos.find((j) => j.id === v.juego)
  const elegir = (id: string | null) => {
    setPagina('juego')
    enviar(null, { t: 'elegirJuego', id })
  }
  useColorPerfil(v.perfil.color)
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  const [asistente, setAsistente] = useState(() => local && !COMPACTO && !v.primeraVez.asistente)
  const [tour, setTour] = useState(false)
  useEffect(() => {
    const abrir = (e: Event) => ((e as CustomEvent).detail === 'tour' ? (elegir(null), setTour(true)) : setAsistente(true))
    addEventListener('opf-bienvenida', abrir)
    return () => removeEventListener('opf-bienvenida', abrir)
  })
  const titulo = pagina === 'chat' ? 'Chat' : pagina === 'diseno' ? 'Diseño de OBS' : (activo?.nombre ?? 'Inicio')
  const grupos = GRUPOS.map((g) => ({ ...g, juegos: g.ids.map((id) => v.juegos.find((j) => j.id === id)).filter((j) => !!j) }))
  const sueltos = v.juegos.filter((j) => !GRUPOS.some((g) => g.ids.includes(j.id)))
  const obs = v.sistema.pantallas.publica
  return (
    <div className={`grid min-h-dvh grid-rows-[auto_1fr] ${COMPACTO ? 'compacto' : ''}`}>
      {COMPACTO && (
        <header className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-filo bg-mar/95 px-3 backdrop-blur">
          <span className="size-2 shrink-0 rounded-full bg-sombrero shadow-[0_0_8px_var(--sombrero)]" aria-hidden />
          <label className="sr-only" htmlFor="directo-juego">Juego</label>
          <select
            id="directo-juego"
            className="campo h-8 min-w-0 flex-1 py-0 font-display text-lg font-semibold"
            value={v.juego ?? ''}
            onChange={(e) => elegir(e.target.value || null)}
          >
            <option value="">Elige un juego…</option>
            {GRUPOS.map((g) => (
              <optgroup key={g.nombre} label={g.nombre}>
                {g.ids.map((id) => v.juegos.find((j) => j.id === id)).filter((j) => !!j && j.disponible).map((j) => (
                  <option key={j!.id} value={j!.id}>
                    {j!.nombre}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <Piloto encendido={obs > 0} rojo titulo="Fuentes de navegador de OBS conectadas">
            OBS
          </Piloto>
          <Punto estado={estado} />
        </header>
      )}
      <header className="solo-completo sticky top-0 z-40 flex h-13 items-center gap-4 border-b border-filo bg-mar/95 px-4 backdrop-blur">
        <button className="flex items-center gap-2.5" onClick={() => elegir(null)} aria-label="Ir a Inicio">
          <img src={logoPerfil(v.perfil)} alt="" className="size-7 object-contain" />
          <span className="font-display text-xl font-bold tracking-wide">{v.perfil.nombre || 'OP-Fokagames'}</span>
        </button>
        <span className="h-5 w-px bg-filo" aria-hidden />
        <h1 className="truncate font-display text-xl font-semibold text-niebla">{titulo}</h1>
        <div className="ml-auto flex items-center gap-2" data-tour="pilotos">
          <button className="boton h-7 px-2.5 text-[0.8125rem]" onClick={abrirDirecto} title="Ventana pequeña, siempre encima, con solo los controles de la partida">
            Modo directo
          </button>
          {v.spoilers.activo && (
            <button onClick={() => elegir(null)} title="Modo sin spoilers (en Inicio)">
              <span className="flex h-7 items-center gap-2 rounded-md border border-berry/50 bg-berry/10 px-2.5 text-[0.8125rem] font-semibold">Sin spoilers · cap. {v.spoilers.cap}</span>
            </button>
          )}
          <Piloto encendido={obs > 0} rojo titulo="Fuentes de navegador de OBS conectadas">
            {obs > 0 ? `OBS${obs > 1 ? ` ×${obs}` : ''}` : 'OBS sin conectar'}
          </Piloto>
          <button onClick={() => setVerChat(true)} className="rounded-md" title="Ver el chat">
            <Piloto encendido={puntoChat(v.sistema.chat) === 'bg-acierto'} aviso={puntoChat(v.sistema.chat) === 'bg-berry'}>
              Chat
            </Piloto>
          </button>
          <Piloto encendido={v.sistema.pantallas.control > 1} titulo="Paneles abiertos (este PC y tablets)">
            {v.sistema.pantallas.control > 1 ? `Tablets ×${v.sistema.pantallas.control - 1}` : 'Sin tablets'}
          </Piloto>
          <Punto estado={estado} />
        </div>
      </header>

      <div className={`grid min-h-0 ${COMPACTO ? '' : pagina === 'diseno' ? 'lg:grid-cols-[14.5rem_1fr]' : 'lg:grid-cols-[14.5rem_1fr_minmax(20rem,26rem)]'}`}>
        <nav aria-label="Secciones" data-tour="menu" className="solo-completo flex gap-1 overflow-x-auto border-b border-filo bg-tinta px-3 py-3 lg:sticky lg:top-13 lg:h-[calc(100dvh-3.25rem)] lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
          <BotonNav activo={pagina === 'juego' && v.juego === null} onClick={() => elegir(null)}>
            Inicio
          </BotonNav>
          <BotonNav activo={verChat} onClick={() => setVerChat(true)} data-tour="chat">
            Chat
          </BotonNav>
          <BotonNav activo={pagina === 'diseno'} onClick={() => setPagina('diseno')} data-tour="diseno">
            Diseño de OBS
          </BotonNav>
          {[...grupos, ...(sueltos.length ? [{ nombre: 'Otros', color: '#9aa6b8', ids: [], juegos: sueltos }] : [])].map((g) =>
            g.juegos.length ? (
              <div
                key={g.nombre}
                className="flex shrink-0 gap-1 border-l-2 pl-1 lg:mt-4 lg:flex-col lg:rounded-r-md lg:pt-1.5 lg:pb-1"
                style={{ borderColor: g.color, background: `linear-gradient(90deg, ${g.color}14, transparent 70%)` }}
                role="group"
                aria-label={g.nombre}
              >
                <p className="hidden items-center gap-2 px-2 pb-1 text-[0.8125rem] font-semibold lg:flex" style={{ color: g.color }}>
                  <span className="size-2 rounded-[2px]" style={{ background: g.color }} aria-hidden />
                  {g.nombre}
                </p>
                {g.juegos.map((j) => (
                  <BotonNav key={j.id} color={g.color} activo={pagina === 'juego' && v.juego === j.id} disabled={!j.disponible} onClick={() => elegir(j.id)}>
                    {j.nombre}
                    {!j.disponible && <span className="ml-auto text-xs text-niebla">pronto</span>}
                  </BotonNav>
                ))}
              </div>
            ) : null,
          )}
        </nav>

        <main className={`min-w-0 ${COMPACTO ? 'p-3' : 'p-4 lg:p-6'}`}>
          <div className="mx-auto max-w-[68rem]">
          {pagina === 'diseno' ? (
            <PanelDiseno v={v} enviar={enviar} />
          ) : verChat ? (
            <PanelChat v={v} enviar={enviar} />
          ) : (
            <>
              {v.juego === null && (COMPACTO ? <p className="py-10 text-center text-niebla">Elige arriba el juego que vas a llevar en directo.</p> : <Inicio v={v} enviar={enviar} />)}
              {v.juego === 'fichas' && <PanelFichas v={v} enviar={enviar} />}
              {v.juego === 'votacion' && <PanelVotacion v={v} enviar={enviar} />}
              {v.juego === 'pulsador' && <PanelPulsador v={v} enviar={enviar} />}
              {v.juego === 'yonkoncurso' && <PanelYonkoncurso v={v} enviar={enviar} />}
              {v.juego === 'quizz' && <PanelQuizz v={v} enviar={enviar} />}
              {v.juego === 'pasapalabra' && <PanelPasapalabra v={v} enviar={enviar} />}
              {v.juego === 'davybackfight' && <PanelDbf v={v} enviar={enviar} />}
              {v.juego === 'top8' && <PanelTop8 v={v} enviar={enviar} />}
              {v.juego === 'toplibre' && <PanelTopLibre v={v} enviar={enviar} />}
              {v.juego === 'impostor' && <PanelImpostor v={v} enviar={enviar} />}
              {v.juego === 'adivina' && <PanelAdivina v={v} enviar={enviar} />}
              {v.juego === 'opening' && <PanelOpening v={v} enviar={enviar} />}
              {v.juego === 'draft' && <PanelDraft v={v} enviar={enviar} />}
              {v.juego === 'interrogatorio' && <PanelInterrogatorio v={v} enviar={enviar} />}
              {v.juego === 'codigo' && <PanelCodigo v={v} enviar={enviar} />}
              {v.juego === 'bomba' && <PanelBomba v={v} enviar={enviar} />}
              {v.juego === 'odle' && <PanelOdle v={v} enviar={enviar} />}
              {v.juego === 'linea' && <PanelLinea v={v} enviar={enviar} />}
              {v.juego === 'recompensa' && <PanelRecompensa v={v} enviar={enviar} />}
            </>
          )}
          </div>
        </main>

        {pagina !== 'diseno' && !COMPACTO && (
          <aside className="hidden border-l border-filo p-4 lg:block" data-tour="previa">
            {(() => {
              // Si el presentador juega a Adivina el personaje y OBS enseña los personajes, la vista previa los destaparía.
              const ad = v.juego === 'adivina' ? (v.control.adivina as { presentadorJuega?: boolean; verPersonajes?: boolean } | undefined) : undefined
              return ad?.presentadorJuega && ad.verPersonajes ? (
                <section className="sticky top-[4.25rem] space-y-2">
                  <h2 className="font-display text-lg font-semibold">Salida de OBS</h2>
                  <p className="rounded-lg border border-filo p-4 text-sm text-niebla">Oculta porque juegas tú y OBS está enseñando los personajes.</p>
                </section>
              ) : (
                <VistaPrevia />
              )
            })()}
          </aside>
        )}
      </div>
      <Avisos avisos={v.sistema.avisos} />
      {asistente && (
        <Asistente
          v={v}
          enviar={enviar}
          alCerrar={() => setAsistente(false)}
          alAbrirJuego={(id) => elegir(id)}
          alAbrirChat={() => setVerChat(true)}
          alEmpezarTour={() => {
            elegir(null)
            setTour(true)
          }}
        />
      )}
      {tour && <Tutorial enviar={enviar} alCerrar={() => setTour(false)} />}
    </div>
  )
}

/** Grupos del menú lateral (por cómo se juega). */
/** Secciones del menú; cada una con su color para distinguirlas de un vistazo. */
const GRUPOS = [
  { nombre: 'Concursos', color: '#e3a63b', ids: ['yonkoncurso', 'quizz', 'pasapalabra', 'davybackfight'] },
  { nombre: 'Rankings', color: '#a98bf0', ids: ['top8', 'toplibre', 'draft'] },
  { nombre: 'Juegos grupales', color: '#3cbfa4', ids: ['impostor', 'adivina', 'interrogatorio', 'codigo', 'bomba', 'linea', 'recompensa', 'pulsador'] },
  { nombre: 'Con el chat', color: '#5b9cf0', ids: ['opening', 'odle', 'votacion'] },
  { nombre: 'En pantalla', color: '#9aa6b8', ids: ['fichas'] },
]

/** Piloto de estado, como los de una mesa de realización: rojo = en directo (OBS), verde = conectado. */
function Piloto({ encendido, rojo, aviso, titulo, children }: { encendido: boolean; rojo?: boolean; aviso?: boolean; titulo?: string; children: React.ReactNode }) {
  const on = encendido ? (rojo ? 'border-sombrero/60 bg-sombrero/15 text-papel' : 'border-acierto/40 bg-acierto/10 text-papel') : aviso ? 'border-berry/40 text-papel' : 'border-filo text-niebla'
  const luz = encendido ? (rojo ? 'bg-sombrero shadow-[0_0_8px_var(--sombrero)]' : 'bg-acierto') : aviso ? 'bg-berry' : 'bg-white/25'
  return (
    <span className={`flex h-7 items-center gap-2 rounded-md border px-2.5 text-[0.8125rem] font-semibold ${on}`} title={titulo}>
      <span className={`size-2 rounded-full ${luz}`} aria-hidden />
      {children}
    </span>
  )
}

function BotonNav({ activo, color, children, ...p }: { activo: boolean; color?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      style={activo && color ? ({ '--marca': color } as CSSProperties) : undefined}
      aria-current={activo ? 'page' : undefined}
      className={`relative flex min-h-9 shrink-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-left leading-tight text-[0.9375rem] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        activo ? 'bg-tinta-2 text-papel before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-[var(--marca,var(--sombrero))]' : 'text-niebla hover:bg-white/5 hover:text-papel'
      }`}
    >
      {children}
    </button>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Panel />
  </StrictMode>,
)
