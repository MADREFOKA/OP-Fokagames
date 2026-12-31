/**
 * Código secreto (como Codenames): dos equipos y un tablero de 25 personajes. El capitán de cada equipo ve en su
 * móvil de qué color es cada uno: 9 del equipo que empieza, 8 del otro, 7 neutrales y 1 bomba.
 * El capitán da una pista de una palabra y un número; su equipo toca personajes desde el móvil:
 * - de su color: sigue (hasta número + 1);
 * - neutral o del rival: se acaba el turno;
 * - la bomba: pierde la partida.
 * Gana el equipo que descubre antes todos los suyos. También se juega en voz alta, tocando desde el panel.
 */
import { definirJuego, type Contexto } from '../juego'

export type Color = 'rojo' | 'azul' | 'neutral' | 'bomba'
export type Equipo = 'rojo' | 'azul'
/** De qué puede ser cada carta del tablero. */
export const TIPOS_CARTA = { personaje: 'Personajes', barco: 'Barcos', isla: 'Islas', fruta: 'Frutas', arma: 'Armas y objetos' } as const
export type TipoCarta = keyof typeof TIPOS_CARTA
export type Carta = { nombre: string; imagen: string | null; tipo: TipoCarta; color: Color; destapada: boolean }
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
  /** Qué sale en el tablero (mezclado). */
  tipos: TipoCarta[]
  /** Cuántas bombas (1 a 3; salen de las neutrales). */
  bombas?: number
  /** El presentador también juega: el panel no enseña los colores. */
  presentadorJuega: boolean
  /** Último personaje tocado, para OBS. */
  ultimo: { i: number; n: number; bien?: boolean } | null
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
  | { t: 'tipos'; tipos: TipoCarta[] }
  | { t: 'bombas'; n: number }
  | { t: 'presentadorJuega'; si: boolean }

export const otro = (q: Equipo): Equipo => (q === 'rojo' ? 'azul' : 'rojo')

function barajar<T>(l: T[], r: () => number) {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

type Ficha = { nombre: string; imagen: string | null; tipo: TipoCarta }

/** Lo que puede salir de cada tipo (primero lo que tiene imagen; personajes según lo conocidos que sean). */
function candidatas(ctx: Contexto, tipo: TipoCarta, dificultad: number): Ficha[] {
  const d = ctx.datos
  const conImagenPrimero = (l: Ficha[]) => {
    const con = l.filter((x) => x.imagen)
    return con.length >= 25 ? con : l
  }
  switch (tipo) {
    case 'personaje': {
      const ps = d.personajes.filter((p) => p.dificultad <= dificultad)
      return conImagenPrimero((ps.length >= 25 ? ps : d.personajes).map((p) => ({ nombre: p.nombre, imagen: p.imagen, tipo })))
    }
    case 'barco':
      return conImagenPrimero(d.barcos.map((b) => ({ nombre: b.nombre, imagen: b.imagen ?? b.jollyRoger, tipo })))
    case 'isla':
      return conImagenPrimero(d.islas.map((i) => ({ nombre: i.nombre, imagen: i.imagen, tipo })))
    case 'fruta':
      return d.frutas.map((f) => ({ nombre: f.nombre, imagen: null, tipo }))
    case 'arma':
      return (d.armas ?? []).map((a) => ({ nombre: a.nombre, imagen: a.imagen, tipo }))
  }
}

/** 25 cartas distintas, repartidas a partes iguales entre los tipos elegidos, y sus colores. */
export function tablero(ctx: Contexto, dificultad: number, empieza: Equipo, tipos: TipoCarta[] = ['personaje'], bombas = 1): Carta[] {
  const montones = (tipos.length ? tipos : (['personaje'] as TipoCarta[])).map((t) => barajar(candidatas(ctx, t, dificultad), ctx.azar)).filter((m) => m.length)
  const elegidas: Ficha[] = []
  const vistos = new Set<string>()
  // Una de cada tipo por vuelta, hasta 25 (si un tipo se acaba, siguen los demás).
  while (elegidas.length < 25 && montones.some((m) => m.length)) {
    for (const m of montones) {
      const x = m.shift()
      if (x && !vistos.has(x.nombre.toLowerCase())) {
        vistos.add(x.nombre.toLowerCase())
        elegidas.push(x)
      }
      if (elegidas.length === 25) break
    }
  }
  const b = Math.max(1, Math.min(3, Math.round(bombas)))
  const colores = barajar<Color>([...Array(9).fill(empieza), ...Array(8).fill(otro(empieza)), ...Array(8 - b).fill('neutral'), ...Array(b).fill('bomba')], ctx.azar)
  return barajar(elegidas, ctx.azar).map((x, i) => ({ ...x, color: colores[i], destapada: false }))
}

const quedan = (e: EstadoCodigo, q: Equipo) => e.cartas.filter((c) => c.color === q && !c.destapada).length

function tocar(e: EstadoCodigo, i: number): EstadoCodigo {
  const c = e.cartas[i]
  if (e.fase !== 'jugando' || !e.pista || !c || c.destapada) return e
  const cartas = e.cartas.map((x, k) => (k === i ? { ...x, destapada: true } : x))
  const t: EstadoCodigo = { ...e, cartas, ultimo: { i, n: (e.ultimo?.n ?? 0) + 1, bien: c.color === e.turno } }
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
  pista: null, ganador: null, porBomba: false, dificultad: 2, tipos: ['personaje'], presentadorJuega: false, ultimo: null,
})

export const codigo = definirJuego<EstadoCodigo, AccionCodigo>({
  id: 'codigo',
  nombre: 'Código secreto',
  descripcion: 'Dos equipos; los capitanes dan pistas de una palabra para descubrir a sus personajes.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), nombres: e.nombres, equipos: e.equipos, capitanes: e.capitanes, dificultad: e.dificultad, tipos: e.tipos ?? ['personaje'], presentadorJuega: e.presentadorJuega }),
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
        if (!e.tipos) e = { ...e, tipos: ['personaje'] }
        if (a.t === 'repartir' && e.fase === 'jugando') return e
        const empieza: Equipo = ctx.azar() < 0.5 ? 'rojo' : 'azul'
        const cartas = tablero(ctx, e.dificultad, empieza, e.tipos, e.bombas ?? 1)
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
      case 'bombas':
        return e.fase === 'jugando' ? e : { ...e, bombas: Math.max(1, Math.min(3, Math.round(Number(a.n) || 1))) }
      case 'tipos': {
        const tipos = (Array.isArray(a.tipos) ? a.tipos : []).filter((t): t is TipoCarta => t in TIPOS_CARTA)
        return tipos.length && e.fase !== 'jugando' ? { ...e, tipos: [...new Set(tipos)] } : e
      }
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
        cartas: e.cartas.map((c) => ({ nombre: c.nombre, imagen: c.imagen, tipo: c.tipo ?? 'personaje', destapada: c.destapada, color: capitan || c.destapada || fin ? c.color : null })),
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
    cartas: e.cartas.map((c) => ({ nombre: c.nombre, imagen: c.imagen, tipo: c.tipo ?? 'personaje', destapada: c.destapada, color: c.destapada || e.fase === 'fin' ? c.color : null })),
    quedan: { rojo: quedan(e, 'rojo'), azul: quedan(e, 'azul') },
  }),
})

export type CartaVista = { nombre: string; imagen: string | null; tipo: TipoCarta; destapada: boolean; color: Color | null }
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
