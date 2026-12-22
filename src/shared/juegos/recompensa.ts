/**
 * ¿Cuánto vale su recompensa?: sale un personaje y cada uno dice cuánto cree que vale su recompensa (desde el
 * móvil, o el chat escribiendo la cifra). Gana quien más se acerque; con «sin pasarse», como en El precio
 * justo, solo cuenta quien no se pasa.
 */
import { clavePersona, type MensajeChat } from '../chat'
import type { Personaje } from '../datos'
import { definirJuego } from '../juego'

export type Apuesta = { nombre: string; cantidad: number; de: 'movil' | 'chat' }

export type EstadoRecompensa = {
  fase: 'parado' | 'apostando' | 'revelado'
  personaje: number | null
  dificultad: 1 | 2 | 3 | 5
  sinPasarse: boolean
  chat: boolean
  ronda: number
  /** clave (id de jugador o persona del chat) → apuesta. */
  apuestas: Record<string, Apuesta>
  puntos: Record<string, { nombre: string; n: number }>
  usados: number[]
  /** El presentador también juega: el panel no enseña la cifra ni las apuestas hasta revelar. */
  presentadorJuega: boolean
}

export type AccionRecompensa =
  | { t: 'config'; dificultad?: 1 | 2 | 3 | 5; sinPasarse?: boolean; chat?: boolean }
  | { t: 'nuevo'; id?: number }
  | { t: 'revelar' }
  | { t: 'parar' }
  | { t: 'limpiarPuntos' }
  | { t: 'presentadorJuega'; si: boolean }

/**
 * Lee una cifra de berries escrita a mano: «1500000000», «1.500.000.000», «1500 millones», «1,5 mil millones»,
 * «1500M», «1.5B», «3 mil». Devuelve null si no es una cifra.
 */
export function leerCantidad(t: string): number | null {
  const s = t.toLowerCase().replace(/berries|berry|฿|b\$/g, ' ').trim()
  const m = s.match(/^(\d+(?:[.,]\d+)*)\s*(mil\s+millones|millones|millon|millón|mil|bn|b|m|k)?$/)
  if (!m) return null
  let n: string = m[1]
  const unidad = m[2]?.replace(/\s+/g, ' ')
  // Con unidad, la coma o el punto son decimales («1,5 mil millones»); sin unidad, son miles.
  if (unidad) {
    const partes = n.split(/[.,]/)
    n = partes.length === 2 && partes[1].length !== 3 ? `${partes[0]}.${partes[1]}` : partes.join('')
  } else n = n.replace(/[.,]/g, '')
  const base = Number(n)
  if (!Number.isFinite(base)) return null
  const mult = { 'mil millones': 1e9, bn: 1e9, b: 1e9, millones: 1e6, millon: 1e6, millón: 1e6, m: 1e6, mil: 1e3, k: 1e3 }[unidad ?? ''] ?? 1
  const r = Math.round(base * mult)
  return r > 0 && r < 1e13 ? r : null
}

/** Ganadores: la menor distancia (sin pasarse, si toca). Devuelve claves. */
export function ganadores(apuestas: Record<string, Apuesta>, real: number, sinPasarse: boolean) {
  const l = Object.entries(apuestas).filter(([, a]) => !sinPasarse || a.cantidad <= real)
  if (!l.length) return []
  const d = (a: Apuesta) => Math.abs(real - a.cantidad)
  const min = Math.min(...l.map(([, a]) => d(a)))
  return l.filter(([, a]) => d(a) === min).map(([k]) => k)
}

const conRecompensa = (ps: Personaje[], dificultad: number) => ps.filter((p) => p.recompensa && p.recompensa > 0 && p.dificultad <= dificultad)

const inicial = (): EstadoRecompensa => ({ fase: 'parado', personaje: null, dificultad: 3, sinPasarse: true, chat: true, ronda: 0, apuestas: {}, puntos: {}, usados: [], presentadorJuega: false })

