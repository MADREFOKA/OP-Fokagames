import { useState } from 'react'
import type { VistaImpostorJugador } from '../../shared/juegos/impostor'
import type { VistaAdivinaJugador } from '../../shared/juegos/adivina'
import type { VistaLineaJugador } from '../../shared/juegos/linea'
import { leerCantidad, type VistaRecompensaJugador } from '../../shared/juegos/recompensa'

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
          o.yo || o.oculto ? null : (
            <div key={i} className={`panel space-y-1 p-2 ${v.turno === i ? 'ring-2 ring-berry' : ''}`}>
              {o.personaje && <Foto p={o.personaje} />}
              <p className="font-bold leading-tight">{o.personaje?.nombre}</p>
              <p className="text-xs text-niebla">
                {o.nombre}
                {o.acertado !== null && <span className="text-green-400"> · lo ha acertado</span>}
              </p>
              <button className="w-full rounded-md bg-white/10 py-1 text-sm" onClick={() => jugar({ t: 'ocultar', i, si: true })}>
                Ocultar
              </button>
            </div>
          ),
        )}
      </div>
      {ocultos > 0 && (
        <div className="space-y-1.5 text-left">
          <p className="etiqueta">Ocultos ({ocultos})</p>
          <ul className="flex flex-wrap gap-1.5">
            {v.otros.map((o, i) =>
              o.oculto ? (
                <li key={i}>
                  <button className="flex items-center gap-1.5 rounded-md border border-filo px-2.5 py-1.5 text-sm" onClick={() => jugar({ t: 'ocultar', i, si: false })}>
                    <span className="font-semibold">{o.personaje?.nombre ?? o.nombre}</span>
                    <span className="text-niebla">({o.nombre}) · Mostrar</span>
                  </button>
                </li>
              ) : null,
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ───────────── Ordena la línea temporal ───────────── */

export function Linea({ v, jugar }: { v: VistaLineaJugador; jugar: (a: unknown) => void }) {
  const [orden, setOrden] = useState<number[]>([])
  const [ronda, setRonda] = useState(0)
  if (ronda !== v.ronda) {
    setRonda(v.ronda)
    setOrden(v.enviado ?? v.items.map((_, i) => i))
  }
  if (v.fase === 'parado' || !v.items.length) return <p className="text-niebla">Esperando a que el presentador saque la primera ronda…</p>
  const mover = (pos: number, d: number) => {
    const o = [...orden]
    const j = pos + d
    if (j < 0 || j >= o.length) return
    ;[o[pos], o[j]] = [o[j], o[pos]]
    setOrden(o)
  }
  const revelado = v.fase === 'revelado'
  const cambiado = !v.enviado || v.enviado.some((x, i) => x !== orden[i])
  return (
    <div className="w-full max-w-sm space-y-3">
      <p className="font-display text-2xl font-bold">{revelado ? (v.resultado ? `${v.resultado.bien} de ${v.items.length} en su sitio` : 'No has enviado tu orden') : 'De antes a después'}</p>
      <p className="text-sm text-niebla">{revelado ? `Llevas ${v.puntos} puntos.` : 'Ordena por su primera aparición en el manga: lo primero, arriba.'}</p>
      <ol className="space-y-1.5">
        {(revelado ? (v.enviado ?? orden) : orden).map((i, pos) => {
          const x = v.items[i]
          const bien = revelado && v.bueno?.[pos]?.i === i
          return (
            <li key={x.id} className={`panel flex items-center gap-2 p-2 text-left ${revelado ? (bien ? 'ring-1 ring-acierto' : 'ring-1 ring-fallo/60') : ''}`}>
              <span className="w-5 text-center font-display font-bold text-niebla">{pos + 1}</span>
              {x.imagen ? <img src={x.imagen} alt="" className="size-11 shrink-0 rounded object-cover object-top" /> : <span className="size-11 shrink-0 rounded bg-white/5" />}
              <span className="min-w-0 flex-1 truncate font-semibold">{x.nombre}</span>
              {!revelado && (
                <span className="flex gap-1">
                  <button className="boton size-10 p-0" disabled={pos === 0} onClick={() => mover(pos, -1)} aria-label={`Subir ${x.nombre}`}>
                    ▲
                  </button>
                  <button className="boton size-10 p-0" disabled={pos === orden.length - 1} onClick={() => mover(pos, 1)} aria-label={`Bajar ${x.nombre}`}>
                    ▼
                  </button>
                </span>
              )}
              {revelado && v.bueno && <span className="text-xs text-niebla">cap. {v.bueno.find((b) => b.i === i)?.cap}</span>}
            </li>
          )
        })}
      </ol>
      {!revelado && (
        <button className="boton boton-principal w-full py-3 text-lg" disabled={!cambiado} onClick={() => jugar({ t: 'orden', orden })}>
          {v.enviado && !cambiado ? 'Enviado ✓' : v.enviado ? 'Enviar el cambio' : 'Enviar mi orden'}
        </button>
      )}
    </div>
  )
}

/* ───────────── ¿Cuánto vale su recompensa? ───────────── */

export function Recompensa({ v, jugar }: { v: VistaRecompensaJugador; jugar: (a: unknown) => void }) {
  const [t, setT] = useState('')
  if (v.fase === 'parado' || !v.personaje) return <p className="text-niebla">Esperando al siguiente personaje…</p>
  const n = leerCantidad(t)
  return (
    <div className="w-full max-w-sm space-y-3">
      <div className="panel space-y-2 p-3">
        {v.personaje.imagen && <img src={v.personaje.imagen} alt="" className="aspect-[4/3] w-full rounded object-cover object-top" />}
        <p className="font-display text-2xl font-bold">{v.personaje.nombre}</p>
      </div>
      {v.fase === 'apostando' ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (n) jugar({ t: 'apostar', cantidad: n })
          }}
        >
          <label className="block space-y-1 text-left">
            <span className="etiqueta">¿Cuánto vale su recompensa? {v.sinPasarse && '(sin pasarse)'}</span>
            <input className="campo text-lg" inputMode="decimal" placeholder="p. ej. 1500 millones" value={t} onChange={(e) => setT(e.target.value)} />
          </label>
          <p className="text-sm text-niebla">{n ? `${n.toLocaleString('es-ES')} ฿` : 'Escribe la cifra (vale «1500 millones» o «1,5 mil millones»).'}</p>
          <button className="boton boton-principal w-full py-3 text-lg" disabled={!n}>
            {v.mia ? 'Cambiar mi apuesta' : 'Apostar'}
          </button>
          {v.mia !== null && <p className="text-sm text-acierto">Tu apuesta: {v.mia.toLocaleString('es-ES')} ฿</p>}
        </form>
      ) : (
        <div className="panel space-y-1 p-4">
          <p className="etiqueta">Su recompensa</p>
          <p className="font-display text-3xl font-bold text-berry">{v.real?.toLocaleString('es-ES')} ฿</p>
          <p className={v.gano ? 'font-bold text-acierto' : 'text-niebla'}>{v.gano ? '¡Has sido el que más se ha acercado!' : v.mia ? `Dijiste ${v.mia.toLocaleString('es-ES')} ฿` : 'No apostaste'}</p>
          <p className="text-sm text-niebla">Llevas {v.puntos} {v.puntos === 1 ? "punto" : "puntos"}.</p>
        </div>
      )}
    </div>
  )
}
