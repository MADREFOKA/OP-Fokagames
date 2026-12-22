import { useState } from 'react'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'

const PUENTE = {
  apagado: 'Conexión a distancia apagada: solo se puede entrar desde la misma wifi',
  abriendo: 'Abriendo la sala para móviles a distancia…',
  abierto: 'Abierta: se puede entrar desde cualquier sitio',
  error: 'Problema con la conexión a distancia',
}

/** Sala para los móviles de los jugadores: abrir, QR, quién está y echar. */
export function Sala({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.sala
  const j = v.sistema.jugar
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  const conectados = s.jugadores.filter((x) => x.conectado).length
  return (
    <section className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Móviles de los jugadores</h2>
        <span className="text-sm text-niebla">
          {conectados} de {s.jugadores.length} conectados
        </span>
        <div className="ml-auto flex gap-2">
          {s.abierta ? (
            <button className="boton" onClick={() => enviar(null, { t: 'salaAbrir', abierta: false })}>
              Cerrar sala
            </button>
          ) : (
            <button className="boton boton-principal" onClick={() => enviar(null, { t: 'salaAbrir', abierta: true })}>
              Abrir sala
            </button>
          )}
          <button className="boton" onClick={() => confirm('Se cambia el código y salen todos los jugadores. ¿Sala nueva?') && enviar(null, { t: 'salaNueva' })}>
            Sala nueva
          </button>
        </div>
      </div>

      {s.abierta ? (
        <div className="grid gap-5 md:grid-cols-[auto_1fr]">
          {local && <div className="size-44 rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: j.qr }} role="img" aria-label="QR para entrar en la sala" />}
          <div className="min-w-0 space-y-2">
            <p>
              Código: <strong className="font-display text-3xl tracking-[0.25em] text-berry">{s.codigo}</strong>
            </p>
            <p className="text-sm text-niebla">
              Para entrar desde cualquier sitio: escanea el QR o abre <span className="break-all text-papel">{j.url}</span>
            </p>
            {j.urlLan && (
              <p className="text-sm text-niebla">
                En la misma wifi, sin internet: <Spoiler texto={j.urlLan} />
              </p>
            )}
            <p className={`text-sm ${j.puente === 'error' ? 'text-berry' : 'text-niebla'}`}>
              {PUENTE[j.puente]}
              {j.error ? `: ${j.error}` : ''}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-niebla">Ábrela para los juegos que usan el móvil (Pulsador, El impostor y Adivina el personaje).</p>
      )}

      {s.jugadores.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {s.jugadores.map((x) => (
            <li key={x.id} className="flex items-center gap-2 rounded-full bg-white/8 py-1 pl-3 pr-1">
              <span className={`size-2 rounded-full ${x.conectado ? 'bg-acierto' : 'bg-white/30'}`} aria-label={x.conectado ? 'conectado' : 'desconectado'} />
              {x.nombre}
              <button className="rounded-full px-2 text-niebla hover:bg-white/10 hover:text-papel" aria-label={`Sacar a ${x.nombre}`} onClick={() => confirm(`¿Sacar a ${x.nombre} de la sala?`) && enviar(null, { t: 'salaEchar', id: x.id })}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** La IP del PC tapada, para que no salga en el directo; se ve al pulsar (y se vuelve a tapar al pulsar otra vez). */
function Spoiler({ texto }: { texto: string }) {
  const [ver, setVer] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setVer((x) => !x)}
      aria-label={ver ? 'Ocultar la dirección' : 'Ver la dirección de la red local'}
      title={ver ? 'Pulsa para ocultar' : 'Pulsa para ver'}
      className={`rounded px-1.5 py-0.5 font-mono transition ${ver ? 'bg-white/10 text-papel' : 'cursor-pointer bg-white/15 text-transparent blur-[5px] select-none hover:bg-white/25'}`}
    >
      {texto}
    </button>
  )
}
