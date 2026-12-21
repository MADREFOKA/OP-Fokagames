/** Cómo se define un juego: estado inicial, una función pura que aplica acciones y sus dos vistas. */
import type { Datos } from './datos'

export type Contexto = {
  datos: Datos
  /** Milisegundos (Date.now()), para temporizadores. */
  ahora: number
  azar: () => number
}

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
}

export const definirJuego = <E, A>(m: ModuloJuego<E, A>) => m as unknown as ModuloJuego
