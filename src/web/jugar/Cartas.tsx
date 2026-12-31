import { useEffect, useState } from 'react'
import type { VistaImpostorJugador } from '../../shared/juegos/impostor'
import type { VistaAdivinaJugador } from '../../shared/juegos/adivina'
import type { VistaLineaJugador } from '../../shared/juegos/linea'
import { todosIguales, type VistaIntJugador } from '../../shared/juegos/interrogatorio'
import type { VistaCodigoJugador } from '../../shared/juegos/codigo'
import { CartaCodigo } from '../comun/CartaCodigo'
import type { VistaBombaJugador } from '../../shared/juegos/bomba'
import { leerCantidad, type VistaRecompensaJugador } from '../../shared/juegos/recompensa'

type Mini = { nombre: string; imagen: string | null }

function Foto({ p, className = '' }: { p: Mini; className?: string }) {
  return p.imagen ? (
    <img src={p.imagen} alt="" className={`aspect-square w-full rounded-xl bg-white/5 object-cover object-top ${className}`} />
  ) : (
    <div className={`grid aspect-square w-full place-items-center rounded-xl bg-white/5 font-display text-5xl text-niebla ${className}`}>?</div>
  )
}

/** Personaje a pantalla completa: se abre al tocar su carta y se cierra tocando en cualquier sitio. */
function Grande({ p, detalle, alCerrar }: { p: Mini; detalle?: string; alCerrar: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [alCerrar])
  return (
    <div role="dialog" aria-modal="true" aria-label={p.nombre} className="jugar-grande fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-mar/95 p-5 backdrop-blur" onClick={alCerrar}>
      {p.imagen ? (
        <img src={p.imagen} alt="" className="max-h-[72dvh] w-full max-w-md rounded-2xl object-contain shadow-2xl" />
      ) : (
        <div className="grid aspect-square w-full max-w-sm place-items-center rounded-2xl bg-white/5 font-display text-8xl text-niebla">?</div>
      )}
      <p className="text-center font-display text-4xl leading-tight font-extrabold text-balance">{p.nombre}</p>
      {detalle && <p className="text-center text-niebla">{detalle}</p>}
      <p className="text-sm text-niebla">Toca para cerrar</p>
    </div>
  )
}

