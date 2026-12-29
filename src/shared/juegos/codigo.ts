/**
 * Código secreto (como Codenames): dos equipos y un tablero de 25 personajes. El capitán de cada equipo ve en su
 * móvil de qué color es cada uno: 9 del equipo que empieza, 8 del otro, 7 neutrales y 1 bomba.
 * El capitán da una pista de una palabra y un número; su equipo toca personajes desde el móvil:
 * - de su color: sigue (hasta número + 1);
 * - neutral o del rival: se acaba el turno;
 * - la bomba: pierde la partida.
 * Gana el equipo que descubre antes todos los suyos. También se juega en voz alta, tocando desde el panel.
 */
import type { Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'

export type Color = 'rojo' | 'azul' | 'neutral' | 'bomba'
export type Equipo = 'rojo' | 'azul'
export type Carta = { nombre: string; imagen: string | null; color: Color; destapada: boolean }
export type Pista = { equipo: Equipo; palabra: string; numero: number; quedan: number }

export type EstadoCodigo = {
  fase: 'lobby' | 'jugando' | 'fin'
  nombres: Record<Equipo, string>
  /** id de jugador → equipo. */
  equipos: Record<string, Equipo>
  capitanes: Record<Equipo, string | null>
  cartas: Carta[]
  empieza: Equipo
  turno: Equipo
  pista: Pista | null
  ganador: Equipo | null
  porBomba: boolean
  dificultad: 1 | 2 | 3 | 5
  /** El presentador también juega: el panel no enseña los colores. */
  presentadorJuega: boolean
  /** Último personaje tocado, para OBS. */
  ultimo: { i: number; n: number } | null
}

export type AccionCodigo =
  | { t: 'nombres'; rojo?: string; azul?: string }
  | { t: 'equipo'; id: string; equipo: Equipo | null }
  | { t: 'capitan'; equipo: Equipo; id: string | null }
  | { t: 'repartir' }
  | { t: 'empezar' }
  | { t: 'pista'; palabra: string; numero: number }
  | { t: 'tocar'; i: number }
  | { t: 'pasar' }
  | { t: 'lobby' }
  | { t: 'dificultad'; d: 1 | 2 | 3 | 5 }
  | { t: 'presentadorJuega'; si: boolean }

export const otro = (q: Equipo): Equipo => (q === 'rojo' ? 'azul' : 'rojo')
const mini = (p: Personaje) => ({ nombre: p.nombre, imagen: p.imagen })

function barajar<T>(l: T[], r: () => number) {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 25 personajes distintos (con imagen si se puede) y sus colores. */
export function tablero(ctx: Contexto, dificultad: number, empieza: Equipo): Carta[] {
  const todos = ctx.datos.personajes.filter((p) => p.dificultad <= dificultad)
  const conImagen = todos.filter((p) => p.imagen)
  const pool = conImagen.length >= 25 ? conImagen : todos.length >= 25 ? todos : ctx.datos.personajes
  const elegidos = barajar(pool, ctx.azar).slice(0, 25)
  const colores = barajar<Color>([...Array(9).fill(empieza), ...Array(8).fill(otro(empieza)), ...Array(7).fill('neutral'), 'bomba'], ctx.azar)
  return elegidos.map((p, i) => ({ ...mini(p), color: colores[i], destapada: false }))
}

const quedan = (e: EstadoCodigo, q: Equipo) => e.cartas.filter((c) => c.color === q && !c.destapada).length

function tocar(e: EstadoCodigo, i: number): EstadoCodigo {
  const c = e.cartas[i]
  if (e.fase !== 'jugando' || !e.pista || !c || c.destapada) return e
  const cartas = e.cartas.map((x, k) => (k === i ? { ...x, destapada: true } : x))
  const t: EstadoCodigo = { ...e, cartas, ultimo: { i, n: (e.ultimo?.n ?? 0) + 1 } }
  if (c.color === 'bomba') return { ...t, fase: 'fin', ganador: otro(e.turno), porBomba: true, pista: null }
  // ¿Alguien ha descubierto ya todos los suyos? (también si el otro equipo toca el último por error)
  for (const q of ['rojo', 'azul'] as Equipo[]) if (!quedan(t, q)) return { ...t, fase: 'fin', ganador: q, pista: null }
  if (c.color !== e.turno) return { ...t, turno: otro(e.turno), pista: null }
  const restan = e.pista.quedan - 1
  return restan <= 0 ? { ...t, turno: otro(e.turno), pista: null } : { ...t, pista: { ...e.pista, quedan: restan } }
}

function darPista(e: EstadoCodigo, p: unknown, n: unknown): EstadoCodigo {
  if (e.fase !== 'jugando') return e
  const palabra = typeof p === 'string' ? p.trim().slice(0, 30) : ''
  const numero = Math.max(0, Math.min(9, Math.round(Number(n) || 0)))
  // 0 = «sin número»: se puede tocar sin límite, hasta fallar.
  return palabra ? { ...e, pista: { equipo: e.turno, palabra, numero, quedan: numero === 0 ? 25 : numero + 1 } } : e
}

const inicial = (): EstadoCodigo => ({
  fase: 'lobby', nombres: { rojo: 'Equipo rojo', azul: 'Equipo azul' }, equipos: {}, capitanes: { rojo: null, azul: null }, cartas: [], empieza: 'rojo', turno: 'rojo',
  pista: null, ganador: null, porBomba: false, dificultad: 2, presentadorJuega: false, ultimo: null,
})

export const codigo = definirJuego<EstadoCodigo, AccionCodigo>({
  id: 'codigo',
  nombre: 'Código secreto',
  descripcion: 'Dos equipos; los capitanes dan pistas de una palabra para descubrir a sus personajes.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), nombres: e.nombres, equipos: e.equipos, capitanes: e.capitanes, dificultad: e.dificultad, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'nombres':
        return { ...e, nombres: { rojo: a.rojo?.trim().slice(0, 24) || e.nombres.rojo, azul: a.azul?.trim().slice(0, 24) || e.nombres.azul } }
      case 'equipo': {
        const equipos = { ...e.equipos }
        if (a.equipo === 'rojo' || a.equipo === 'azul') equipos[String(a.id)] = a.equipo
        else delete equipos[String(a.id)]
        const capitanes = { ...e.capitanes }
        for (const q of ['rojo', 'azul'] as Equipo[]) if (capitanes[q] === a.id && equipos[a.id] !== q) capitanes[q] = null
        return { ...e, equipos, capitanes }
      }
      case 'capitan':
        if (a.equipo !== 'rojo' && a.equipo !== 'azul') return e
        if (a.id !== null && e.equipos[a.id] !== a.equipo) return e
        return { ...e, capitanes: { ...e.capitanes, [a.equipo]: a.id } }
      case 'repartir':
      case 'empezar': {
        if (a.t === 'repartir' && e.fase === 'jugando') return e
        const empieza: Equipo = ctx.azar() < 0.5 ? 'rojo' : 'azul'
        const cartas = tablero(ctx, e.dificultad, empieza)
        if (cartas.length < 25) return e
        return { ...e, fase: 'jugando', cartas, empieza, turno: empieza, pista: null, ganador: null, porBomba: false, ultimo: null }
      }
      case 'pista':
        return darPista(e, a.palabra, a.numero)
      case 'tocar':
        return tocar(e, Number(a.i))
      case 'pasar':
        return e.fase === 'jugando' && e.pista ? { ...e, turno: otro(e.turno), pista: null } : e
      case 'lobby':
        return { ...e, fase: 'lobby', cartas: [], pista: null, ganador: null, ultimo: null }
      case 'dificultad':
        return [1, 2, 3, 5].includes(a.d) ? { ...e, dificultad: a.d } : e
      case 'presentadorJuega':
        return { ...e, presentadorJuega: !!a.si }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaCodigoJugador => {
      const equipo = e.equipos[id] ?? null
      const capitan = !!equipo && e.capitanes[equipo] === id
      const fin = e.fase === 'fin'
      return {
        fase: e.fase,
        equipo,
        capitan,
        nombres: e.nombres,
        turno: e.turno,
        pista: e.pista,
        ganador: e.ganador,
        porBomba: e.porBomba,
        // El capitán ve todos los colores; los demás, solo los destapados.
        cartas: e.cartas.map((c) => ({ nombre: c.nombre, imagen: c.imagen, destapada: c.destapada, color: capitan || c.destapada || fin ? c.color : null })),
        quedan: { rojo: quedan(e, 'rojo'), azul: quedan(e, 'azul') },
      }
    },
    aplicar(e, id, a) {
      const x = a as { t?: string; equipo?: unknown; palabra?: unknown; numero?: unknown; i?: unknown }
      const equipo = e.equipos[id]
      if (x?.t === 'equipo') {
        const q = x.equipo === 'rojo' || x.equipo === 'azul' ? x.equipo : null
        if (q === (equipo ?? null)) return e
        const equipos = { ...e.equipos }
        if (q) equipos[id] = q
        else delete equipos[id]
        const capitanes = { ...e.capitanes }
        for (const k of ['rojo', 'azul'] as Equipo[]) if (capitanes[k] === id && equipos[id] !== k) capitanes[k] = null
        return { ...e, equipos, capitanes }
      }
      if (x?.t === 'serCapitan') {
        if (!equipo || e.capitanes[equipo]) return e
        return { ...e, capitanes: { ...e.capitanes, [equipo]: id } }
      }
      if (e.fase !== 'jugando' || equipo !== e.turno) return e
      const capitan = e.capitanes[equipo] === id
      if (x?.t === 'pista' && capitan && !e.pista) return darPista(e, x.palabra, x.numero)
      // Tocan los del equipo (no el capitán, que sabe los colores).
      if (x?.t === 'tocar' && !capitan) return tocar(e, Number(x.i))
      if (x?.t === 'pasar' && !capitan && e.pista) return { ...e, turno: otro(e.turno), pista: null }
      return e
    },
  },
  historial: (a, d) =>
    d.fase === 'fin' && a.fase !== 'fin' && d.ganador ? { titulo: `Gana ${d.nombres[d.ganador]}`, detalle: d.porBomba ? `${d.nombres[otro(d.ganador)]} tocó la bomba` : 'Descubrió todos sus personajes' } : null,
  control: (e, ctx): VistaCodigoControl => ({
    ...e,
    cartas: e.cartas.map((c) => ({ ...c, color: e.presentadorJuega && !c.destapada && e.fase !== 'fin' ? ('neutral' as Color) : c.color, oculto: e.presentadorJuega && !c.destapada && e.fase !== 'fin' })),
    sala: ctx.sala.jugadores.filter((j) => j.conectado).map(({ id, nombre }) => ({ id, nombre, equipo: e.equipos[id] ?? null })),
    quedan: { rojo: quedan(e, 'rojo'), azul: quedan(e, 'azul') },
  }),
  publica: (e): VistaCodigoPublica => ({
    fase: e.fase,
    nombres: e.nombres,
    turno: e.turno,
    pista: e.pista,
    ganador: e.ganador,
    porBomba: e.porBomba,
    ultimo: e.ultimo,
    cartas: e.cartas.map((c) => ({ nombre: c.nombre, imagen: c.imagen, destapada: c.destapada, color: c.destapada || e.fase === 'fin' ? c.color : null })),
    quedan: { rojo: quedan(e, 'rojo'), azul: quedan(e, 'azul') },
  }),
})

export type CartaVista = { nombre: string; imagen: string | null; destapada: boolean; color: Color | null }
export type VistaCodigoJugador = {
  fase: EstadoCodigo['fase']
  equipo: Equipo | null
  capitan: boolean
  nombres: Record<Equipo, string>
  turno: Equipo
  pista: Pista | null
  ganador: Equipo | null
  porBomba: boolean
  cartas: CartaVista[]
  quedan: Record<Equipo, number>
}
export type VistaCodigoControl = Omit<EstadoCodigo, 'cartas'> & {
  cartas: (Carta & { oculto: boolean })[]
  sala: { id: string; nombre: string; equipo: Equipo | null }[]
  quedan: Record<Equipo, number>
}
export type VistaCodigoPublica = {
  fase: EstadoCodigo['fase']
  nombres: Record<Equipo, string>
  turno: Equipo
  pista: Pista | null
  ganador: Equipo | null
  porBomba: boolean
  ultimo: EstadoCodigo['ultimo']
  cartas: CartaVista[]
  quedan: Record<Equipo, number>
}
