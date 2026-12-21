import '../comun/estilos.css'
import { StrictMode, useEffect, useState, type ButtonHTMLAttributes } from 'react'
import { createRoot } from 'react-dom/client'
import { PanelAdivina, PanelImpostor } from './Moviles'
import { PanelOpening } from './Opening'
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
    <span className="flex items-center gap-2 text-sm text-niebla">
      <span className={`size-2.5 rounded-full ${color}`} aria-hidden />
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

function Contenido({ v, estado, enviar }: { v: VistaControl; estado: EstadoConexion; enviar: Enviar }) {
  const [pagina, setPagina] = useState<'juego' | 'chat' | 'diseno'>('juego')
  const verChat = pagina === 'chat'
  const setVerChat = (x: boolean) => setPagina(x ? 'chat' : 'juego')
  const activo = v.juegos.find((j) => j.id === v.juego)
  const elegir = (id: string | null) => {
    setPagina('juego')
    enviar(null, { t: 'elegirJuego', id })
  }
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr]">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 px-5 py-3">
        <button className="flex items-center gap-2 font-display text-xl font-extrabold" onClick={() => elegir(null)}>
          <img src="logo.png" alt="" className="size-8" />
          <span className="texto-atardecer">OP-Fokagames</span>
        </button>
        {(pagina !== 'juego' || activo) && <span className="font-display text-lg font-semibold">{pagina === 'chat' ? 'Chat' : pagina === 'diseno' ? 'Diseño de OBS' : activo!.nombre}</span>}
        <div className="ml-auto flex items-center gap-5">
          <button className="flex items-center gap-2 text-sm text-niebla hover:text-papel" onClick={() => setVerChat(true)}>
            <span className={`size-2.5 rounded-full ${puntoChat(v.sistema.chat)}`} aria-hidden />
            Chat
          </button>
          <span className="text-sm text-niebla" title="Fuentes de navegador de OBS conectadas">
            OBS: <strong className="text-papel">{v.sistema.pantallas.publica}</strong>
          </span>
          <span className="text-sm text-niebla" title="Paneles abiertos (PC y tablets)">
            Paneles: <strong className="text-papel">{v.sistema.pantallas.control}</strong>
          </span>
          <Punto estado={estado} />
        </div>
      </header>

      <div className={`grid min-h-0 content-start gap-4 p-4 ${pagina === 'diseno' ? 'lg:grid-cols-[13rem_1fr]' : 'lg:grid-cols-[13rem_1fr_24rem]'}`}>
        <nav aria-label="Juegos" className="flex gap-2 overflow-x-auto lg:flex-col">
          <BotonNav activo={pagina === 'juego' && v.juego === null} onClick={() => elegir(null)}>
            Inicio
          </BotonNav>
          <BotonNav activo={verChat} onClick={() => setVerChat(true)}>
            Chat
          </BotonNav>
          <BotonNav activo={pagina === 'diseno'} onClick={() => setPagina('diseno')}>
            Diseño de OBS
          </BotonNav>
          {v.juegos.map((j) => (
            <BotonNav key={j.id} activo={pagina === 'juego' && v.juego === j.id} disabled={!j.disponible} onClick={() => elegir(j.id)}>
              {j.nombre}
              {!j.disponible && <span className="ml-auto text-xs text-niebla">pronto</span>}
            </BotonNav>
          ))}
        </nav>

        <main className="min-w-0">
          {pagina === 'diseno' ? (
            <PanelDiseno v={v} enviar={enviar} />
          ) : verChat ? (
            <PanelChat v={v} enviar={enviar} />
          ) : (
            <>
              {v.juego === null && <Inicio v={v} enviar={enviar} />}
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
            </>
          )}
        </main>

        {pagina !== 'diseno' && (
          <aside className="hidden lg:block">
            <VistaPrevia />
          </aside>
        )}
      </div>
      <Avisos avisos={v.sistema.avisos} />
    </div>
  )
}

function BotonNav({ activo, children, ...p }: { activo: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      aria-current={activo ? 'page' : undefined}
      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        activo ? 'bg-white/12 text-papel ring-1 ring-berry/60' : 'text-niebla hover:bg-white/6 hover:text-papel'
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
