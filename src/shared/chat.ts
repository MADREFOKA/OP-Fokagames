/** Chat de Twitch y Kick (y el simulador) con un formato común. */
import { normalizar } from './texto'

export type Plataforma = 'twitch' | 'kick' | 'simulado'

export type MensajeChat = {
  plataforma: Plataforma
  /** Id del usuario en su plataforma (para no contar dos veces a la misma persona). */
  usuarioId: string
  /** Nombre visible. */
  usuario: string
  texto: string
  mod: boolean
  sub: boolean
  /** El dueño del canal. */
  streamer: boolean
  /** Milisegundos. */
  cuando: number
}

/** Una persona = plataforma + id. Así «pepe» de Twitch y «pepe» de Kick son dos personas. */
export const clavePersona = (m: Pick<MensajeChat, 'plataforma' | 'usuarioId'>) => `${m.plataforma}:${m.usuarioId}`

export type EstadoConexion =
  | { estado: 'desconectado'; error?: string }
  | { estado: 'esperando-codigo'; codigo: string; url: string; caduca: number }
  | { estado: 'conectando'; canal?: string }
  | { estado: 'conectado'; canal: string }
  | { estado: 'reconectando'; canal: string; error?: string }

export type InfoChat = {
  twitch: EstadoConexion
  kick: EstadoConexion & { chatroomId?: number }
  /** Últimos mensajes (los más nuevos al final). */
  ultimos: MensajeChat[]
}

/** Acciones de sistema para el chat (juego = null). */
export type AccionChat =
  | { t: 'twitchConectar' }
  | { t: 'twitchDesconectar'; /** también borra la sesión guardada */ olvidar?: boolean }
  | { t: 'kickConectar'; canal: string; chatroomId?: number }
  | { t: 'kickDesconectar' }
  | { t: 'simular'; usuario: string; texto: string; plataforma?: 'twitch' | 'kick'; mod?: boolean }
  | { t: 'timeout'; plataforma: Plataforma; usuarioId: string; usuario: string; segundos: number; motivo?: string }
  | { t: 'decir'; texto: string }

/** Comando escrito tal cual, sin importar mayúsculas ni acentos («!Sacrificó» = «!sacrifico»). */
export const esComando = (texto: string, comando: string) => {
  const limpio = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
  return limpio(comando) !== '' && limpio(texto) === limpio(comando)
}

/**
 * Qué opción vota un mensaje: «A», «b», «!voto c», «!2», «2» o el texto de la opción («Zoro»).
 * Devuelve el índice de la opción o null.
 */
export function leerVoto(texto: string, opciones: string[]): number | null {
  const t = normalizar(texto).replace(/^voto /, '')
  if (!t || opciones.length === 0) return null
  if (t.length === 1 && t >= 'a' && t <= 'z') {
    const i = t.charCodeAt(0) - 97
    return i < opciones.length ? i : null
  }
  if (/^\d{1,2}$/.test(t)) {
    const i = Number(t) - 1
    return i >= 0 && i < opciones.length ? i : null
  }
  const i = opciones.findIndex((o) => normalizar(o) === t)
  return i >= 0 ? i : null
}
