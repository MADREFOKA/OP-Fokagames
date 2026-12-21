/**
 * «Pulsador»: cada jugador tiene un botón en su móvil y gana quien pulsa antes. OBS enseña el orden.
 * Sirve para preguntas en voz alta en el podcast (y para probar la sala de móviles).
 */
import { definirJuego } from '../juego'

export type EstadoPulsador = {
  abierto: boolean
  /** Orden de pulsación: id del jugador y cuándo (ms desde que se abrió). */
  pulsados: { id: string; ms: number }[]
  desde: number
  /** Ronda, para que los móviles sepan que es una pulsación nueva. */
  ronda: number
  /** Jugadores que no pueden pulsar en esta ronda (han fallado). */
  bloqueados: string[]
}

export type AccionPulsador = { t: 'abrir' } | { t: 'cerrar' } | { t: 'bloquear'; id: string } | { t: 'limpiar' }

export type VistaPulsadorPublica = { abierto: boolean; orden: { nombre: string; ms: number }[] }
export type VistaPulsadorControl = EstadoPulsador & { orden: { id: string; nombre: string; ms: number; conectado: boolean }[] }
export type VistaPulsadorJugador = { abierto: boolean; ronda: number; puesto: number | null; bloqueado: boolean }

const nombres = (ids: { id: string; ms: number }[], jugadores: { id: string; nombre: string; conectado: boolean }[]) =>
  ids.map((p) => {
    const j = jugadores.find((x) => x.id === p.id)
    return { id: p.id, nombre: j?.nombre ?? '¿?', ms: p.ms, conectado: !!j?.conectado }
  })

export const pulsador = definirJuego<EstadoPulsador, AccionPulsador>({
  id: 'pulsador',
  nombre: 'Pulsador',
  descripcion: 'Un botón en el móvil de cada jugador: gana quien pulsa antes. Para preguntas en voz alta.',
  inicial: () => ({ abierto: false, pulsados: [], desde: 0, ronda: 0, bloqueados: [] }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'abrir':
        return { abierto: true, pulsados: [], desde: ctx.ahora, ronda: e.ronda + 1, bloqueados: [] }
      case 'cerrar':
        return e.abierto ? { ...e, abierto: false } : e
      case 'bloquear':
        // El primero falla: queda fuera y los demás pueden volver a pulsar.
        if (!e.pulsados.some((p) => p.id === a.id)) return e
        return { ...e, abierto: true, pulsados: e.pulsados.filter((p) => p.id !== a.id), bloqueados: [...e.bloqueados, a.id] }
      case 'limpiar':
        return { ...e, abierto: false, pulsados: [], bloqueados: [] }
      default:
        return e
    }
  },
  jugador: {
    vista: (e, id): VistaPulsadorJugador => {
      const i = e.pulsados.findIndex((p) => p.id === id)
      return { abierto: e.abierto, ronda: e.ronda, puesto: i >= 0 ? i + 1 : null, bloqueado: e.bloqueados.includes(id) }
    },
    aplicar(e, id, a, ctx) {
      if ((a as { t?: string })?.t !== 'pulsar' || !e.abierto) return e
      if (e.pulsados.some((p) => p.id === id) || e.bloqueados.includes(id)) return e
      return { ...e, pulsados: [...e.pulsados, { id, ms: ctx.ahora - e.desde }] }
    },
  },
  control: (e, ctx): VistaPulsadorControl => ({ ...e, orden: nombres(e.pulsados, ctx.sala.jugadores) }),
  publica: (e, ctx): VistaPulsadorPublica => ({ abierto: e.abierto, orden: nombres(e.pulsados, ctx.sala.jugadores).map(({ nombre, ms }) => ({ nombre, ms })) }),
})
