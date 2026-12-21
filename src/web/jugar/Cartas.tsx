import { useState } from 'react'
import type { VistaImpostorJugador } from '../../shared/juegos/impostor'
import type { VistaAdivinaJugador } from '../../shared/juegos/adivina'

type Mini = { nombre: string; imagen: string | null }

function Foto({ p, className = '' }: { p: Mini; className?: string }) {
  return p.imagen ? (
    <img src={p.imagen} alt="" className={`aspect-square w-full rounded-xl bg-white/5 object-cover object-top ${className}`} />
  ) : (
    <div className={`grid aspect-square w-full place-items-center rounded-xl bg-white/5 font-display text-5xl text-niebla ${className}`}>?</div>
  )
}

/** Carta del impostor: se tapa y se destapa con el dedo, para que no la vea quien esté al lado. */
function Carta({ v }: { v: VistaImpostorJugador }) {
  const [ver, setVer] = useState(false)
  const c = v.carta
  if (!c) return null
  return (
    <button
      className="panel w-full max-w-xs space-y-3 p-5 select-none"
      onPointerDown={() => setVer(true)}
      onPointerUp={() => setVer(false)}
      onPointerLeave={() => setVer(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!ver ? (
        <div className="grid aspect-[3/4] place-items-center text-niebla">
          <div className="space-y-2">
            <img src="logo.png" alt="" className="mx-auto size-20 opacity-70" />
            <p className="font-display text-xl">Mantén pulsado para ver tu carta</p>
          </div>
        </div>
      ) : c.impostor && c.pista ? (
        <div className="grid aspect-[3/4] place-items-center">
          <div className="space-y-3">
            <p className="font-display text-4xl font-extrabold text-red-400">Eres el impostor</p>
            <p className="etiqueta">Pista</p>
            <p className="text-xl">{c.pista}</p>
          </div>
        </div>
      ) : c.personaje ? (
        <div className="space-y-3">
          <Foto p={c.personaje} />
          <p className="font-display text-3xl font-extrabold">{c.personaje.nombre}</p>
        </div>
      ) : null}
    </button>
  )
}

export function Impostor({ v, jugar }: { v: VistaImpostorJugador; jugar: (a: unknown) => void }) {
  if (v.fase === 'lobby' || !v.enPartida)
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">El impostor</p>
        <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que el presentador reparta las cartas…' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
      </div>
    )
  const nombre = (i: number | null) => (i === null ? '' : v.jugadores[i]?.nombre ?? '')
  return (
    <div className="w-full max-w-sm space-y-5">
      {v.fuera && <p className="rounded-lg bg-red-500/15 p-2 font-bold text-red-300">Te han echado. Ya no votas.</p>}
      {v.fase === 'ronda' && (
        <p className="text-lg">
          Ronda {v.ronda} · empieza <strong className="text-berry">{v.habla === v.yo ? 'tú' : nombre(v.habla)}</strong>
        </p>
      )}
      {v.fase !== 'votar' && <Carta v={v} />}
      {v.fase === 'votar' && (
        <div className="space-y-3">
          <p className="font-display text-2xl font-bold">{v.fuera ? 'Votando…' : v.miVoto === null ? '¿A quién echáis?' : `Has votado a ${nombre(v.miVoto)}`}</p>
          <div className="grid grid-cols-2 gap-2">
            {v.jugadores.map((j, i) =>
              j.fuera || i === v.yo ? null : (
                <button
                  key={i}
                  disabled={v.fuera}
                  onClick={() => jugar({ t: 'voto', a: i })}
                  className={`boton py-4 text-lg ${v.miVoto === i ? 'boton-principal' : ''}`}
                >
                  {j.nombre}
                  {j.votado && <span className="ml-1 text-xs text-niebla">✓</span>}
                </button>
              ),
            )}
          </div>
          <p className="text-sm text-niebla">Puedes cambiar el voto hasta que voten todos.</p>
        </div>
      )}
      {v.fase === 'resultado' && v.ultimo && (
        <div className="panel space-y-2 p-4">
          {v.ultimo.expulsado === null ? (
            <p className="text-xl">Empate: no sale nadie.</p>
          ) : (
            <p className="text-xl">
              Sale <strong>{nombre(v.ultimo.expulsado)}</strong>. {v.ultimo.eraImpostor ? 'Era impostor.' : 'Era inocente.'}
            </p>
          )}
          {v.ganan && (
            <>
              <p className={`font-display text-3xl font-extrabold ${v.ganan === 'inocentes' ? 'text-green-400' : 'text-red-400'}`}>
                Ganan los {v.ganan}
              </p>
              {v.solucion && (
                <p className="text-niebla">
                  {v.solucion.impostores.length > 1 ? 'Impostores' : 'Impostor'}: {v.solucion.impostores.map(nombre).join(' y ')} · personaje: {v.solucion.secreto?.nombre}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function Adivina({ v, jugar }: { v: VistaAdivinaJugador; jugar: (a: unknown) => void }) {
  const [verOcultos, setVerOcultos] = useState(false)
  if (v.fase === 'lobby' || !v.enPartida)
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">Adivina el personaje</p>
        <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que el presentador reparta los personajes…' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
      </div>
    )
  const ocultos = v.otros.filter((o) => o.oculto).length
  return (
    <div className="w-full max-w-md space-y-4">
      <div className="panel space-y-2 p-4">
        {v.acertado !== null && v.miPersonaje ? (
          <>
            <p className="font-display text-2xl font-bold text-green-400">¡Acertado! ({v.acertado}º)</p>
            <p className="text-lg">Eras {v.miPersonaje.nombre}</p>
            {v.fase !== 'fin' && (
              <button className="text-sm text-niebla underline" onClick={() => jugar({ t: 'acertado', si: false })}>
                Me he equivocado, deshacer
              </button>
            )}
          </>
        ) : v.fase === 'fin' && v.miPersonaje ? (
          <p className="text-lg">Eras <strong>{v.miPersonaje.nombre}</strong></p>
        ) : (
          <>
            <p className="text-niebla">Pregunta para adivinar quién eres.{v.turno === v.yo && <strong className="text-berry"> Te toca.</strong>}</p>
            <button className="boton boton-principal w-full py-4 text-xl" onClick={() => jugar({ t: 'acertado', si: true })}>
              ¡He acertado el mío!
            </button>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {v.otros.map((o, i) =>
          o.yo || (o.oculto && !verOcultos) ? null : (
            <div key={i} className={`panel space-y-1 p-2 ${o.oculto ? 'opacity-50' : ''} ${v.turno === i ? 'ring-2 ring-berry' : ''}`}>
              {o.personaje && <Foto p={o.personaje} />}
              <p className="font-bold leading-tight">{o.personaje?.nombre}</p>
              <p className="text-xs text-niebla">
                {o.nombre}
                {o.acertado !== null && <span className="text-green-400"> · lo ha acertado</span>}
              </p>
              <button className="w-full rounded-md bg-white/10 py-1 text-sm" onClick={() => jugar({ t: 'ocultar', i, si: !o.oculto })}>
                {o.oculto ? 'Mostrar' : 'Ocultar'}
              </button>
            </div>
          ),
        )}
      </div>
      {ocultos > 0 && (
        <button className="text-sm text-niebla underline" onClick={() => setVerOcultos((x) => !x)}>
          {verOcultos ? 'Esconder los ocultos' : `Ver los ocultos (${ocultos})`}
        </button>
      )}
    </div>
  )
}
