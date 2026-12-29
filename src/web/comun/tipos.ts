import type { TipoCarta } from '../../shared/juegos/codigo'

/** Icono para las cartas sin imagen y etiqueta corta de cada tipo (Código secreto). */
export const ICONO_TIPO: Record<TipoCarta, string> = { personaje: '?', barco: '⛵', isla: '🏝️', fruta: '🍇', arma: '⚔️' }
export const ETIQUETA_TIPO: Record<TipoCarta, string> = { personaje: 'Personaje', barco: 'Barco', isla: 'Isla', fruta: 'Fruta', arma: 'Objeto' }