export const recompensa = definirJuego<EstadoRecompensa, AccionRecompensa>({
  id: 'recompensa',
  nombre: '¿Cuánto vale su recompensa?',
  descripcion: 'Adivina la recompensa de un personaje; gana quien más se acerque.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), dificultad: e.dificultad, sinPasarse: e.sinPasarse, chat: e.chat, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config':
        return {
          ...e,
          dificultad: a.dificultad && [1, 2, 3, 5].includes(a.dificultad) ? a.dificultad : e.dificultad,
          sinPasarse: a.sinPasarse ?? e.sinPasarse,
          chat: a.chat ?? e.chat,
        }
      case 'nuevo': {
        const ps = ctx.datos.personajes
        let p = typeof a.id === 'number' ? ps.find((x) => x.id === a.id && x.recompensa) : undefined
        if (!p) {
          let pool = conRecompensa(ps, e.dificultad).filter((x) => !e.usados.includes(x.id))
          if (!pool.length) pool = conRecompensa(ps, e.dificultad)
          if (!pool.length) pool = conRecompensa(ps, 5)
          p = pool[Math.floor(ctx.azar() * pool.length)]
        }
        if (!p) return e
        return { ...e, fase: 'apostando', personaje: p.id, ronda: e.ronda + 1, apuestas: {}, usados: [...e.usados, p.id].slice(-300) }
      }
      case 'revelar': {
        const p = ctx.datos.personajes.find((x) => x.id === e.personaje)
        if (e.fase !== 'apostando' || !p?.recompensa) return e
        const puntos = { ...e.puntos }
        for (const k of ganadores(e.apuestas, p.recompensa, e.sinPasarse)) puntos[k] = { nombre: e.apuestas[k].nombre, n: (puntos[k]?.n ?? 0) + 1 }
        return { ...e, fase: 'revelado', puntos }
      }
      case 'parar':
        return { ...e, fase: 'parado', personaje: null, apuestas: {} }
      case 'limpiarPuntos':
        return { ...e, puntos: {} }
      case 'presentadorJuega':
        return { ...e, presentadorJuega: !!a.si }
      default:
        return e
    }
  },
  chat(e, m: MensajeChat) {
    if (!e.chat || e.fase !== 'apostando') return e
    const n = leerCantidad(m.texto)
    if (n === null) return e
    const k = `chat:${clavePersona(m)}`
    if (e.apuestas[k]?.cantidad === n) return e
    return { ...e, apuestas: { ...e.apuestas, [k]: { nombre: m.usuario, cantidad: n, de: 'chat' } } }
  },
  jugador: {
    vista: (e, id, ctx): VistaRecompensaJugador => {
      const p = ctx.datos.personajes.find((x) => x.id === e.personaje)
      const mia = e.apuestas[`m:${id}`]
      return {
        fase: e.fase,
        personaje: p ? { nombre: p.nombre, imagen: p.imagen } : null,
        sinPasarse: e.sinPasarse,
        mia: mia?.cantidad ?? null,
        real: e.fase === 'revelado' ? (p?.recompensa ?? null) : null,
        gano: e.fase === 'revelado' && !!p?.recompensa && ganadores(e.apuestas, p.recompensa, e.sinPasarse).includes(`m:${id}`),
        puntos: e.puntos[`m:${id}`]?.n ?? 0,
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; cantidad?: unknown }
      if (x?.t !== 'apostar' || e.fase !== 'apostando') return e
      const n = typeof x.cantidad === 'number' ? Math.round(x.cantidad) : leerCantidad(String(x.cantidad ?? ''))
      if (!n || n <= 0 || n >= 1e13) return e
      const j = ctx.sala.jugadores.find((y) => y.id === id)
      return { ...e, apuestas: { ...e.apuestas, [`m:${id}`]: { nombre: j?.nombre ?? 'Jugador', cantidad: n, de: 'movil' } } }
    },
  },
  historial: (a, d, ctx) => {
    if (d.fase !== 'revelado' || a.fase === 'revelado') return null
    const p = ctx.datos.personajes.find((x) => x.id === d.personaje)
    if (!p?.recompensa) return null
    const g = ganadores(d.apuestas, p.recompensa, d.sinPasarse).map((k) => d.apuestas[k].nombre)
    return { titulo: `${p.nombre}: ${p.recompensa.toLocaleString('es-ES')} ฿`, detalle: g.length ? `Más cerca: ${g.join(', ')}` : 'Nadie acertó' }
  },
  control: (e, ctx) => {
    const p = ctx.datos.personajes.find((x) => x.id === e.personaje)
    const tapado = e.presentadorJuega && e.fase !== 'revelado'
    return {
      ...e,
      usados: [],
      // Si el presentador juega, tampoco ve las cifras de los demás antes de revelar.
      apuestas: tapado ? Object.fromEntries(Object.entries(e.apuestas).map(([k, x]) => [k, { ...x, cantidad: 0 }])) : e.apuestas,
      personajeInfo: p ? { nombre: p.nombre, imagen: p.imagen, recompensa: tapado ? null : p.recompensa } : null,
      ganadores: p?.recompensa && !tapado ? ganadores(e.apuestas, p.recompensa, e.sinPasarse) : [],
    }
  },
  publica: (e, ctx): VistaRecompensaPublica => {
    const p = ctx.datos.personajes.find((x) => x.id === e.personaje)
    const real = e.fase === 'revelado' ? (p?.recompensa ?? null) : null
    const lista = Object.entries(e.apuestas)
    const g = real ? ganadores(e.apuestas, real, e.sinPasarse) : []
    return {
      fase: e.fase,
      ronda: e.ronda,
      personaje: p ? { nombre: p.nombre, imagen: p.imagen } : null,
      sinPasarse: e.sinPasarse,
      chat: e.chat,
      apuestas: lista.length,
      real,
      // Al revelar, los 6 más cerca (sin pasarse, si toca).
      cerca: real
        ? lista
            .filter(([, a]) => !e.sinPasarse || a.cantidad <= real)
            .sort(([, x], [, y]) => Math.abs(real - x.cantidad) - Math.abs(real - y.cantidad))
            .slice(0, 6)
            .map(([k, a]) => ({ nombre: a.nombre, cantidad: a.cantidad, gana: g.includes(k) }))
        : [],
      ranking: Object.values(e.puntos).sort((x, y) => y.n - x.n).slice(0, 6),
    }
  },
})

export type VistaRecompensaJugador = {
  fase: EstadoRecompensa['fase']
  personaje: { nombre: string; imagen: string | null } | null
  sinPasarse: boolean
  mia: number | null
  real: number | null
  gano: boolean
  puntos: number
}
export type VistaRecompensaControl = EstadoRecompensa & { personajeInfo: { nombre: string; imagen: string | null; recompensa: number | null } | null; ganadores: string[] }
export type VistaRecompensaPublica = {
  fase: EstadoRecompensa['fase']
  ronda: number
  personaje: { nombre: string; imagen: string | null } | null
  sinPasarse: boolean
  chat: boolean
  apuestas: number
  real: number | null
  cerca: { nombre: string; cantidad: number; gana: boolean }[]
  ranking: { nombre: string; n: number }[]
}
