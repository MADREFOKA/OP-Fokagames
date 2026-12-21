/**
 * Sorteo entre quienes escriben un comando (el «sacrificio» del Yonkoncurso o cualquier otro).
 * Cada persona se apunta una vez. Funciones puras.
 */
import { clavePersona, esComando, type MensajeChat, type Plataforma } from '../chat'

export type Apuntado = { plataforma: Plataforma; usuarioId: string; usuario: string }

export type Sorteo = {
  comando: string
  excluirMods: boolean
  abierto: boolean
  fin: number | null
  /** persona → apuntado, en orden de llegada */
  apuntados: Record<string, Apuntado>
  ganador: Apuntado | null
}

export const nuevoSorteo = (comando = '!sacrifico', excluirMods = false): Sorteo => ({
  comando, excluirMods, abierto: false, fin: null, apuntados: {}, ganador: null,
})

export function abrir(s: Sorteo, segundos: number | null, ahora: number): Sorteo {
  return { ...s, abierto: true, fin: segundos && segundos > 0 ? ahora + segundos * 1000 : null, apuntados: {}, ganador: null }
}

export const abiertoAhora = (s: Sorteo, ahora: number) => s.abierto && (s.fin === null || ahora < s.fin)

export function apuntar(s: Sorteo, m: MensajeChat, ahora: number): Sorteo {
  if (!s.abierto) return s
  if (s.fin !== null && ahora >= s.fin) return { ...s, abierto: false }
  if (!esComando(m.texto, s.comando)) return s
  if (m.streamer || (s.excluirMods && m.mod)) return s
  const k = clavePersona(m)
  if (s.apuntados[k]) return s
  return { ...s, apuntados: { ...s.apuntados, [k]: { plataforma: m.plataforma, usuarioId: m.usuarioId, usuario: m.usuario } } }
}

/** Cierra (si estaba abierto) y elige a uno al azar. Sin apuntados, no hay ganador. */
export function elegir(s: Sorteo, azar: () => number): Sorteo {
  const lista = Object.values(s.apuntados)
  const ganador = lista.length ? lista[Math.floor(azar() * lista.length)] : null
  return { ...s, abierto: false, ganador }
}

export const cuantos = (s: Sorteo) => Object.keys(s.apuntados).length
