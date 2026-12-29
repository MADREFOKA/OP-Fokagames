import '../comun/estilos.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { limpiarNombre } from '../../shared/sala'
import type { VistaPulsadorJugador } from '../../shared/juegos/pulsador'
import { Adivina, Bomba, Codigo, Impostor, Interrogatorio, Linea, Recompensa } from './Cartas'
import type { VistaIntJugador } from '../../shared/juegos/interrogatorio'
import type { VistaCodigoJugador } from '../../shared/juegos/codigo'
import type { VistaBombaJugador } from '../../shared/juegos/bomba'
import { useColorPerfil } from '../comun/perfil'
import type { VistaLineaJugador } from '../../shared/juegos/linea'
import type { VistaRecompensaJugador } from '../../shared/juegos/recompensa'
import type { VistaImpostorJugador } from '../../shared/juegos/impostor'
import type { VistaAdivinaJugador } from '../../shared/juegos/adivina'
import { guardarNombre, nombreGuardado, parametros, useJugador, type EstadoJugador } from './conexion'

const TEXTO: Record<EstadoJugador, string> = {
  conectando: 'Entrando en la sala…',
  conectado: '',
  reconectando: 'Se ha cortado la conexión. Reconectando…',
  'sin-sala': 'No encuentro la sala. ¿El código está bien y la app está abierta? Lo sigo intentando…',
  cerrada: 'La sala está cerrada ahora mismo. Esperando a que la abran…',
  llena: 'La sala está llena.',
  echado: 'El presentador te ha sacado de la sala.',
}

function PedirNombre({ alEntrar }: { alEntrar: (n: string) => void }) {
  const [n, setN] = useState(nombreGuardado())
  const { codigo } = parametros()
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <form
        className="panel w-full max-w-sm space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault()
          const l = limpiarNombre(n)
          if (!l) return
          guardarNombre(l)
          alEntrar(l)
        }}
      >
        <img src="logo.png" alt="" className="mx-auto size-24" />
        <h1 className="text-center font-display text-3xl font-extrabold texto-atardecer">OP-Fokagames</h1>
        {codigo && (
          <p className="text-niebla">
            Sala <strong className="font-display tracking-[0.2em] text-berry">{codigo}</strong>
          </p>
        )}
        <label className="block space-y-1">
          <span className="etiqueta">Tu nombre</span>
          <input className="campo text-lg" maxLength={20} autoComplete="nickname" value={n} onChange={(e) => setN(e.target.value)} autoFocus />
        </label>
        <button className="boton boton-principal w-full text-lg" disabled={!limpiarNombre(n)}>
          Entrar
        </button>
      </form>
    </main>
  )
}

function Pulsador({ v, jugar }: { v: VistaPulsadorJugador; jugar: (a: unknown) => void }) {
  const texto = v.bloqueado ? 'Has fallado esta' : v.puesto ? (v.puesto === 1 ? '¡Primero!' : `${v.puesto}º`) : v.abierto ? '¡PULSA!' : 'Espera…'
  const activo = v.abierto && !v.puesto && !v.bloqueado
  return (
    <button
      onPointerDown={() => activo && jugar({ t: 'pulsar' })}
      disabled={!activo}
      className={`grid aspect-square w-full max-w-sm place-items-center rounded-full font-display text-5xl font-extrabold shadow-2xl transition-transform active:scale-95 ${
        activo ? 'boton-principal' : v.puesto === 1 ? 'bg-berry text-mar' : 'bg-white/10 text-niebla'
      }`}
    >
      {texto}
    </button>
  )
}

function Sala({ nombre, cambiarNombre }: { nombre: string; cambiarNombre: () => void }) {
  const { vista, estado, jugar } = useJugador(nombre)
  useColorPerfil(vista?.perfil?.color)
  const p = vista?.perfil
  return (
    <main className="flex min-h-dvh flex-col p-5">
      {p?.nombre && (
        <div className="mb-3 flex items-center gap-2.5">
          {p.logo && /^(https?:|app:)/.test(p.logo) ? <img src={p.logo.startsWith('app:') ? p.logo.slice(4) : p.logo} alt="" className="size-8 rounded" /> : <img src="logo.png" alt="" className="size-8" />}
          <span className="font-display text-xl font-bold">{p.nombre}</span>
          {(p.twitch || p.kick) && (
            <span className="ml-auto flex gap-2 text-sm">
              {p.twitch && <a className="text-niebla underline" href={`https://twitch.tv/${p.twitch}`} target="_blank" rel="noreferrer">Twitch</a>}
              {p.kick && <a className="text-niebla underline" href={`https://kick.com/${p.kick}`} target="_blank" rel="noreferrer">Kick</a>}
            </span>
          )}
        </div>
      )}
      <header className="flex items-center gap-3 text-sm text-niebla">
        <span>
          {vista ? (
            <>
              Sala <strong className="font-display tracking-[0.15em] text-berry">{vista.codigo}</strong> · {vista.yo.nombre}
            </>
          ) : (
            nombre
          )}
        </span>
        <button className="ml-auto underline" onClick={cambiarNombre}>
          Cambiar nombre
        </button>
      </header>
      <section className="grid flex-1 place-items-center py-6 text-center">
        {estado !== 'conectado' || !vista ? (
          <p className="max-w-xs text-lg text-niebla" role="status">
            {TEXTO[estado]}
          </p>
        ) : vista.juego === 'pulsador' && vista.privada ? (
          <Pulsador v={vista.privada as VistaPulsadorJugador} jugar={jugar} />
        ) : vista.juego === 'impostor' && vista.privada ? (
          <Impostor v={vista.privada as VistaImpostorJugador} jugar={jugar} />
        ) : vista.juego === 'interrogatorio' && vista.privada ? (
          <Interrogatorio v={vista.privada as VistaIntJugador} jugar={jugar} />
        ) : vista.juego === 'codigo' && vista.privada ? (
          <Codigo v={vista.privada as VistaCodigoJugador} jugar={jugar} />
        ) : vista.juego === 'bomba' && vista.privada ? (
          <Bomba v={vista.privada as VistaBombaJugador} jugar={jugar} />
        ) : vista.juego === 'linea' && vista.privada ? (
          <Linea v={vista.privada as VistaLineaJugador} jugar={jugar} />
        ) : vista.juego === 'recompensa' && vista.privada ? (
          <Recompensa v={vista.privada as VistaRecompensaJugador} jugar={jugar} />
        ) : vista.juego === 'adivina' && vista.privada ? (
          <Adivina v={vista.privada as VistaAdivinaJugador} jugar={jugar} />
        ) : (
          <div className="space-y-2">
            <p className="font-display text-2xl font-bold">Estás dentro</p>
            <p className="text-niebla">{vista.nombreJuego ? `Ahora: ${vista.nombreJuego}. Este juego se sigue en el directo.` : 'Esperando a que empiece un juego…'}</p>
          </div>
        )}
      </section>
    </main>
  )
}

function Jugar() {
  const [nombre, setNombre] = useState<string | null>(() => (new URLSearchParams(location.search).has('nombre') ? null : nombreGuardado() || null))
  if (!nombre) return <PedirNombre alEntrar={setNombre} />
  return <Sala key={nombre} nombre={nombre} cambiarNombre={() => setNombre(null)} />
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Jugar />
  </StrictMode>,
)
