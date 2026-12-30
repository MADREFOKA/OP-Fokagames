/**
 * El interrogatorio (Adivina el personaje al revés): cada jugador elige en secreto el personaje que los demás
 * tienen que adivinar. En su móvil ve el suyo y los de los demás tapados.
 * Por turnos, quien pregunta hace una pregunta de sí o no a todos («¿vuestro personaje tiene fruta?») y apunta
 * en su cuaderno lo que responde cada uno. La app no responde nada ni comprueba nada: los jugadores pueden
 * equivocarse, y eso también es parte del juego.
 * Si acierta un personaje, o si todos responden lo mismo, puede hacer una pregunta más.
 * Cuando alguien acierta el tuyo, lo marcas tú en tu móvil: se destapa y el que acertó suma un punto.
 */
import type { Personaje } from '../datos'
import { crearIndice, buscar } from '../buscador'
import { definirJuego, type Contexto } from '../juego'
import type { Respuesta } from './adivina'

export const MIN_INTERROGATORIO = 2
export const MAX_INTERROGATORIO = 12
export const MAX_NOTAS_INT = 60

export type Mini = { nombre: string; imagen: string | null }
/** Una pregunta del cuaderno y lo que ha respondido cada jugador (por id). */
export type NotaInt = { p: string; r: Record<string, Respuesta> }
export type JugadorInt = {
  id: string
  nombre: string
  personaje: Mini | null
  /** Quién lo acertó (id) y en qué orden. */
  acertadoPor: string | null
  orden: number | null
  puntos: number
  notas: NotaInt[]
  /** Resultados de su última búsqueda al elegir personaje (solo los ve él). */
  busqueda: Mini[]
}

export type EstadoInt = {
  fase: 'lobby' | 'jugando' | 'fin'
  jugadores: JugadorInt[]
  turno: number | null
  /** Pregunta extra ganada en este turno (acierto o todos iguales). */
  extra: boolean
  aciertos: number
  /** OBS enseña los personajes (el público sabe más que los jugadores). */
  verPersonajes: boolean
  presentadorJuega: boolean
  dificultadAzar: 2 | 3 | 5
}

export type AccionInt =
  | { t: 'empezar' }
  | { t: 'quitar'; i: number }
  | { t: 'anadir'; id: string }
  | { t: 'turno'; i: number | null }
  | { t: 'siguienteTurno' }
  | { t: 'extra'; si: boolean }
  | { t: 'acertado'; i: number; por: string | null }
  | { t: 'terminar' }
  | { t: 'lobby' }
  | { t: 'verPersonajes'; ver: boolean }
  | { t: 'presentadorJuega'; si: boolean }
  | { t: 'dificultadAzar'; d: 2 | 3 | 5 }

const mini = (p: Personaje): Mini => ({ nombre: p.nombre, imagen: p.imagen })
const RESPUESTAS: Respuesta[] = ['si', 'no', 'nose']
const nuevo = (id: string, nombre: string): JugadorInt => ({ id, nombre, personaje: null, acertadoPor: null, orden: null, puntos: 0, notas: [], busqueda: [] })

const indices = new WeakMap<Personaje[], ReturnType<typeof crearIndice>>()
function buscarPersonaje(ctx: Contexto, q: string): Mini[] {
  let ix = indices.get(ctx.datos.personajes)
  if (!ix) indices.set(ctx.datos.personajes, (ix = crearIndice({ ...ctx.datos, islas: [], barcos: [], frutas: [] })))
  const ids = buscar(ix, q, { tipos: ['personaje'], max: 8 }).map((r) => r.id)
  return ids.map((id) => ctx.datos.personajes.find((p) => p.id === id)).filter((p) => !!p).map(mini)
}

const quedan = (e: EstadoInt) => e.jugadores.filter((j) => j.personaje && j.acertadoPor === null).length
const terminar = (e: EstadoInt): EstadoInt => (e.fase === 'jugando' && e.jugadores.length > 1 && e.jugadores.every((j) => j.personaje) && quedan(e) <= 1 && e.aciertos > 0 ? { ...e, fase: 'fin', turno: null } : e)

