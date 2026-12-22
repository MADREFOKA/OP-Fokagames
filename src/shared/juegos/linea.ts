/**
 * Ordena la línea temporal: salen varios personajes, arcos o islas y hay que ordenarlos por su primera
 * aparición en el manga. Cada jugador ordena desde el móvil y lo envía; al revelar, OBS enseña el orden bueno
 * con el capítulo de cada uno. Un punto por cada uno en su sitio y 3 más si los tiene todos bien.
 */
import type { Datos } from '../datos'
import { definirJuego, type Contexto } from '../juego'

export const TIPOS_LINEA = { personajes: 'Personajes', arcos: 'Arcos', islas: 'Islas', mezcla: 'Mezcla' } as const
export type TipoLinea = keyof typeof TIPOS_LINEA
export type ItemLinea = { id: string; nombre: string; imagen: string | null; cap: number; tipo: 'personaje' | 'arco' | 'isla' }

export type EstadoLinea = {
  fase: 'parado' | 'ordenando' | 'revelado'
  tipo: TipoLinea
  cuantos: number
  dificultad: 1 | 2 | 3 | 5
  ronda: number
  /** En el orden en que salen (mezclados). */
  items: ItemLinea[]
  /** id de jugador → orden enviado (índices de `items`). */
  respuestas: Record<string, number[]>
  puntos: Record<string, { nombre: string; n: number }>
  /** Cuántos del orden bueno se ven ya en OBS al revelar (de uno en uno). */
  vistos: number
  /** El presentador también juega: el panel no enseña el orden bueno hasta revelar. */
  presentadorJuega: boolean
}

export type AccionLinea =
  | { t: 'config'; tipo?: TipoLinea; cuantos?: number; dificultad?: 1 | 2 | 3 | 5 }
  | { t: 'nueva' }
  | { t: 'revelar' }
  | { t: 'siguienteVisto' }
  | { t: 'todosVistos' }
  | { t: 'parar' }
  | { t: 'limpiarPuntos' }
  | { t: 'presentadorJuega'; si: boolean }

function candidatos(d: Datos, tipo: TipoLinea, dificultad: number): ItemLinea[] {
  const ps = (): ItemLinea[] =>
    d.personajes.filter((p) => p.debutCap && p.dificultad <= dificultad).map((p) => ({ id: `p${p.id}`, nombre: p.nombre, imagen: p.imagen, cap: p.debutCap!, tipo: 'personaje' }))
  const as = (): ItemLinea[] => d.arcos.filter((a) => a.capInicio).map((a) => ({ id: `a${a.id}`, nombre: a.nombre, imagen: a.imagen, cap: a.capInicio!, tipo: 'arco' }))
  const is = (): ItemLinea[] => d.islas.filter((i) => i.debutCap).map((i) => ({ id: `i${i.id}`, nombre: i.nombre, imagen: i.imagen, cap: i.debutCap!, tipo: 'isla' }))
  return tipo === 'personajes' ? ps() : tipo === 'arcos' ? as() : tipo === 'islas' ? is() : [...ps(), ...as(), ...is()]
}

/** N al azar, todos con capítulo distinto (para que haya un solo orden bueno). */
export function sacarItems(ctx: Contexto, tipo: TipoLinea, n: number, dificultad: number): ItemLinea[] {
  const pool = [...candidatos(ctx.datos, tipo, dificultad)]
  const r: ItemLinea[] = []
  while (r.length < n && pool.length) {
    const x = pool.splice(Math.floor(ctx.azar() * pool.length), 1)[0]
    if (!r.some((y) => y.cap === x.cap)) r.push(x)
  }
  return r
}

