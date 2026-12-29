/**
 * La bomba (patata caliente): sale una categoría («usuarios de fruta Zoan», «miembros de la Marina»…) y la bomba
 * pasa de jugador en jugador. El que la tiene escribe en su móvil un personaje que cumpla la categoría, sin
 * repetir; si vale, la pasa al siguiente. La bomba explota en un momento al azar que nadie ve: quien la tenga
 * pierde una vida. Gana el último que quede con vidas. La app comprueba las respuestas con los datos de OPBD
 * (con el modo sin spoilers, solo lo que se sabe hasta ese capítulo); el presentador puede dar una por buena.
 */
import type { Datos, Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'
import { indiceNombres } from './odle'
import { normalizar } from './opening'

export type Categoria = { id: string; texto: string; ids: number[] }
export type JugadorBomba = { id: string; nombre: string; vidas: number }
export type RespuestaBomba = { quien: string; nombre: string; n: number }

export type EstadoBomba = {
  fase: 'lobby' | 'jugando' | 'explotado' | 'fin'
  jugadores: JugadorBomba[]
  /** Quién tiene la bomba (índice). */
  tiene: number
  categoria: Categoria | null
  usadas: string[]
  respuestas: RespuestaBomba[]
  /** Cuándo explota (no se enseña a nadie). */
  explota: number | null
  /** Quién ha explotado en la última ronda. */
  exploto: number | null
  ronda: number
  vidas: number
  segundos: [min: number, max: number]
  /** Categorías fáciles (muchas respuestas posibles) o difíciles. */
  facil: boolean
  /** Último fallo por jugador (para avisarle en el móvil). */
  fallo: { id: string; texto: string; n: number } | null
}

export type AccionBomba =
  | { t: 'config'; vidas?: number; segundos?: [number, number]; facil?: boolean }
  | { t: 'empezar' }
  | { t: 'ronda' }
  | { t: 'responder'; texto: string }
  | { t: 'vale'; texto?: string }
  | { t: 'otraCategoria' }
  | { t: 'quitar'; i: number }
  | { t: 'lobby' }

const cache = new WeakMap<Personaje[], Map<boolean, Categoria[]>>()

/** Categorías que salen de los datos (solo las que tienen bastantes respuestas). */
export function categorias(d: Datos, facil: boolean): Categoria[] {
  const c = cache.get(d.personajes)?.get(facil)
  if (c) return c
  const min = facil ? 15 : 6
  const grupos = new Map<string, { texto: string; ids: Set<number> }>()
  const meter = (id: string, texto: string, p: Personaje) => {
    const g = grupos.get(id) ?? { texto, ids: new Set<number>() }
    g.ids.add(p.id)
    grupos.set(id, g)
  }
  for (const p of d.personajes) {
    for (const a of p.afiliaciones) meter(`af:${a}`, `Miembros de ${a}`, p)
    for (const t of p.frutaTipos) {
      const base = t.startsWith('Zoan') ? 'Zoan' : t
      meter(`fr:${base}`, `Usuarios de una fruta ${base}`, p)
    }
    if (p.frutas.length) meter('fr:cualquiera', 'Usuarios de una fruta del diablo', p)
    for (const h of p.haki) meter(`hk:${h}`, h.startsWith('Haki') ? `Usuarios del ${h}` : `Usuarios del Haki de ${h}`, p)
    for (const r of p.razas) if (r !== 'Humano') meter(`rz:${r}`, `Personajes de raza ${r.toLowerCase()}`, p)
    if (p.origen && p.origen !== 'Desconocido') meter(`or:${p.origen}`, `Nacidos en ${p.origen === 'Grand Line' ? 'el ' : ''}${p.origen}`, p)
    if (p.debutArco) meter(`ar:${p.debutArco}`, `Aparecen por primera vez en ${p.debutArco}`, p)
    for (const w of p.armas) meter(`wa:${w}`, `Personajes que usan ${w.toLowerCase()}`, p)
    if (p.recompensa && p.recompensa >= 1e9) meter('rc:1000', 'Con una recompensa de más de 1.000 millones', p)
    if (p.recompensa && p.recompensa >= 1e8) meter('rc:100', 'Con una recompensa de más de 100 millones', p)
    const l = normalizar(p.nombre)[0]?.toUpperCase()
    if (l && /[A-Z]/.test(l)) meter(`le:${l}`, `Su nombre empieza por ${l}`, p)
  }
  const r = [...grupos.entries()].filter(([, g]) => g.ids.size >= min).map(([id, g]) => ({ id, texto: g.texto, ids: [...g.ids] }))
  const m = cache.get(d.personajes) ?? new Map()
  m.set(facil, r)
  cache.set(d.personajes, m)
  return r
}

function nuevaCategoria(e: EstadoBomba, ctx: Contexto): Categoria | null {
  // Si con «fáciles» no sale ninguna (pocos datos, o el modo sin spoilers muy al principio), valen las otras.
  const f = categorias(ctx.datos, e.facil)
  const l = f.length ? f : categorias(ctx.datos, false)
  const libres = l.filter((c) => c.id !== e.categoria?.id && !e.usadas.includes(c.id))
  const pool = libres.length ? libres : l
  return pool[Math.floor(ctx.azar() * pool.length)] ?? null
}

const vivos = (e: EstadoBomba) => e.jugadores.map((_, i) => i).filter((i) => e.jugadores[i].vidas > 0)
const siguiente = (e: EstadoBomba, desde: number) => {
  const v = vivos(e)
  return v.find((i) => i > desde) ?? v[0] ?? 0
}

function ronda(e: EstadoBomba, ctx: Contexto, empieza: number): EstadoBomba {
  const categoria = nuevaCategoria(e, ctx)
  if (!categoria) return e
  const [a, b] = e.segundos
  const explota = ctx.ahora + (a + ctx.azar() * Math.max(0, b - a)) * 1000
  return { ...e, fase: 'jugando', categoria, usadas: [...e.usadas, categoria.id].slice(-60), respuestas: [], explota, exploto: null, ronda: e.ronda + 1, tiene: empieza, fallo: null }
}

/** Respuesta del que tiene la bomba: vale si es un personaje de la categoría que no ha salido. */
function responder(e: EstadoBomba, ctx: Contexto, texto: string, aMano = false): EstadoBomba {
  if (e.fase !== 'jugando' || !e.categoria) return e
  const j = e.jugadores[e.tiene]
  const t = texto.trim().slice(0, 60)
  if (!t) return e
  const id = indiceNombres(ctx.datos.personajes).get(normalizar(t))
  const p = id !== undefined ? ctx.datos.personajes.find((x) => x.id === id) : undefined
  const repetido = !!p && e.respuestas.some((r) => r.nombre === p.nombre)
  const vale = aMano ? !repetido : !!p && e.categoria.ids.includes(p.id) && !repetido
  if (!vale) {
    const motivo = repetido ? 'ya ha salido' : !p ? 'no lo encuentro' : 'no es de esta categoría'
    return { ...e, fallo: { id: j.id, texto: `«${t}»: ${motivo}`, n: (e.fallo?.n ?? 0) + 1 } }
  }
  const nombre = p?.nombre ?? t
  return { ...e, respuestas: [...e.respuestas, { quien: j.nombre, nombre, n: e.respuestas.length + 1 }], tiene: siguiente(e, e.tiene), fallo: null }
}

function explotar(e: EstadoBomba): EstadoBomba {
  if (e.fase !== 'jugando') return e
  const jugadores = e.jugadores.map((j, i) => (i === e.tiene ? { ...j, vidas: Math.max(0, j.vidas - 1) } : j))
  const t = { ...e, jugadores, explota: null, exploto: e.tiene }
  return { ...t, fase: vivos(t).length <= 1 ? 'fin' : 'explotado' }
}

const inicial = (): EstadoBomba => ({
  fase: 'lobby', jugadores: [], tiene: 0, categoria: null, usadas: [], respuestas: [], explota: null, exploto: null, ronda: 0, vidas: 2, segundos: [20, 45], facil: true, fallo: null,
})

export const bomba = definirJuego<EstadoBomba, AccionBomba>({
  id: 'bomba',
  nombre: 'La bomba',
  descripcion: 'Di un personaje de la categoría antes de que te explote la bomba.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), vidas: e.vidas, segundos: e.segundos, facil: e.facil }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config': {
        if (e.fase === 'jugando') return e
        const vidas = a.vidas !== undefined ? Math.max(1, Math.min(5, Math.round(a.vidas))) : e.vidas
        const s = a.segundos ?? e.segundos
        const min = Math.max(5, Math.min(120, Math.round(s[0])))
        const max = Math.max(min, Math.min(180, Math.round(s[1])))
        return { ...e, vidas, segundos: [min, max], facil: a.facil ?? e.facil }
      }
      case 'empezar': {
        const sala = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, 16)
        if (sala.length < 2) return e
        const t = { ...e, ronda: 0, usadas: [], jugadores: sala.map((j) => ({ id: j.id, nombre: j.nombre, vidas: e.vidas })) }
        const r = ronda(t, ctx, Math.floor(ctx.azar() * sala.length))
        return r === t ? e : r
      }
      case 'ronda':
        // Empieza la siguiente ronda el que explotó (si sigue vivo) o el siguiente.
        return e.fase === 'explotado' ? ronda(e, ctx, e.exploto !== null && e.jugadores[e.exploto].vidas > 0 ? e.exploto : siguiente(e, e.exploto ?? 0)) : e
      case 'responder':
        return responder(e, ctx, String(a.texto ?? ''))
      case 'vale':
        // El presentador da por buena la respuesta (dicha en voz alta o que la app no reconoce).
        return responder(e, ctx, String(a.texto || 'Respuesta dada por buena'), true)
      case 'otraCategoria':
        return e.fase === 'jugando' ? { ...e, categoria: nuevaCategoria(e, ctx) ?? e.categoria, respuestas: [] } : e
      case 'quitar': {
        const i = Number(a.i)
        if (!e.jugadores[i] || e.fase === 'lobby') return e
        const jugadores = e.jugadores.map((j, k) => (k === i ? { ...j, vidas: 0 } : j))
        const t = { ...e, jugadores }
        const v = vivos(t)
        if (v.length <= 1) return { ...t, fase: 'fin', explota: null }
        return e.tiene === i ? { ...t, tiene: siguiente(t, i) } : t
      }
      case 'lobby':
        return { ...inicial(), vidas: e.vidas, segundos: e.segundos, facil: e.facil }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaBombaJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      return {
        fase: e.fase,
        enPartida: yo >= 0,
        categoria: e.categoria?.texto ?? null,
        meToca: e.fase === 'jugando' && e.tiene === yo,
        tiene: e.jugadores[e.tiene]?.nombre ?? null,
        vidas: e.jugadores[yo]?.vidas ?? 0,
        respuestas: e.respuestas.slice(-8),
        fallo: e.fallo?.id === id ? e.fallo : null,
        exploto: e.exploto !== null ? (e.jugadores[e.exploto]?.nombre ?? null) : null,
        yoExplote: e.exploto === yo,
        ganador: e.fase === 'fin' ? (e.jugadores.find((j) => j.vidas > 0)?.nombre ?? null) : null,
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; texto?: unknown }
      if (x?.t !== 'responder' || e.jugadores[e.tiene]?.id !== id) return e
      return responder(e, ctx, String(x.texto ?? ''))
    },
  },
  proximoCambio: (e) => (e.fase === 'jugando' ? e.explota : null),
  vencer: (e, ctx) => (e.fase === 'jugando' && e.explota !== null && ctx.ahora >= e.explota ? explotar(e) : e),
  historial: (a, d) => (d.fase === 'fin' && a.fase !== 'fin' ? { titulo: `Gana ${d.jugadores.find((j) => j.vidas > 0)?.nombre ?? 'nadie'}`, detalle: `${d.ronda} rondas` } : null),
  control: (e, ctx) => ({
    ...e,
    // Ni el presentador ve cuándo explota.
    explota: null,
    posibles: e.categoria?.ids.length ?? 0,
    ejemplos: e.categoria ? e.categoria.ids.map((id) => ctx.datos.personajes.find((p) => p.id === id)?.nombre).filter((n): n is string => !!n && !e.respuestas.some((r) => r.nombre === n)).slice(0, 6) : [],
    categoria: e.categoria ? { ...e.categoria, ids: [] } : null,
  }),
  publica: (e): VistaBombaPublica => ({
    fase: e.fase,
    categoria: e.categoria?.texto ?? null,
    tiene: e.fase === 'jugando' ? (e.jugadores[e.tiene]?.nombre ?? null) : null,
    jugadores: e.jugadores.map((j, i) => ({ nombre: j.nombre, vidas: j.vidas, tiene: e.fase === 'jugando' && i === e.tiene })),
    respuestas: e.respuestas.slice(-10),
    exploto: e.exploto !== null ? (e.jugadores[e.exploto]?.nombre ?? null) : null,
    ronda: e.ronda,
    fallo: e.fallo ? { n: e.fallo.n } : null,
    ganador: e.fase === 'fin' ? (e.jugadores.find((j) => j.vidas > 0)?.nombre ?? null) : null,
  }),
})

export type VistaBombaJugador = {
  fase: EstadoBomba['fase']
  enPartida: boolean
  categoria: string | null
  meToca: boolean
  tiene: string | null
  vidas: number
  respuestas: RespuestaBomba[]
  fallo: EstadoBomba['fallo']
  exploto: string | null
  yoExplote: boolean
  ganador: string | null
}
export type VistaBombaControl = Omit<EstadoBomba, 'categoria'> & { categoria: Categoria | null; posibles: number; ejemplos: string[] }
export type VistaBombaPublica = {
  fase: EstadoBomba['fase']
  categoria: string | null
  tiene: string | null
  jugadores: { nombre: string; vidas: number; tiene: boolean }[]
  respuestas: RespuestaBomba[]
  exploto: string | null
  ronda: number
  fallo: { n: number } | null
  ganador: string | null
}