function unir(e: EstadoInt, id: string, ctx: Contexto): EstadoInt {
  if (e.fase !== 'jugando' || e.jugadores.some((j) => j.id === id) || e.jugadores.length >= MAX_INTERROGATORIO) return e
  const s = ctx.sala.jugadores.find((j) => j.id === id && j.conectado)
  return s ? { ...e, jugadores: [...e.jugadores, nuevo(s.id, s.nombre)] } : e
}

function quitar(e: EstadoInt, i: number): EstadoInt {
  const fuera = e.jugadores[i]
  if (e.fase === 'lobby' || !fuera) return e
  const jugadores = e.jugadores
    .filter((_, k) => k !== i)
    .map((j) => ({ ...j, acertadoPor: j.acertadoPor === fuera.id ? null : j.acertadoPor, notas: j.notas.map((n) => ({ ...n, r: Object.fromEntries(Object.entries(n.r).filter(([k]) => k !== fuera.id)) })) }))
  const turno = e.turno === null || !jugadores.length ? null : e.turno === i ? Math.min(i, jugadores.length - 1) : e.turno > i ? e.turno - 1 : e.turno
  return terminar({ ...e, jugadores, turno })
}

const inicial = (): EstadoInt => ({ fase: 'lobby', jugadores: [], turno: null, extra: false, aciertos: 0, verPersonajes: true, presentadorJuega: false, dificultadAzar: 3 })

