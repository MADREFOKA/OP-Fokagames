/**
 * Adivina el personaje (como el juego de la frente): cada jugador tiene un personaje al azar que no conoce; en su
 * móvil ve los de los demás y, haciendo preguntas de sí o no, tiene que adivinar el suyo.
 * - Cada móvil puede ocultar los personajes de los demás que ya se han acertado (solo en su pantalla).
 * - Cada jugador pulsa «¡Lo he acertado!» cuando adivina el suyo; queda el orden en que lo han acertado.
 * - Quien entra con la partida empezada se une con un personaje nuevo; al que se va se le quita.
 * - Cada jugador apunta en su móvil sus preguntas y la respuesta (solo él las ve; la app no responde nada).
 */
import type { Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'

export const MIN_ADIVINA = 2
export const MAX_ADIVINA = 16

export type Mini = { nombre: string; imagen: string | null }
export type Respuesta = 'si' | 'no' | 'nose'
export type Nota = { p: string; r: Respuesta }
export const MAX_NOTAS = 60
export type JugadorAdivina = { id: string; nombre: string; personaje: Mini; acertado: number | null; ocultos: number[]; notas: Nota[] }

export type EstadoAdivina = {
  fase: 'lobby' | 'jugando' | 'fin'
  dificultad: 2 | 3 | 5
  jugadores: JugadorAdivina[]
  /** Orden en que van acertando (para el siguiente número). */
  aciertos: number
  turno: number | null
  /** OBS enseña los personajes de todos (el público los ve). */
  verPersonajes: boolean
  /** El presentador también juega: el panel no enseña los personajes. */
  presentadorJuega: boolean
}

export type AccionAdivina =
  | { t: 'dificultad'; dificultad: 2 | 3 | 5 }
  | { t: 'empezar' }
  | { t: 'otro'; i: number }
  | { t: 'anadir'; id: string }
  | { t: 'quitar'; i: number }
  | { t: 'acertado'; i: number; si: boolean }
  | { t: 'turno'; i: number | null }
  | { t: 'siguienteTurno' }
  | { t: 'terminar' }
  | { t: 'lobby' }
  | { t: 'verPersonajes'; ver: boolean }
  | { t: 'presentadorJuega'; si: boolean }

const RESPUESTAS: Respuesta[] = ['si', 'no', 'nose']

/** Apunta, cambia o borra una nota (pregunta y su respuesta) del cuaderno de un jugador. */
export function editarNotas(notas: Nota[], x: { t?: string; i?: number; p?: unknown; r?: unknown }): Nota[] {
  const r = RESPUESTAS.includes(x.r as Respuesta) ? (x.r as Respuesta) : null
  if (x.t === 'nota') {
    const p = typeof x.p === 'string' ? x.p.trim().slice(0, 140) : ''
    return p && r && notas.length < MAX_NOTAS ? [...notas, { p, r }] : notas
  }
  const i = Number(x.i)
  if (!(i >= 0 && i < notas.length)) return notas
  if (x.t === 'borrarNota') return notas.filter((_, k) => k !== i)
  return r && notas[i].r !== r ? notas.map((n, k) => (k === i ? { ...n, r } : n)) : notas
}

const mini = (p: Personaje): Mini => ({ nombre: p.nombre, imagen: p.imagen })

/** Personajes distintos al azar (los conocidos que pida la dificultad; primero con imagen). */
function sacar(ctx: Contexto, dificultad: number, n: number, evitar: string[] = []): Mini[] {
  const todos = ctx.datos.personajes.filter((p) => !evitar.includes(p.nombre))
  const conImagen = todos.filter((p) => p.dificultad <= dificultad && p.imagen)
  const pool = conImagen.length >= n ? conImagen : todos.filter((p) => p.dificultad <= dificultad).length >= n ? todos.filter((p) => p.dificultad <= dificultad) : todos
  const a = [...pool]
  const r: Mini[] = []
  while (r.length < n && a.length) r.push(mini(a.splice(Math.floor(ctx.azar() * a.length), 1)[0]))
  return r
}

const quedan = (e: EstadoAdivina) => e.jugadores.map((_, i) => i).filter((i) => e.jugadores[i].acertado === null)
const terminar = (e: EstadoAdivina): EstadoAdivina => (e.jugadores.length && quedan(e).length === 0 ? { ...e, fase: 'fin', turno: null } : e)

/** Mete en la partida a alguien de la sala que no estaba (entró tarde), con un personaje que no tenga nadie. */
function unir(e: EstadoAdivina, id: string, ctx: Contexto): EstadoAdivina {
  if (e.fase !== 'jugando' || e.jugadores.some((j) => j.id === id) || e.jugadores.length >= MAX_ADIVINA) return e
  const s = ctx.sala.jugadores.find((j) => j.id === id && j.conectado)
  const [p] = s ? sacar(ctx, e.dificultad, 1, e.jugadores.map((x) => x.personaje.nombre)) : []
  if (!s || !p) return e
  return { ...e, jugadores: [...e.jugadores, { id: s.id, nombre: s.nombre, personaje: p, acertado: null, ocultos: [], notas: [] }] }
}

/** Saca a alguien de la partida; los ocultos y el turno de los demás se recolocan. */
function quitar(e: EstadoAdivina, i: number): EstadoAdivina {
  if (e.fase === 'lobby' || !e.jugadores[i]) return e
  const mover = (k: number) => (k > i ? k - 1 : k)
  const jugadores = e.jugadores.filter((_, k) => k !== i).map((j) => ({ ...j, ocultos: j.ocultos.filter((k) => k !== i).map(mover) }))
  const turno = e.turno === null || !jugadores.length ? null : e.turno === i ? Math.min(i, jugadores.length - 1) : mover(e.turno)
  return terminar({ ...e, jugadores, turno })
}

const inicial = (): EstadoAdivina => ({ fase: 'lobby', dificultad: 3, jugadores: [], aciertos: 0, turno: null, verPersonajes: true, presentadorJuega: false })

export const adivina = definirJuego<EstadoAdivina, AccionAdivina>({
  id: 'adivina',
  nombre: 'Adivina el personaje',
  descripcion: 'Cada uno ve el personaje de los demás en el móvil, menos el suyo, y tiene que adivinarlo.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), dificultad: e.dificultad, verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'dificultad':
        return [2, 3, 5].includes(a.dificultad) && a.dificultad !== e.dificultad ? { ...e, dificultad: a.dificultad } : e
      case 'empezar': {
        if (e.fase === 'jugando') return e
        const sala = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_ADIVINA)
        if (sala.length < MIN_ADIVINA) return e
        const ps = sacar(ctx, e.dificultad, sala.length)
        if (ps.length < sala.length) return e
        return {
          ...e, fase: 'jugando', aciertos: 0, turno: 0,
          jugadores: sala.map((j, i) => ({ id: j.id, nombre: j.nombre, personaje: ps[i], acertado: null, ocultos: [], notas: [] })),
        }
      }
      case 'otro': {
        // Cambiar el personaje de alguien (si nadie lo conoce, por ejemplo).
        const i = Number(a.i)
        const j = e.jugadores[i]
        if (e.fase !== 'jugando' || !j) return e
        const [p] = sacar(ctx, e.dificultad, 1, e.jugadores.map((x) => x.personaje.nombre))
        if (!p) return e
        return { ...e, jugadores: e.jugadores.map((x, k) => (k === i ? { ...x, personaje: p, acertado: null } : x)) }
      }
      case 'anadir':
        return unir(e, String(a.id), ctx)
      case 'quitar':
        return quitar(e, Number(a.i))
      case 'acertado': {
        const i = Number(a.i)
        const j = e.jugadores[i]
        if (e.fase === 'lobby' || !j || (j.acertado !== null) === !!a.si) return e
        const jugadores = e.jugadores.map((x, k) => (k === i ? { ...x, acertado: a.si ? e.aciertos + 1 : null } : x))
        return terminar({ ...e, fase: 'jugando', jugadores, aciertos: a.si ? e.aciertos + 1 : e.aciertos })
      }
      case 'turno': {
        if (e.fase !== 'jugando') return e
        const i = a.i === null ? null : Number(a.i)
        return i === null || (i >= 0 && i < e.jugadores.length) ? { ...e, turno: i } : e
      }
      case 'siguienteTurno': {
        const q = quedan(e)
        if (e.fase !== 'jugando' || !q.length) return e
        const t = q.find((i) => i > (e.turno ?? -1)) ?? q[0]
        return { ...e, turno: t }
      }
      case 'terminar':
        return e.fase === 'jugando' ? { ...e, fase: 'fin', turno: null } : e
      case 'lobby':
        return e.fase === 'lobby' ? e : { ...inicial(), dificultad: e.dificultad, verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega }
      case 'presentadorJuega':
        // Si juega, OBS deja de enseñar los personajes (si no, los vería en la vista previa o en el directo).
        return e.presentadorJuega === !!a.si ? e : { ...e, presentadorJuega: !!a.si, verPersonajes: a.si ? false : e.verPersonajes }
      case 'verPersonajes':
        return e.verPersonajes === !!a.ver ? e : { ...e, verPersonajes: !!a.ver }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaAdivinaJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const mio = e.jugadores[yo]
      return {
        fase: e.fase,
        enPartida: yo >= 0,
        puedeUnirse: yo < 0 && e.fase === 'jugando' && e.jugadores.length < MAX_ADIVINA,
        notas: mio?.notas ?? [],
        yo,
        acertado: mio?.acertado ?? null,
        // El suyo solo se ve al acertarlo o al terminar.
        miPersonaje: mio && (mio.acertado !== null || e.fase === 'fin') ? mio.personaje : null,
        turno: e.turno,
        otros: e.jugadores.map((j, i) =>
          i === yo
            ? { nombre: j.nombre, personaje: null, acertado: j.acertado, oculto: false, yo: true }
            : { nombre: j.nombre, personaje: j.personaje, acertado: j.acertado, oculto: !!mio?.ocultos.includes(i), yo: false },
        ),
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; i?: number; si?: boolean; p?: unknown; r?: unknown }
      if (x?.t === 'unirme') return unir(e, id, ctx)
      const yo = e.jugadores.findIndex((j) => j.id === id)
      if (yo < 0 || e.fase === 'lobby') return e
      if (x?.t === 'nota' || x?.t === 'borrarNota' || x?.t === 'cambiarNota') {
        const notas = editarNotas(e.jugadores[yo].notas, x)
        return notas === e.jugadores[yo].notas ? e : { ...e, jugadores: e.jugadores.map((y, k) => (k === yo ? { ...y, notas } : y)) }
      }
      if (x?.t === 'acertado') {
        const si = x.si !== false
        const j = e.jugadores[yo]
        if ((j.acertado !== null) === si) return e
        const jugadores = e.jugadores.map((y, k) => (k === yo ? { ...y, acertado: si ? e.aciertos + 1 : null } : y))
        return terminar({ ...e, fase: 'jugando', jugadores, aciertos: si ? e.aciertos + 1 : e.aciertos })
      }
      if (x?.t === 'ocultar') {
        const i = Number(x.i)
        if (!(i >= 0 && i < e.jugadores.length) || i === yo) return e
        const j = e.jugadores[yo]
        const ocultos = x.si === false ? j.ocultos.filter((k) => k !== i) : j.ocultos.includes(i) ? j.ocultos : [...j.ocultos, i]
        if (ocultos.length === j.ocultos.length && ocultos.every((k, n) => k === j.ocultos[n])) return e
        return { ...e, jugadores: e.jugadores.map((y, k) => (k === yo ? { ...y, ocultos } : y)) }
      }
      return e
    },
  },
  control: (e, ctx): VistaAdivinaControl => ({
    ...e,
    // Si el presentador juega, no ve ningún personaje hasta que se acierta o termina.
    jugadores: e.jugadores.map((j) => (e.presentadorJuega && j.acertado === null && e.fase !== 'fin' ? { ...j, personaje: { nombre: '???', imagen: null }, ocultos: [], notas: [] } : { ...j, ocultos: [], notas: [] })),
    // Los de la sala que no están en la partida (para añadirlos).
    fuera: e.fase === 'jugando' ? ctx.sala.jugadores.filter((j) => j.conectado && !e.jugadores.some((x) => x.id === j.id)).map(({ id, nombre }) => ({ id, nombre })) : [],
    conectados: ctx.sala.jugadores.filter((j) => j.conectado).length,
  }),
  publica: (e): VistaAdivinaPublica => ({
    fase: e.fase,
    turno: e.turno,
    jugadores: e.jugadores.map((j) => ({
      nombre: j.nombre,
      acertado: j.acertado,
      personaje: e.verPersonajes || j.acertado !== null || e.fase === 'fin' ? j.personaje : null,
    })),
  }),
})

export type VistaAdivinaJugador = {
  fase: EstadoAdivina['fase']
  enPartida: boolean
  puedeUnirse: boolean
  notas: Nota[]
  yo: number
  acertado: number | null
  miPersonaje: Mini | null
  turno: number | null
  otros: { nombre: string; personaje: Mini | null; acertado: number | null; oculto: boolean; yo: boolean }[]
}
export type VistaAdivinaControl = EstadoAdivina & { conectados: number; fuera: { id: string; nombre: string }[] }
export type VistaAdivinaPublica = {
  fase: EstadoAdivina['fase']
  turno: number | null
  jugadores: { nombre: string; acertado: number | null; personaje: Mini | null }[]
}
