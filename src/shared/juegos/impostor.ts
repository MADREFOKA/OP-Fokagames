/**
 * El impostor, con la sala de móviles. Todos reciben el mismo personaje menos el impostor (o los dos), que recibe
 * una pista o un personaje parecido. Por turnos dicen algo del personaje; luego votan desde el móvil a quién
 * echan. Ganan los inocentes si echan a todos los impostores; ganan los impostores si igualan a los inocentes.
 * Las reglas son las del impostor de Fokagames (la web). Aquí la app es la anfitriona: cada móvil recibe solo
 * su carta y OBS solo lo público.
 */
import type { Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'

export const MIN_IMPOSTOR = 3
export const MAX_IMPOSTOR = 12

export type Mini = { nombre: string; imagen: string | null }
export type Carta = { impostor: boolean; personaje: Mini | null; pista: string | null }
export type ConfigImpostor = { impostores: 1 | 2; tipo: 'pista' | 'parecido'; dificultad: 2 | 3 | 5 }
export type Resultado = { expulsado: number | null; empatados?: number[]; eraImpostor?: boolean }

export type EstadoImpostor = {
  fase: 'lobby' | 'ronda' | 'votar' | 'resultado'
  config: ConfigImpostor
  partida: number
  ronda: number
  /** Jugadores de la partida (se fijan al empezar; los de la sala que entren luego esperan a la siguiente). */
  jugadores: { id: string; nombre: string }[]
  cartas: Carta[]
  impostores: number[]
  secreto: Mini | null
  expulsados: number[]
  votos: (number | null)[]
  ultimo: Resultado | null
  ganan: 'inocentes' | 'impostores' | null
  habla: number
  /** El presentador puede mirar las cartas en el panel (si no juega). */
  verCartas: boolean
}

export type AccionImpostor =
  | { t: 'config'; config: Partial<ConfigImpostor> }
  | { t: 'empezar' }
  | { t: 'votar' }
  | { t: 'recuento' }
  | { t: 'siguiente' }
  | { t: 'otra' }
  | { t: 'lobby' }
  | { t: 'verCartas'; ver: boolean }

const mini = (p: Personaje): Mini => ({ nombre: p.nombre, imagen: p.imagen })
export const impostoresPosibles = (n: number) => (n >= 6 ? 2 : 1)
const vivos = (e: EstadoImpostor) => e.jugadores.map((_, i) => i).filter((i) => !e.expulsados.includes(i))

function barajar<T>(l: T[], r: () => number) {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Personaje parecido: comparte afiliación, arco de debut, raza o tipo de fruta (con algo de azar). */
export function parecido(p: Personaje, personajes: Personaje[], r: () => number): Personaje {
  const puntos = (q: Personaje) =>
    q.afiliaciones.filter((a) => p.afiliaciones.includes(a)).length * 3 +
    (q.debutArco && q.debutArco === p.debutArco ? 2 : 0) +
    q.razas.filter((x) => x !== 'Humano' && p.razas.includes(x)).length * 2 +
    q.frutaTipos.filter((x) => p.frutaTipos.includes(x)).length +
    (q.sexo === p.sexo ? 0.5 : 0) +
    r() * 0.9
  const otros = personajes.filter((q) => q.id !== p.id && q.dificultad <= 3)
  const pool = otros.length ? otros : personajes.filter((q) => q.id !== p.id)
  return pool.map((q) => ({ q, s: puntos(q) })).sort((a, b) => b.s - a.s)[0]?.q ?? p
}

/** Pista para el impostor: un dato del personaje que no lo delata del todo. */
export function pistaImpostor(p: Personaje, r: () => number): string {
  const raza = p.razas.find((x) => x !== 'Humano')
  const opciones = [
    p.afiliaciones[0] && `Está relacionado con ${p.afiliaciones[0]}`,
    p.debutArco && `Aparece por primera vez en ${p.debutArco}`,
    raza && `Es de raza ${raza.toLowerCase()}`,
    p.frutaTipos[0] && `Tiene una fruta ${p.frutaTipos[0]}`,
    p.origen && p.origen !== 'Desconocido' && `Nació en ${p.origen === 'Grand Line' ? 'el ' : ''}${p.origen}`,
  ].filter((x): x is string => !!x)
  return opciones.length ? opciones[Math.floor(r() * opciones.length)] : 'Es un personaje de One Piece'
}

function repartir(e: EstadoImpostor, ctx: Contexto): EstadoImpostor {
  const n = e.jugadores.length
  const r = ctx.azar
  const todos = ctx.datos.personajes
  const pool = todos.filter((p) => p.dificultad <= e.config.dificultad)
  const base = pool.length >= 20 ? pool : todos
  if (!base.length) return e
  const secreto = base[Math.floor(r() * base.length)]
  const cuantos = Math.min(e.config.impostores, impostoresPosibles(n))
  const impostores = barajar([...Array(n).keys()], r).slice(0, cuantos).sort((a, b) => a - b)
  const otro = parecido(secreto, base, r)
  const pista = pistaImpostor(secreto, r)
  const cartas = [...Array(n).keys()].map(
    (i): Carta =>
      !impostores.includes(i)
        ? { impostor: false, personaje: mini(secreto), pista: null }
        : e.config.tipo === 'pista'
          ? { impostor: true, personaje: null, pista }
          : { impostor: true, personaje: mini(otro), pista: null },
  )
  return {
    ...e, fase: 'ronda', partida: e.partida + 1, ronda: 1, cartas, impostores, secreto: mini(secreto), expulsados: [],
    votos: Array(n).fill(null), ultimo: null, ganan: null, habla: Math.floor(r() * n),
  }
}

/** El más votado sale; si hay empate en cabeza, no sale nadie. */
export function recuento(votos: number[]): Resultado {
  const c = new Map<number, number>()
  for (const v of votos) c.set(v, (c.get(v) ?? 0) + 1)
  const max = Math.max(...c.values())
  const top = [...c.entries()].filter(([, k]) => k === max).map(([i]) => i)
  return top.length === 1 ? { expulsado: top[0] } : { expulsado: null, empatados: top.sort((a, b) => a - b) }
}

function contar(e: EstadoImpostor): EstadoImpostor {
  const votos = vivos(e).map((i) => e.votos[i]).filter((x): x is number => x !== null)
  if (!votos.length) return e
  const r = recuento(votos)
  if (r.expulsado !== null) r.eraImpostor = e.impostores.includes(r.expulsado)
  const expulsados = r.expulsado === null ? e.expulsados : [...e.expulsados, r.expulsado]
  const quedan = e.jugadores.map((_, i) => i).filter((i) => !expulsados.includes(i))
  const imp = quedan.filter((i) => e.impostores.includes(i)).length
  const ganan = imp === 0 ? 'inocentes' : quedan.length - imp <= imp ? 'impostores' : null
  return { ...e, fase: 'resultado', expulsados, ultimo: r, ganan }
}

const conectado = (ctx: Contexto, id: string) => !!ctx.sala.jugadores.find((j) => j.id === id)?.conectado
/** Votan todos los que siguen y están conectados. */
const todosVotaron = (e: EstadoImpostor, ctx: Contexto) => vivos(e).every((i) => e.votos[i] !== null || !conectado(ctx, e.jugadores[i].id))

/** El siguiente que habla (entre los que siguen en juego). */
const siguienteHabla = (e: EstadoImpostor, desde: number) => {
  const v = vivos(e)
  return v.find((i) => i > desde) ?? v[0] ?? 0
}

const inicial = (): EstadoImpostor => ({
  fase: 'lobby', config: { impostores: 1, tipo: 'pista', dificultad: 3 }, partida: 0, ronda: 1, jugadores: [], cartas: [], impostores: [],
  secreto: null, expulsados: [], votos: [], ultimo: null, ganan: null, habla: 0, verCartas: false,
})

export const impostor = definirJuego<EstadoImpostor, AccionImpostor>({
  id: 'impostor',
  nombre: 'El impostor',
  descripcion: 'Cartas privadas en el móvil; OBS ve solo lo público.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), config: e.config }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config': {
        if (e.fase !== 'lobby' && !e.ganan) return e
        const c = a.config ?? {}
        const config: ConfigImpostor = {
          impostores: c.impostores === 2 ? 2 : c.impostores === 1 ? 1 : e.config.impostores,
          tipo: c.tipo === 'parecido' || c.tipo === 'pista' ? c.tipo : e.config.tipo,
          dificultad: c.dificultad === 2 || c.dificultad === 3 || c.dificultad === 5 ? c.dificultad : e.config.dificultad,
        }
        return { ...e, config }
      }
      case 'empezar':
      case 'otra': {
        if (a.t === 'empezar' ? e.fase !== 'lobby' : !(e.fase === 'resultado' && e.ganan)) return e
        // Juegan los que están conectados ahora en la sala.
        const jugadores = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_IMPOSTOR).map(({ id, nombre }) => ({ id, nombre }))
        if (jugadores.length < MIN_IMPOSTOR) return e
        return repartir({ ...e, jugadores }, ctx)
      }
      case 'votar':
        return e.fase === 'ronda' ? { ...e, fase: 'votar', votos: Array(e.jugadores.length).fill(null) } : e
      case 'recuento':
        return e.fase === 'votar' ? contar(e) : e
      case 'siguiente':
        return e.fase === 'resultado' && !e.ganan ? { ...e, fase: 'ronda', ronda: e.ronda + 1, ultimo: null, habla: siguienteHabla(e, e.habla) } : e
      case 'lobby':
        return e.fase === 'lobby' ? e : { ...inicial(), config: e.config, partida: e.partida }
      case 'verCartas':
        return e.verCartas === !!a.ver ? e : { ...e, verCartas: !!a.ver }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaImpostorJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const fin = e.fase === 'resultado' && !!e.ganan
      return {
        fase: e.fase,
        enPartida: yo >= 0,
        yo,
        carta: e.fase !== 'lobby' && yo >= 0 ? e.cartas[yo] ?? null : null,
        fuera: e.expulsados.includes(yo),
        jugadores: e.jugadores.map((j, i) => ({ nombre: j.nombre, fuera: e.expulsados.includes(i), votado: e.votos[i] !== null && e.votos[i] !== undefined })),
        miVoto: yo >= 0 ? (e.votos[yo] ?? null) : null,
        ronda: e.ronda,
        habla: e.fase === 'lobby' ? null : e.habla,
        ultimo: e.ultimo,
        ganan: e.ganan,
        solucion: fin ? { impostores: e.impostores, secreto: e.secreto } : null,
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; a?: number }
      if (x?.t !== 'voto' || e.fase !== 'votar') return e
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const v = vivos(e)
      const objetivo = Number(x.a)
      if (!v.includes(yo) || !v.includes(objetivo) || objetivo === yo) return e
      const t = { ...e, votos: e.votos.map((y, i) => (i === yo ? objetivo : y)) }
      return todosVotaron(t, ctx) ? contar(t) : t
    },
  },
  control: (e, ctx): VistaImpostorControl => ({
    ...e,
    cartas: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.cartas : [],
    impostores: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.impostores : [],
    secreto: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.secreto : null,
    votado: e.votos.map((x) => x !== null && x !== undefined),
    votos: [],
    conectados: ctx.sala.jugadores.filter((j) => j.conectado).length,
    maxImpostores: impostoresPosibles(Math.max(ctx.sala.jugadores.filter((j) => j.conectado).length, e.jugadores.length)),
  }),
  publica: (e): VistaImpostorPublica => {
    const fin = e.fase === 'resultado' && !!e.ganan
    return {
      fase: e.fase,
      ronda: e.ronda,
      jugadores: e.jugadores.map((j, i) => ({
        nombre: j.nombre,
        fuera: e.expulsados.includes(i),
        votado: e.fase === 'votar' && e.votos[i] !== null && e.votos[i] !== undefined,
        impostor: fin ? e.impostores.includes(i) : null,
      })),
      habla: e.fase === 'ronda' ? e.habla : null,
      ultimo: e.fase === 'resultado' ? e.ultimo : null,
      ganan: e.ganan,
      secreto: fin ? e.secreto : null,
    }
  },
})

export type VistaImpostorJugador = {
  fase: EstadoImpostor['fase']
  enPartida: boolean
  yo: number
  carta: Carta | null
  fuera: boolean
  jugadores: { nombre: string; fuera: boolean; votado: boolean }[]
  miVoto: number | null
  ronda: number
  habla: number | null
  ultimo: Resultado | null
  ganan: EstadoImpostor['ganan']
  solucion: { impostores: number[]; secreto: Mini | null } | null
}

export type VistaImpostorControl = Omit<EstadoImpostor, 'votos'> & { votos: []; votado: boolean[]; conectados: number; maxImpostores: number }

export type VistaImpostorPublica = {
  fase: EstadoImpostor['fase']
  ronda: number
  jugadores: { nombre: string; fuera: boolean; votado: boolean; impostor: boolean | null }[]
  habla: number | null
  ultimo: Resultado | null
  ganan: EstadoImpostor['ganan']
  secreto: Mini | null
}