export const interrogatorio = definirJuego<EstadoInt, AccionInt>({
  id: 'interrogatorio',
  nombre: 'Adivina Battle Royale',
  descripcion: 'Cada uno elige el personaje que los demás tienen que adivinar, y se pregunta por turnos.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega, dificultadAzar: e.dificultadAzar }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'empezar': {
        if (e.fase === 'jugando') return e
        const sala = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_INTERROGATORIO)
        if (sala.length < MIN_INTERROGATORIO) return e
        return { ...e, fase: 'jugando', turno: 0, extra: false, aciertos: 0, jugadores: sala.map((j) => nuevo(j.id, j.nombre)) }
      }
      case 'anadir':
        return unir(e, String(a.id), ctx)
      case 'quitar':
        return quitar(e, Number(a.i))
      case 'turno': {
        const i = a.i === null ? null : Number(a.i)
        return e.fase === 'jugando' && (i === null || e.jugadores[i]) ? { ...e, turno: i, extra: false } : e
      }
      case 'siguienteTurno':
        return e.fase === 'jugando' && e.jugadores.length ? { ...e, turno: ((e.turno ?? -1) + 1) % e.jugadores.length, extra: false } : e
      case 'extra':
        return e.fase === 'jugando' ? { ...e, extra: !!a.si } : e
      case 'acertado':
        return acertar(e, Number(a.i), a.por === null ? null : String(a.por))
      case 'terminar':
        return e.fase === 'jugando' ? { ...e, fase: 'fin', turno: null } : e
      case 'lobby':
        return e.fase === 'lobby' ? e : inicial2(e)
      case 'verPersonajes':
        return { ...e, verPersonajes: !!a.ver }
      case 'presentadorJuega':
        return { ...e, presentadorJuega: !!a.si, verPersonajes: a.si ? false : e.verPersonajes }
      case 'dificultadAzar':
        return [2, 3, 5].includes(a.d) ? { ...e, dificultadAzar: a.d } : e
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaIntJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const mio = e.jugadores[yo]
      const fin = e.fase === 'fin'
      return {
        fase: e.fase,
        enPartida: yo >= 0,
        puedeUnirse: yo < 0 && e.fase === 'jugando' && e.jugadores.length < MAX_INTERROGATORIO,
        yo,
        miPersonaje: mio?.personaje ?? null,
        busqueda: mio?.busqueda ?? [],
        turno: e.turno,
        extra: e.extra,
        meToca: e.turno === yo,
        notas: mio?.notas ?? [],
        jugadores: e.jugadores.map((j, i) => ({
          id: j.id,
          nombre: j.nombre,
          yo: i === yo,
          elegido: !!j.personaje,
          // Los de los demás, tapados hasta que alguien los acierta (o termina la partida).
          personaje: i === yo || j.acertadoPor !== null || fin ? j.personaje : null,
          acertadoPor: j.acertadoPor ? (e.jugadores.find((x) => x.id === j.acertadoPor)?.nombre ?? '?') : null,
          puntos: j.puntos,
        })),
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; q?: unknown; i?: number; nombre?: unknown; imagen?: unknown; p?: unknown; r?: unknown; por?: unknown; quien?: unknown }
      if (x?.t === 'unirme') return unir(e, id, ctx)
      const yo = e.jugadores.findIndex((j) => j.id === id)
      if (yo < 0 || e.fase === 'lobby') return e
      const mio = e.jugadores[yo]
      const cambiar = (j: Partial<JugadorInt>) => ({ ...e, jugadores: e.jugadores.map((y, k) => (k === yo ? { ...y, ...j } : y)) })
      switch (x.t) {
        case 'buscar': {
          const q = typeof x.q === 'string' ? x.q.trim().slice(0, 60) : ''
          return cambiar({ busqueda: q.length >= 2 ? buscarPersonaje(ctx, q) : [] })
        }
        case 'elegir': {
          // Solo mientras nadie lo haya acertado.
          if (mio.acertadoPor !== null) return e
          const nombre = typeof x.nombre === 'string' ? x.nombre.trim().slice(0, 80) : ''
          if (!nombre) return e
          const imagen = typeof x.imagen === 'string' && /^https?:\/\//.test(x.imagen) ? x.imagen.slice(0, 500) : null
          return cambiar({ personaje: { nombre, imagen }, busqueda: [] })
        }
        case 'azar': {
          if (mio.acertadoPor !== null) return e
          const usados = e.jugadores.map((j) => j.personaje?.nombre)
          const pool = ctx.datos.personajes.filter((p) => p.dificultad <= e.dificultadAzar && !usados.includes(p.nombre))
          const p = pool[Math.floor(ctx.azar() * pool.length)]
          return p ? cambiar({ personaje: mini(p), busqueda: [] }) : e
        }
        case 'nota': {
          const p = typeof x.p === 'string' ? x.p.trim().slice(0, 140) : ''
          if (!p || mio.notas.length >= MAX_NOTAS_INT) return e
          return cambiar({ notas: [...mio.notas, { p, r: {} }] })
        }
        case 'respuesta': {
          // Lo apunta quien pregunta, a mano: qué ha respondido cada uno.
          const i = Number(x.i)
          const quien = String(x.quien ?? '')
          const n = mio.notas[i]
          if (!n || quien === id || !e.jugadores.some((j) => j.id === quien)) return e
          const r = { ...n.r }
          if (RESPUESTAS.includes(x.r as Respuesta) && n.r[quien] !== x.r) r[quien] = x.r as Respuesta
          else delete r[quien]
          const notas = mio.notas.map((m, k) => (k === i ? { ...m, r } : m))
          return cambiar({ notas })
        }
        case 'borrarNota': {
          const i = Number(x.i)
          return mio.notas[i] ? cambiar({ notas: mio.notas.filter((_, k) => k !== i) }) : e
        }
        case 'meHanAcertado':
          // Lo marca el dueño del personaje: es él quien sabe si han acertado.
          return acertar(e, yo, x.por === null ? null : String(x.por ?? ''))
        case 'pasoTurno':
          return e.turno === yo ? { ...e, turno: (yo + 1) % e.jugadores.length, extra: false } : e
        default:
          return e
      }
    },
  },
  historial: (a, d) => {
    if (d.fase !== 'fin' || a.fase === 'fin') return null
    const r = [...d.jugadores].sort((x, y) => y.puntos - x.puntos)
    return { titulo: r[0] ? `Gana ${r[0].nombre} (${r[0].puntos})` : 'Sin aciertos', detalle: r.map((j) => `${j.nombre} ${j.puntos}`).join(' · ') }
  },
  control: (e, ctx): VistaIntControl => ({
    ...e,
    jugadores: e.jugadores.map((j) => ({
      ...j,
      notas: [],
      busqueda: [],
      personaje: e.presentadorJuega && j.acertadoPor === null && e.fase !== 'fin' ? (j.personaje ? { nombre: '???', imagen: null } : null) : j.personaje,
    })),
    fuera: e.fase === 'jugando' ? ctx.sala.jugadores.filter((j) => j.conectado && !e.jugadores.some((x) => x.id === j.id)).map(({ id, nombre }) => ({ id, nombre })) : [],
    conectados: ctx.sala.jugadores.filter((j) => j.conectado).length,
  }),
  publica: (e): VistaIntPublica => ({
    fase: e.fase,
    turno: e.turno,
    extra: e.extra,
    jugadores: e.jugadores.map((j) => ({
      nombre: j.nombre,
      elegido: !!j.personaje,
      puntos: j.puntos,
      acertado: j.acertadoPor !== null,
      personaje: e.verPersonajes || j.acertadoPor !== null || e.fase === 'fin' ? j.personaje : null,
    })),
  }),
})

