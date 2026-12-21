/**
 * Votación del chat: una persona = un voto (cuenta el último), Twitch y Kick juntos y el resultado separado por
 * plataforma. Funciones puras: la usan «Votación y sorteo» y, más adelante, el comodín del Yonkoncurso.
 */
import { clavePersona, leerVoto, type MensajeChat, type Plataforma } from '../chat'

export type Votacion = {
  opciones: string[]
  inicio: number
  /** Cuándo se cierra sola (ms) o null si se cierra a mano. */
  fin: number | null
  abierta: boolean
  /** persona → [opción, plataforma] */
  votos: Record<string, [opcion: number, plataforma: Plataforma]>
}

export type Recuento = {
  porOpcion: number[]
  porPlataforma: Record<Plataforma, number[]>
  total: number
  /** Las más votadas (varias si hay empate; vacía si no hay votos). */
  ganadoras: number[]
}

export const MAX_OPCIONES = 10

export function nuevaVotacion(opciones: string[], segundos: number | null, ahora: number): Votacion {
  const limpias = opciones.map((o) => o.trim().slice(0, 60)).filter(Boolean).slice(0, MAX_OPCIONES)
  return { opciones: limpias, inicio: ahora, fin: segundos && segundos > 0 ? ahora + segundos * 1000 : null, abierta: limpias.length >= 2, votos: {} }
}

export const abiertaAhora = (v: Votacion, ahora: number) => v.abierta && (v.fin === null || ahora < v.fin)

export function votar(v: Votacion, m: MensajeChat, ahora: number): Votacion {
  if (!v.abierta) return v
  if (v.fin !== null && ahora >= v.fin) return { ...v, abierta: false }
  const opcion = leerVoto(m.texto, v.opciones)
  if (opcion === null) return v
  const k = clavePersona(m)
  if (v.votos[k]?.[0] === opcion) return v
  return { ...v, votos: { ...v.votos, [k]: [opcion, m.plataforma] } }
}

export const cerrar = (v: Votacion): Votacion => (v.abierta ? { ...v, abierta: false } : v)

export function recuento(v: Votacion): Recuento {
  const n = v.opciones.length
  const cero = () => Array(n).fill(0) as number[]
  const porOpcion = cero()
  const porPlataforma: Record<Plataforma, number[]> = { twitch: cero(), kick: cero(), simulado: cero() }
  let total = 0
  for (const [opcion, plataforma] of Object.values(v.votos)) {
    if (opcion < 0 || opcion >= n) continue
    porOpcion[opcion]++
    porPlataforma[plataforma][opcion]++
    total++
  }
  const max = Math.max(0, ...porOpcion)
  const ganadoras = max === 0 ? [] : porOpcion.flatMap((c, i) => (c === max ? [i] : []))
  return { porOpcion, porPlataforma, total, ganadoras }
}

/** Letra de cada opción tal como se vota (A, B, C…). */
export const letra = (i: number) => String.fromCharCode(65 + i)
