/** Cómo se define un juego: estado inicial, una función pura que aplica acciones y sus dos vistas. */
import type { AccionChat, MensajeChat } from './chat'
import type { Datos } from './datos'
import type { Banco } from './preguntas'
import type { EstadoSala } from './sala'

export type Contexto = {
  datos: Datos
  /** Milisegundos (Date.now()), para temporizadores. */
  ahora: number
  azar: () => number
  /** Jugadores de la sala de móviles (conectados o no). */
  sala: EstadoSala
  /** Preguntas del presentador (CSV) y cuáles se han usado ya. */
  preguntas: Banco
}

/**
 * Lo que un juego pide hacer fuera de él al cambiar de estado (los juegos son puros y no tocan nada):
 * marcar preguntas como usadas, un timeout en el chat, un mensaje en el chat.
 */
export type Efecto =
  | { t: 'usadas'; ids: string[] }
  | { t: 'chat'; a: Extract<AccionChat, { t: 'timeout' } | { t: 'decir' }> }
  | { t: 'historial'; titulo: string; detalle?: string }

export type ModuloJuego<E = unknown, A = unknown> = {
  id: string
  nombre: string
  descripcion: string
  inicial: () => E
  /** Devuelve el estado nuevo, o el mismo si la acción no vale. Nunca modifica `e`. */
  aplicar: (e: E, a: A, ctx: Contexto) => E
  /** Lo que ven el panel y la tablet. */
  control: (e: E, ctx: Contexto) => unknown
  /** Lo que ve OBS: nada secreto. */
  publica: (e: E, ctx: Contexto) => unknown
  /** Opcional: un mensaje del chat mientras el juego está activo. Devuelve el mismo estado si no le interesa. */
  chat?: (e: E, m: MensajeChat, ctx: Contexto) => E
  /** Opcional: juegos con móviles. Lo que ve cada jugador y qué pasa cuando toca algo en su móvil. */
  jugador?: {
    vista: (e: E, id: string, ctx: Contexto) => unknown
    /** `a` viene de un móvil: no es de fiar, hay que comprobarlo. */
    aplicar: (e: E, id: string, a: unknown, ctx: Contexto) => E
  }
  /** Opcional: efectos de pasar de `antes` a `despues`. */
  efectos?: (antes: E, despues: E, ctx: Contexto) => Efecto[]
  /** Opcional: si este cambio termina una partida, qué se apunta en el historial. */
  historial?: (antes: E, despues: E, ctx: Contexto) => { titulo: string; detalle?: string } | null
  /** Opcional: qué se conserva al reiniciar el juego (p. ej. el ranking de campeones). Por defecto, nada. */
  reiniciar?: (e: E) => E
  /** Opcional: cuándo cambia sola la vista (fin de una cuenta atrás), para avisar a las pantallas a tiempo. */
  proximoCambio?: (e: E, ctx: Contexto) => number | null
  /** Opcional: qué cambia en el estado cuando llega `proximoCambio` (p. ej. explota la bomba). */
  vencer?: (e: E, ctx: Contexto) => E
}

export const definirJuego = <E, A>(m: ModuloJuego<E, A>) => m as unknown as ModuloJuego