function inicial2(e: EstadoInt): EstadoInt {
  return { ...inicial(), verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega, dificultadAzar: e.dificultadAzar }
}

function acertar(e: EstadoInt, i: number, por: string | null): EstadoInt {
  const j = e.jugadores[i]
  if (e.fase !== 'jugando' || !j?.personaje) return e
  // Deshacer.
  if (por === null) {
    if (j.acertadoPor === null) return e
    const antes = j.acertadoPor
    return { ...e, jugadores: e.jugadores.map((x, k) => (k === i ? { ...x, acertadoPor: null, orden: null } : x.id === antes ? { ...x, puntos: Math.max(0, x.puntos - 1) } : x)) }
  }
  if (j.acertadoPor !== null || por === j.id || !e.jugadores.some((x) => x.id === por)) return e
  const jugadores = e.jugadores.map((x, k) => (k === i ? { ...x, acertadoPor: por, orden: e.aciertos + 1 } : x.id === por ? { ...x, puntos: x.puntos + 1 } : x))
  // Acertar da una pregunta extra a quien tenía el turno.
  return terminar({ ...e, jugadores, aciertos: e.aciertos + 1, extra: e.jugadores[e.turno ?? -1]?.id === por ? true : e.extra })
}

/** ¿Todos los demás han respondido lo mismo a esta pregunta? (da pregunta extra). */
export const todosIguales = (n: NotaInt, demas: string[]) => demas.length > 1 && demas.every((id) => n.r[id]) && new Set(demas.map((id) => n.r[id])).size === 1

export type VistaIntJugador = {
  fase: EstadoInt['fase']
  enPartida: boolean
  puedeUnirse: boolean
  yo: number
  miPersonaje: Mini | null
  busqueda: Mini[]
  turno: number | null
  extra: boolean
  meToca: boolean
  notas: NotaInt[]
  jugadores: { id: string; nombre: string; yo: boolean; elegido: boolean; personaje: Mini | null; acertadoPor: string | null; puntos: number }[]
}
export type VistaIntControl = EstadoInt & { fuera: { id: string; nombre: string }[]; conectados: number }
export type VistaIntPublica = {
  fase: EstadoInt['fase']
  turno: number | null
  extra: boolean
  jugadores: { nombre: string; elegido: boolean; puntos: number; acertado: boolean; personaje: Mini | null }[]
}
