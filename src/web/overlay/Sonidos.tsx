/**
 * Sonidos comunes de los juegos en OBS: los mismos para todos, para que suenen de la misma familia.
 * Cada juego dice qué «marcas» mira; cuando una cambia, suena su sonido. Al abrir OBS o cambiar de juego no suena nada.
 * Convención: una marca de texto suena cuando cambia a otro texto; una de número, solo cuando sube.
 */
import { useContext, useEffect, useRef } from 'react'
import { sonar, TemaCtx } from './diseno'

export type Sonido = 'acierto' | 'fallo' | 'turno' | 'revelar' | 'voltear' | 'explosion'
const SRC: Record<Sonido, string> = {
  acierto: 'app:sonidos/bien.ogg',
  fallo: 'app:sonidos/mal.ogg',
  turno: 'app:sonidos/turno.ogg',
  revelar: 'app:sonidos/revelar.ogg',
  voltear: 'app:sonidos/voltear.ogg',
  explosion: 'app:sonidos/explosion.ogg',
}
/** Si cambian varias a la vez, suena solo la más importante. */
const ORDEN: Sonido[] = ['explosion', 'acierto', 'fallo', 'revelar', 'voltear', 'turno']

type Marcas = Partial<Record<Sonido, string | number | null | undefined>>
type V = any // eslint-disable-line @typescript-eslint/no-explicit-any

const cuenta = (xs: unknown[] | undefined, f: (x: V) => boolean) => (xs ?? []).filter(f).length

/** Qué mira cada juego. */
function marcas(juego: string, v: V): Marcas {
  switch (juego) {
    case 'impostor': {
      const r = v.fase === 'resultado' && v.ultimo ? v.ronda : null
      return {
        turno: v.fase === 'ronda' ? `r${v.ronda}` : null,
        revelar: r !== null && v.ultimo.expulsado === null ? `e${r}` : null,
        acierto: r !== null && v.ultimo.expulsado !== null && v.ultimo.eraImpostor ? `a${r}` : null,
        fallo: r !== null && v.ultimo.expulsado !== null && !v.ultimo.eraImpostor ? `f${r}` : null,
      }
    }
    case 'adivina':
      return { acierto: cuenta(v.jugadores, (j) => j.acertado !== null), turno: v.fase === 'jugando' && v.turno !== null ? `t${v.turno}` : null }
    case 'interrogatorio':
      return { acierto: cuenta(v.jugadores, (j) => j.acertado), turno: v.fase === 'jugando' && v.turno !== null ? `t${v.turno}` : null }
    case 'codigo': {
      const u = v.ultimo
      const c = u ? v.cartas?.[u.i] : null
      if (!u || !c) return {}
      if (c.color === 'bomba') return { explosion: u.n }
      return u.bien ? { acierto: u.n } : { fallo: u.n }
    }
    case 'bomba':
      return {
        explosion: v.fase === 'explotado' || v.fase === 'fin' ? `x${v.ronda}` : null,
        fallo: v.fallo?.n,
        turno: v.fase === 'jugando' ? v.tiene : null,
      }
    case 'odle':
      return { fallo: cuenta(v.intentos, (x) => !x.acierto), acierto: v.ganador ? `g${v.ganador}` : null }
    case 'linea':
    case 'recompensa':
      return { revelar: v.fase === 'revelado' ? `r${v.ronda}` : null }
    case 'draft':
      return { voltear: v.ultimo?.n, revelar: v.ganador !== null && v.ganador !== undefined ? `g${v.ganador}` : null }
    case 'top8':
      return { voltear: v.actual?.n }
    case 'pulsador':
      return { turno: v.abierto ? null : (v.orden?.length ?? 0) }
    case 'votacion':
      return {
        revelar: v.votacion && !v.votacion.abierta && v.votacion.total > 0 ? `v${v.votacion.pregunta}` : null,
        acierto: v.sorteo?.ganador ? `s${v.sorteo.ganador}` : null,
      }
    default:
      return {}
  }
}

export function SonidosJuego({ juego, v }: { juego: string; v: unknown }) {
  const tema = useContext(TemaCtx)
  const antes = useRef<{ juego: string; m: Marcas } | null>(null)
  useEffect(() => {
    const m = marcas(juego, v)
    const previo = antes.current
    antes.current = { juego, m }
    if (!previo || previo.juego !== juego) return
    const suena = ORDEN.find((k) => {
      const a = previo.m[k]
      const b = m[k]
      if (b === null || b === undefined) return false
      return typeof b === 'number' ? b > (typeof a === 'number' ? a : 0) : b !== a
    })
    if (suena) sonar(SRC[suena], tema)
  }, [juego, v, tema])
  return null
}
