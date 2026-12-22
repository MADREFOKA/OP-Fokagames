/**
 * Sala para los móviles de los jugadores. La app es la anfitriona: guarda la partida y manda a cada móvil solo su
 * vista (como en El impostor de la web). Los móviles entran de dos formas:
 * - A distancia o en casa: página pública (GitHub Pages) + PeerJS (WebRTC), con el código de la sala.
 * - En la misma wifi, sin internet: http://IP-del-PC:4800/jugar (WebSocket directo).
 */

export const MAX_JUGADORES = 16
/** Letras sin ambigüedad (sin I, L, O, 0, 1) para dictar el código en voz alta. */
export const LETRAS_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const PREFIJO_PEER = 'opfokagames-'

export type JugadorSala = { id: string; nombre: string; conectado: boolean }

export type EstadoSala = { abierta: boolean; codigo: string; jugadores: JugadorSala[] }

/** Servidor de PeerJS propio (si no, el público y gratuito de PeerJS). */
export type OpcionesPeer = { host: string; port: number; path: string; secure: boolean }

/** Del móvil a la app (por PeerJS o por WebSocket en la red local). */
export type MensajeJugador = { t: 'hola'; id: string; nombre: string } | { t: 'jugar'; a: unknown }

/** Lo que ve cada jugador en su móvil. */
export type VistaJugador = {
  codigo: string
  yo: { id: string; nombre: string }
  juego: string | null
  nombreJuego: string | null
  /** Nombre, logo y color del streamer. */
  perfil?: import('./perfil').Perfil
  /** La vista privada del juego activo para este jugador (null si el juego no usa móviles). */
  privada: unknown
}

/** De la app al móvil. */
export type MensajeAJugador =
  | { t: 'vista'; v: VistaJugador }
  | { t: 'rechazado'; motivo: 'cerrada' | 'llena' | 'echado' }

/** Entre el núcleo y la ventana oculta que hace de anfitriona PeerJS («puente»). */
export type DelPuente =
  | { t: 'hola'; rol: 'puente' }
  | { t: 'deJugador'; id: string; m: MensajeJugador }
  | { t: 'fueraJugador'; id: string }
  | { t: 'estadoPuente'; estado: 'abierto' | 'error'; error?: string }
export type AlPuente =
  | { t: 'sala'; codigo: string | null; peer: OpcionesPeer | null }
  | { t: 'aJugador'; id: string; m: MensajeAJugador }
  | { t: 'cerrarJugador'; id: string }

export const limpiarNombre = (n: string) => n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20)

export const limpiarCodigo = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)

export function nuevoCodigo(azar: () => number = Math.random, largo = 4) {
  let c = ''
  for (let i = 0; i < largo; i++) c += LETRAS_CODIGO[Math.floor(azar() * LETRAS_CODIGO.length)]
  return c
}

/** Si el nombre ya está cogido, «Nombre 2», «Nombre 3»… */
export function nombreLibre(jugadores: JugadorSala[], nombre: string, id: string) {
  const usados = new Set(jugadores.filter((j) => j.id !== id).map((j) => j.nombre.toLowerCase()))
  if (!usados.has(nombre.toLowerCase())) return nombre
  for (let n = 2; ; n++) if (!usados.has(`${nombre} ${n}`.toLowerCase())) return `${nombre} ${n}`
}

/** «host:puerto/ruta» (o «http://…») → opciones de PeerJS. Vacío o mal escrito → null (servidor público). */
export function leerPeer(texto: string): OpcionesPeer | null {
  const t = texto.trim()
  if (!t) return null
  try {
    const u = new URL(/^\w+:\/\//.test(t) ? t : `https://${t}`)
    const secure = u.protocol === 'https:' || u.protocol === 'wss:'
    return { host: u.hostname, port: Number(u.port) || (secure ? 443 : 80), path: u.pathname || '/', secure }
  } catch {
    return null
  }
}
