/**
 * Mensajes entre el núcleo de la app y sus pantallas (panel del PC, tablet, overlay de OBS y móviles).
 *
 * El núcleo es la única fuente de verdad: guarda el estado de todos los juegos, aplica las acciones que le
 * mandan y devuelve a cada pantalla su vista. Hay dos vistas:
 * - control: la del panel y la tablet; puede llevar respuestas.
 * - publica: la del overlay de OBS; nunca lleva nada secreto.
 */
import type { InfoDatos } from './datos'

export type Rol = 'control' | 'publica'

export type MensajeCliente =
  | { t: 'hola'; rol: Rol; pin?: string; /** la vista previa del panel: no cuenta como OBS */ previa?: boolean }
  | { t: 'accion'; juego: string | null; a: unknown }

export type MensajeServidor =
  | { t: 'vista'; v: VistaControl | VistaPublica }
  | { t: 'rechazado'; motivo: 'pin' | 'rol' }
  | { t: 'error'; texto: string }

/** Acciones del sistema (juego = null). */
export type AccionSistema =
  | { t: 'elegirJuego'; id: string | null }
  | { t: 'actualizarDatos' }
  | { t: 'reiniciarJuego'; id: string }
  | { t: 'nuevoPin' }

export type InfoJuego = { id: string; nombre: string; descripcion: string; disponible: boolean }

export type Sistema = {
  version: string
  /** URLs para abrir el panel en la tablet (una por red), la primera es la recomendada. */
  urlsPanel: string[]
  urlOverlay: string
  pin: string
  /** QR (SVG) con la primera URL del panel y el PIN. */
  qrPanel: string
  pantallas: { control: number; publica: number }
  datos: InfoDatos
}

export type VistaControl = {
  rol: 'control'
  juego: string | null
  juegos: InfoJuego[]
  /** Vista de control de cada juego que tiene estado. */
  control: Record<string, unknown>
  sistema: Sistema
}

export type VistaPublica = {
  rol: 'publica'
  juego: string | null
  /** Vista pública del juego activo. */
  publica: unknown
}