/** Botón que abre un personaje en grande. */
function Ampliable({ p, detalle, children, className = '' }: { p: Mini; detalle?: string; children: React.ReactNode; className?: string }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className={`block w-full text-left active:scale-[0.98] transition-transform ${className}`} onClick={() => setAbierto(true)} aria-label={`Ver a ${p.nombre} en grande`}>
        {children}
      </button>
      {abierto && <Grande p={p} detalle={detalle} alCerrar={() => setAbierto(false)} />}
    </>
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
      onPointerDown={(e) => {
        // Sin perder el dedo aunque la carta grande quede encima.
        e.currentTarget.setPointerCapture(e.pointerId)
        setVer(true)
        navigator.vibrate?.(15)
      }}
      onPointerCancel={() => setVer(false)}
      onPointerUp={() => setVer(false)}
      onPointerLeave={() => setVer(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {ver && (
        <div className="jugar-grande pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-mar p-5" aria-hidden>
          {c.impostor && c.pista ? (
            <>
              <p className="text-center font-display text-5xl font-extrabold text-red-400">Eres el impostor</p>
              <p className="etiqueta">Pista</p>
              <p className="text-center text-3xl font-bold text-balance">{c.pista}</p>
            </>
          ) : c.personaje ? (
            <>
              {c.personaje.imagen ? <img src={c.personaje.imagen} alt="" className="max-h-[72dvh] w-full max-w-md rounded-2xl object-contain" /> : null}
              <p className="text-center font-display text-4xl leading-tight font-extrabold text-balance">{c.personaje.nombre}</p>
            </>
          ) : null}
          <p className="text-sm text-niebla">Suelta para taparla</p>
        </div>
      )}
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
        <p className="font-display text-2xl font-bold">Impostor</p>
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
        <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que el presentador reparta los personajes…' : v.puedeUnirse ? 'La partida ya ha empezado, pero puedes entrar: te tocará un personaje.' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
        {v.puedeUnirse && (
          <button className="boton boton-principal w-full py-3 text-lg" onClick={() => jugar({ t: 'unirme' })}>
            Unirme a la partida
          </button>
        )}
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
              {o.personaje && (
                <Ampliable p={o.personaje} detalle={`El de ${o.nombre}`}>
                  <Foto p={o.personaje} />
                </Ampliable>
              )}
              <p className="font-bold leading-tight break-words">{o.personaje?.nombre}</p>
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
      {v.fase === 'jugando' && <Cuaderno notas={v.notas} jugar={jugar} />}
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
              <span className="min-w-0 flex-1 line-clamp-2 break-words leading-tight font-semibold">{x.nombre}</span>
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

/* ───────────── Cuaderno de preguntas (Adivina el personaje) ───────────── */

const TEXTO_R = { si: 'Sí', no: 'No', nose: 'No se sabe' } as const
const COLOR_R = { si: 'bg-acierto/20 text-acierto', no: 'bg-fallo/20 text-fallo', nose: 'bg-white/10 text-niebla' } as const

/** Las preguntas que has hecho y lo que te han respondido. Lo escribes tú: la app no responde nada. */
function Cuaderno({ notas, jugar }: { notas: { p: string; r: 'si' | 'no' | 'nose' }[]; jugar: (a: unknown) => void }) {
  const [p, setP] = useState('')
  const apuntar = (r: 'si' | 'no' | 'nose') => {
    if (!p.trim()) return
    jugar({ t: 'nota', p, r })
    setP('')
  }
  return (
    <section className="panel space-y-3 p-4 text-left">
      <h2 className="font-display text-xl font-bold">Mis preguntas</h2>
      {notas.length > 0 && (
        <ol className="space-y-1.5">
          {notas.map((n, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-sm">{n.p}</span>
              <button
                className={`shrink-0 rounded px-2 py-1 text-xs font-bold ${COLOR_R[n.r]}`}
                onClick={() => jugar({ t: 'cambiarNota', i, r: n.r === 'si' ? 'no' : n.r === 'no' ? 'nose' : 'si' })}
                title="Cambiar la respuesta"
              >
                {TEXTO_R[n.r]}
              </button>
              <button className="shrink-0 px-1 text-niebla" onClick={() => jugar({ t: 'borrarNota', i })} aria-label={`Borrar «${n.p}»`}>
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
      <input className="campo" value={p} maxLength={140} placeholder="¿Sale antes del time skip?" onChange={(e) => setP(e.target.value)} aria-label="Pregunta" />
      <div className="grid grid-cols-3 gap-2">
        {(['si', 'no', 'nose'] as const).map((r) => (
          <button key={r} className="boton" disabled={!p.trim()} onClick={() => apuntar(r)}>
            {TEXTO_R[r]}
          </button>
        ))}
      </div>
      <p className="text-xs text-niebla">Escribe la pregunta y pulsa lo que te han respondido. Solo lo ves tú.</p>
    </section>
  )
}

/* ───────────── El interrogatorio ───────────── */

export function Interrogatorio({ v, jugar }: { v: VistaIntJugador; jugar: (a: unknown) => void }) {
  const [q, setQ] = useState('')
  const [libre, setLibre] = useState('')
  const [pregunta, setPregunta] = useState('')
  const [quienAcerto, setQuienAcerto] = useState('')
  useEffect(() => {
    const t = setTimeout(() => q.trim().length >= 2 && jugar({ t: 'buscar', q }), 250)
    return () => clearTimeout(t)
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  if (v.fase === 'lobby' || !v.enPartida)
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">Adivina Battle Royale</p>
        <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que el presentador empiece…' : v.puedeUnirse ? 'La partida ya ha empezado, pero puedes entrar eligiendo tu personaje.' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
        {v.puedeUnirse && (
          <button className="boton boton-principal w-full py-3 text-lg" onClick={() => jugar({ t: 'unirme' })}>
            Unirme a la partida
          </button>
        )}
      </div>
    )
  const demas = v.jugadores.filter((j) => !j.yo)
  const yo = v.jugadores.find((j) => j.yo)!
  const fin = v.fase === 'fin'
  // Elegir personaje (mientras no te lo hayan acertado).
  if (!v.miPersonaje)
    return (
      <div className="w-full max-w-sm space-y-3 text-left">
        <p className="font-display text-2xl font-bold">Elige tu personaje</p>
        <p className="text-sm text-niebla">Los demás tendrán que adivinarlo. Nadie más lo ve.</p>
        <input className="campo" value={q} placeholder="Buscar personaje…" onChange={(e) => setQ(e.target.value)} aria-label="Buscar personaje" />
        <ul className="space-y-1">
          {v.busqueda.map((p) => (
            <li key={p.nombre}>
              <button className="panel flex w-full items-center gap-2 p-2 text-left" onClick={() => jugar({ t: 'elegir', nombre: p.nombre, imagen: p.imagen })}>
                {p.imagen ? <img src={p.imagen} alt="" className="size-10 rounded object-cover object-top" /> : <span className="size-10 rounded bg-white/5" />}
                <span className="font-semibold">{p.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input className="campo" value={libre} placeholder="O escríbelo tal cual" onChange={(e) => setLibre(e.target.value)} aria-label="Personaje escrito a mano" />
          <button className="boton" disabled={!libre.trim()} onClick={() => jugar({ t: 'elegir', nombre: libre })}>
            Elegir
          </button>
        </div>
        <button className="text-sm text-niebla underline" onClick={() => jugar({ t: 'azar' })}>
          Que me toque uno al azar
        </button>
      </div>
    )
  return (
    <div className="w-full max-w-md space-y-4 text-left">
      <div className="panel flex items-center gap-3 p-3">
        <Ampliable p={v.miPersonaje} detalle="Tu personaje: los demás no lo ven" className="!w-16 shrink-0">
          {v.miPersonaje.imagen ? <img src={v.miPersonaje.imagen} alt="" className="size-16 rounded object-cover object-top" /> : <span className="grid size-16 place-items-center rounded bg-white/5 text-2xl">?</span>}
        </Ampliable>
        <div className="min-w-0 flex-1">
          <p className="etiqueta">Tu personaje (los demás no lo ven)</p>
          <p className="font-display text-xl leading-tight font-bold break-words">{v.miPersonaje.nombre}</p>
          <p className="text-sm text-niebla">{yo.acertadoPor ? `Te lo ha acertado ${yo.acertadoPor}` : `Llevas ${yo.puntos} ${yo.puntos === 1 ? 'punto' : 'puntos'}`}</p>
        </div>
      </div>

      {!fin && (
        <p className={`rounded-lg px-3 py-2 text-center ${v.meToca ? 'bg-sombrero/15 font-bold text-papel' : 'text-niebla'}`}>
          {v.meToca ? (v.extra ? '¡Te toca, con pregunta extra!' : 'Te toca preguntar') : `Pregunta ${v.jugadores[v.turno ?? -1]?.nombre ?? '…'}`}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {demas.map((j) => (
          <div key={j.id} className={`panel p-1.5 text-center ${j.acertadoPor ? 'ring-1 ring-acierto' : ''}`}>
            {j.personaje ? (
              <Ampliable p={j.personaje} detalle={`El de ${j.nombre}`}>
                {j.personaje.imagen ? <img src={j.personaje.imagen} alt="" className="aspect-square w-full rounded object-cover object-top" /> : <div className="grid aspect-square w-full place-items-center rounded bg-white/5 font-display text-3xl text-niebla">?</div>}
              </Ampliable>
            ) : (
              <div className="grid aspect-square w-full place-items-center rounded bg-white/5 font-display text-3xl text-niebla">?</div>
            )}
            <p className="mt-1 line-clamp-2 text-sm leading-tight font-semibold">{j.personaje?.nombre ?? (j.elegido ? '???' : 'eligiendo…')}</p>
            <p className="truncate text-xs text-niebla">{j.nombre}</p>
          </div>
        ))}
      </div>

      {!fin && !yo.acertadoPor && (
        <div className="panel space-y-2 p-3">
          <p className="text-sm">¿Te han acertado el personaje?</p>
          <div className="flex gap-2">
            <select className="campo" value={quienAcerto} onChange={(e) => setQuienAcerto(e.target.value)} aria-label="Quién lo ha acertado">
              <option value="">¿Quién?</option>
              {demas.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nombre}
                </option>
              ))}
            </select>
            <button className="boton boton-principal shrink-0" disabled={!quienAcerto} onClick={() => quienAcerto && confirm('¿Seguro? Se destapa tu personaje para todos.') && jugar({ t: 'meHanAcertado', por: quienAcerto })}>
              Me lo han acertado
            </button>
          </div>
        </div>
      )}
      {!fin && yo.acertadoPor && (
        <button className="text-sm text-niebla underline" onClick={() => jugar({ t: 'meHanAcertado', por: null })}>
          Me he equivocado: no lo habían acertado
        </button>
      )}

      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-xl font-bold">Mis preguntas</h2>
        <ol className="space-y-2">
          {v.notas.map((n, i) => {
            const iguales = todosIguales(n, demas.map((j) => j.id))
            return (
              <li key={i} className="rounded-lg border border-filo p-2">
                <div className="flex items-start gap-2">
                  <span className="min-w-0 flex-1 text-sm font-semibold">{n.p}</span>
                  <button className="px-1 text-niebla" onClick={() => jugar({ t: 'borrarNota', i })} aria-label={`Borrar «${n.p}»`}>
                    ✕
                  </button>
                </div>
                <ul className="mt-1.5 space-y-1">
                  {demas.map((j) => (
                    <li key={j.id} className="flex items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 truncate text-niebla">{j.nombre}</span>
                      {(['si', 'no', 'nose'] as const).map((r) => (
                        <button
                          key={r}
                          onClick={() => jugar({ t: 'respuesta', i, quien: j.id, r })}
                          className={`rounded px-2 py-0.5 text-xs font-bold ${n.r[j.id] === r ? COLOR_R[r] : 'text-niebla ring-1 ring-filo'}`}
                          aria-pressed={n.r[j.id] === r}
                        >
                          {r === 'nose' ? '?' : TEXTO_R[r]}
                        </button>
                      ))}
                    </li>
                  ))}
                </ul>
                {iguales && v.meToca && <p className="mt-1 text-xs text-berry">Todos han respondido lo mismo: tienes pregunta extra.</p>}
              </li>
            )
          })}
        </ol>
        <div className="flex gap-2">
          <input className="campo" value={pregunta} maxLength={140} placeholder="¿Vuestro personaje tiene fruta?" onChange={(e) => setPregunta(e.target.value)} aria-label="Pregunta" />
          <button
            className="boton shrink-0"
            disabled={!pregunta.trim()}
            onClick={() => {
              jugar({ t: 'nota', p: pregunta })
              setPregunta('')
            }}
          >
            Apuntar
          </button>
        </div>
        <p className="text-xs text-niebla">Apunta tu pregunta y marca lo que te responde cada uno. Solo lo ves tú; la app no responde nada.</p>
      </section>

      {v.meToca && !fin && (
        <button className="boton w-full" onClick={() => jugar({ t: 'pasoTurno' })}>
          He terminado mi turno
        </button>
      )}
      {fin && <p className="text-center font-display text-2xl font-bold">Fin de la partida</p>}
    </div>
  )
}

/* ───────────── Código secreto ───────────── */

const FONDO_COLOR = { rojo: 'bg-[#c8323f] text-white', azul: 'bg-[#2f6fd0] text-white', neutral: 'bg-[#cdbf9e] text-[#2b2418]', bomba: 'bg-black text-white ring-1 ring-white/40' } as const

export function Codigo({ v, jugar }: { v: VistaCodigoJugador; jugar: (a: unknown) => void }) {
  const [palabra, setPalabra] = useState('')
  const [numero, setNumero] = useState(1)
  const miTurno = v.fase === 'jugando' && v.equipo === v.turno
  if (v.fase === 'lobby' || !v.equipo)
    return (
      <div className="w-full max-w-sm space-y-3">
        <p className="font-display text-2xl font-bold">Código secreto</p>
        <p className="text-niebla">Elige tu equipo{v.fase === 'jugando' ? ' (la partida ya ha empezado)' : ''}:</p>
        <div className="grid grid-cols-2 gap-2">
          {(['rojo', 'azul'] as const).map((q) => (
            <button key={q} className={`rounded-lg py-4 text-lg font-bold ${FONDO_COLOR[q]} ${v.equipo === q ? 'ring-2 ring-papel' : ''}`} onClick={() => jugar({ t: 'equipo', equipo: q })}>
              {v.nombres[q]}
            </button>
          ))}
        </div>
        {v.equipo && !v.capitan && v.fase === 'lobby' && (
          <button className="boton w-full" onClick={() => jugar({ t: 'serCapitan' })}>
            Quiero ser el capitán
          </button>
        )}
        {v.equipo && <p className="text-sm text-niebla">{v.capitan ? 'Eres el capitán: verás los colores de todos.' : 'Esperando a que empiece…'}</p>}
      </div>
    )
  const fin = v.fase === 'fin'
  return (
    <div className="w-full max-w-lg space-y-3">
      <div className={`rounded-lg px-3 py-2 ${FONDO_COLOR[v.equipo]}`}>
        <p className="font-bold">
          {v.nombres[v.equipo]} {v.capitan && '· capitán'}
        </p>
        <p className="text-sm opacity-90">
          Os quedan {v.quedan[v.equipo]} · al rival {v.quedan[v.equipo === 'rojo' ? 'azul' : 'rojo']}
        </p>
      </div>
      {fin ? (
        <p className="font-display text-2xl font-bold">{v.ganador === v.equipo ? '¡Habéis ganado!' : 'Habéis perdido'}{v.porBomba ? ' (bomba)' : ''}</p>
      ) : v.pista ? (
        <p className="text-lg">
          Pista de {v.nombres[v.pista.equipo]}: <strong className="text-berry">{v.pista.palabra}, {v.pista.numero || '∞'}</strong>
          {miTurno && !v.capitan && <span className="block text-sm text-niebla">Podéis tocar hasta {v.pista.quedan === 25 ? 'fallar' : v.pista.quedan}.</span>}
        </p>
      ) : (
        <p className="text-niebla">{miTurno ? (v.capitan ? 'Da la pista a tu equipo:' : 'Esperando la pista de tu capitán…') : `Turno de ${v.nombres[v.turno]}`}</p>
      )}
      {miTurno && v.capitan && !v.pista && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!palabra.trim()) return
            jugar({ t: 'pista', palabra, numero })
            setPalabra('')
          }}
        >
          <input className="campo" value={palabra} maxLength={30} placeholder="Una palabra" onChange={(e) => setPalabra(e.target.value)} aria-label="Pista" />
          <select className="campo w-20" value={numero} onChange={(e) => setNumero(Number(e.target.value))} aria-label="Número">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
              <option key={n} value={n}>
                {n || '∞'}
              </option>
            ))}
          </select>
          <button className="boton boton-principal">Dar</button>
        </form>
      )}
      <div className="grid grid-cols-5 gap-1">
        {v.cartas.map((c, i) => {
          const puedo = miTurno && !v.capitan && !!v.pista && !c.destapada && !fin
          return (
            <CartaCodigo key={i} c={c} propio={v.capitan ? v.equipo : null} puedo={puedo} onTocar={() => confirm(`¿Tocar a ${c.nombre}?`) && jugar({ t: 'tocar', i })} />
          )
        })}
      </div>
      {miTurno && !v.capitan && v.pista && !fin && (
        <button className="boton w-full" onClick={() => jugar({ t: 'pasar' })}>
          Pasar el turno
        </button>
      )}
    </div>
  )
}

/* ───────────── La bomba ───────────── */

export function Bomba({ v, jugar }: { v: VistaBombaJugador; jugar: (a: unknown) => void }) {
  const [t, setT] = useState('')
  if (v.fase === 'lobby' || !v.enPartida) return <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que empiece La bomba…' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
  if (v.fase === 'fin') return <p className="font-display text-3xl font-bold">{v.ganador ? `¡Gana ${v.ganador}!` : 'Fin'}</p>
  const vidas = '❤'.repeat(v.vidas) || 'sin vidas'
  if (v.fase === 'explotado')
    return (
      <div className="space-y-2">
        <p className="text-6xl">💥</p>
        <p className="font-display text-2xl font-bold">{v.yoExplote ? '¡Te ha explotado!' : `Ha explotado a ${v.exploto}`}</p>
        <p className="text-niebla">Vidas: {vidas}</p>
      </div>
    )
  return (
    <div className="w-full max-w-sm space-y-4">
      <p className="etiqueta">Categoría</p>
      <p className="font-display text-3xl font-bold leading-tight">{v.categoria}</p>
      <p className="text-sm text-niebla">Tus vidas: <span className="text-fallo">{vidas}</span></p>
      {v.vidas === 0 ? (
        <p className="text-niebla">Estás fuera. Mira cómo explota a los demás.</p>
      ) : v.meToca ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!t.trim()) return
            jugar({ t: 'responder', texto: t })
            setT('')
          }}
        >
          <p className="animate-pulse text-5xl">💣</p>
          <p className="font-bold text-sombrero">¡Tienes la bomba!</p>
          <input className="campo text-lg" autoFocus value={t} placeholder="Un personaje…" onChange={(e) => setT(e.target.value)} aria-label="Personaje" />
          <button className="boton boton-principal w-full py-3 text-lg" disabled={!t.trim()}>
            Pasar la bomba
          </button>
          {v.fallo && <p className="text-sm text-fallo" role="alert">{v.fallo.texto}</p>}
        </form>
      ) : (
        <p className="text-lg">💣 La tiene <strong>{v.tiene}</strong></p>
      )}
      {v.respuestas.length > 0 && (
        <ul className="space-y-0.5 text-left text-sm text-niebla">
          {[...v.respuestas].reverse().map((r) => (
            <li key={r.n}>
              {r.quien}: <span className="text-papel">{r.nombre}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