/** Orden bueno: índices de `items` de antes a después. */
export const ordenBueno = (items: ItemLinea[]) => items.map((x, i) => [x.cap, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)

export function puntuar(items: ItemLinea[], orden: number[]) {
  const bueno = ordenBueno(items)
  const bien = orden.filter((x, i) => bueno[i] === x).length
  return { bien, puntos: bien + (bien === items.length ? 3 : 0) }
}

const valido = (orden: unknown, n: number): orden is number[] =>
  Array.isArray(orden) && orden.length === n && new Set(orden).size === n && orden.every((x) => Number.isInteger(x) && x >= 0 && x < n)

const inicial = (): EstadoLinea => ({ fase: 'parado', tipo: 'personajes', cuantos: 5, dificultad: 2, ronda: 0, items: [], respuestas: {}, puntos: {}, vistos: 0, presentadorJuega: false })

export const linea = definirJuego<EstadoLinea, AccionLinea>({
  id: 'linea',
  nombre: 'Ordena la línea temporal',
  descripcion: 'Ordena personajes, arcos o islas por su primera aparición, desde el móvil.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), tipo: e.tipo, cuantos: e.cuantos, dificultad: e.dificultad, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config': {
        const tipo = a.tipo && a.tipo in TIPOS_LINEA ? a.tipo : e.tipo
        const cuantos = a.cuantos ? Math.max(3, Math.min(8, Math.round(a.cuantos))) : e.cuantos
        const dificultad = a.dificultad && [1, 2, 3, 5].includes(a.dificultad) ? a.dificultad : e.dificultad
        return { ...e, tipo, cuantos, dificultad }
      }
      case 'nueva': {
        const items = sacarItems(ctx, e.tipo, e.cuantos, e.dificultad)
        if (items.length < 3) return e
        return { ...e, fase: 'ordenando', ronda: e.ronda + 1, items, respuestas: {}, vistos: 0 }
      }
      case 'revelar': {
        if (e.fase !== 'ordenando') return e
        const puntos = { ...e.puntos }
        for (const [id, orden] of Object.entries(e.respuestas)) {
          const j = ctx.sala.jugadores.find((x) => x.id === id)
          puntos[id] = { nombre: j?.nombre ?? puntos[id]?.nombre ?? 'Jugador', n: (puntos[id]?.n ?? 0) + puntuar(e.items, orden).puntos }
        }
        return { ...e, fase: 'revelado', puntos, vistos: 0 }
      }
      case 'siguienteVisto':
        return e.fase === 'revelado' && e.vistos < e.items.length ? { ...e, vistos: e.vistos + 1 } : e
      case 'todosVistos':
        return e.fase === 'revelado' ? { ...e, vistos: e.items.length } : e
      case 'parar':
        return { ...e, fase: 'parado', items: [], respuestas: {}, vistos: 0 }
      case 'limpiarPuntos':
        return { ...e, puntos: {} }
      case 'presentadorJuega':
        return { ...e, presentadorJuega: !!a.si }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaLineaJugador => ({
      fase: e.fase,
      ronda: e.ronda,
      items: e.items.map(({ id: i, nombre, imagen, tipo }) => ({ id: i, nombre, imagen, tipo })),
      enviado: e.respuestas[id] ?? null,
      resultado: e.fase === 'revelado' && e.respuestas[id] ? puntuar(e.items, e.respuestas[id]) : null,
      bueno: e.fase === 'revelado' ? ordenBueno(e.items).map((i) => ({ i, cap: e.items[i].cap })) : null,
      puntos: e.puntos[id]?.n ?? 0,
    }),
    aplicar(e, id, a) {
      const x = a as { t?: string; orden?: unknown }
      if (x?.t !== 'orden' || e.fase !== 'ordenando' || !valido(x.orden, e.items.length)) return e
      return { ...e, respuestas: { ...e.respuestas, [id]: x.orden } }
    },
  },
  historial: (a, d) => {
    if (d.fase !== 'revelado' || a.fase === 'revelado') return null
    const mejor = Object.entries(d.respuestas)
      .map(([id, o]) => ({ n: d.puntos[id]?.nombre ?? id, ...puntuar(d.items, o) }))
      .sort((x, y) => y.bien - x.bien)[0]
    return { titulo: `Ronda ${d.ronda}: ${TIPOS_LINEA[d.tipo].toLowerCase()}`, detalle: mejor ? `Mejor: ${mejor.n} (${mejor.bien}/${d.items.length})` : 'Nadie envió su orden' }
  },
  control: (e, ctx) => ({
    ...e,
    items: e.presentadorJuega && e.fase !== 'revelado' ? e.items.map((x) => ({ ...x, cap: 0 })) : e.items,
    bueno: e.presentadorJuega && e.fase !== 'revelado' ? [] : ordenBueno(e.items),
    enviados: ctx.sala.jugadores.filter((j) => j.conectado).map((j) => ({ id: j.id, nombre: j.nombre, enviado: !!e.respuestas[j.id], bien: e.fase === 'revelado' && e.respuestas[j.id] ? puntuar(e.items, e.respuestas[j.id]).bien : null })),
  }),
  publica: (e, ctx): VistaLineaPublica => ({
    fase: e.fase,
    ronda: e.ronda,
    tipo: e.tipo,
    items: e.items.map(({ nombre, imagen, tipo }) => ({ nombre, imagen, tipo })),
    bueno: e.fase === 'revelado' ? ordenBueno(e.items).slice(0, e.vistos).map((i) => ({ i, cap: e.items[i].cap })) : [],
    enviados: Object.keys(e.respuestas).length,
    jugadores: ctx.sala.jugadores.filter((j) => j.conectado).length,
    ranking: e.fase === 'revelado' && e.vistos >= e.items.length ? Object.values(e.puntos).sort((x, y) => y.n - x.n).slice(0, 8) : null,
  }),
})

export type VistaLineaJugador = {
  fase: EstadoLinea['fase']
  ronda: number
  items: Omit<ItemLinea, 'cap'>[]
  enviado: number[] | null
  resultado: { bien: number; puntos: number } | null
  bueno: { i: number; cap: number }[] | null
  puntos: number
}
export type VistaLineaControl = EstadoLinea & { bueno: number[]; enviados: { id: string; nombre: string; enviado: boolean; bien: number | null }[] }
export type VistaLineaPublica = {
  fase: EstadoLinea['fase']
  ronda: number
  tipo: TipoLinea
  items: Omit<ItemLinea, 'cap' | 'id'>[]
  bueno: { i: number; cap: number }[]
  enviados: number
  jugadores: number
  ranking: { nombre: string; n: number }[] | null
}
