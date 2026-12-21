/**
 * «Votación y sorteo»: una encuesta para el chat (A, B, C… o 1, 2, 3…) con barras en OBS, y un sorteo entre
 * quienes escriben un comando. Sirve en cualquier momento del directo y para probar los bots.
 */
import type { Plataforma } from '../chat'
import { definirJuego } from '../juego'
import { abiertaAhora, cerrar, MAX_OPCIONES, nuevaVotacion, recuento, votar, type Recuento, type Votacion } from '../herramientas/votacion'
import { abiertoAhora, abrir, apuntar, cuantos, elegir, nuevoSorteo, type Apuntado, type Sorteo } from '../herramientas/sorteo'

export type Modo = 'votacion' | 'sorteo'

export type EstadoVotacion = {
  modo: Modo
  pregunta: string
  opciones: string[]
  segundos: number
  votacion: Votacion | null
  /** Enseñar el resultado en OBS al terminar. */
  verResultado: boolean
  sorteo: Sorteo
  segundosSorteo: number
}

export type AccionVotacion =
  | { t: 'modo'; modo: Modo }
  | { t: 'configurar'; pregunta: string; opciones: string[]; segundos: number }
  | { t: 'iniciar' }
  | { t: 'parar' }
  | { t: 'verResultado'; ver: boolean }
  | { t: 'quitar' }
  | { t: 'configurarSorteo'; comando: string; segundos: number; excluirMods: boolean }
  | { t: 'abrirSorteo' }
  | { t: 'elegirGanador' }
  | { t: 'quitarSorteo' }

export type VistaVotacionPublica = {
  modo: Modo
  votacion: null | {
    pregunta: string
    opciones: string[]
    porOpcion: number[]
    total: number
    ganadoras: number[]
    abierta: boolean
    fin: number | null
  }
  sorteo: null | { comando: string; abierto: boolean; fin: number | null; apuntados: number; ganador: string | null }
}

export type VistaVotacionControl = Omit<EstadoVotacion, 'votacion' | 'sorteo'> & {
  votacion: null | (Recuento & { abierta: boolean; fin: number | null; opciones: string[] })
  sorteo: Omit<Sorteo, 'apuntados'> & { abiertoAhora: boolean; apuntados: number; ultimos: Apuntado[] }
}

const segundosValidos = (n: unknown, def: number) => {
  const x = Math.round(Number(n))
  return Number.isFinite(x) && x >= 0 && x <= 3600 ? x : def
}

export const votacion = definirJuego<EstadoVotacion, AccionVotacion>({
  id: 'votacion',
  nombre: 'Votación y sorteo',
  descripcion: 'Encuesta para el chat de Twitch y Kick (un voto por persona) y sorteos con un comando.',
  inicial: () => ({
    modo: 'votacion', pregunta: '', opciones: ['', ''], segundos: 30, votacion: null, verResultado: true,
    sorteo: nuevoSorteo(), segundosSorteo: 60,
  }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'modo':
        return a.modo === 'votacion' || a.modo === 'sorteo' ? { ...e, modo: a.modo } : e
      case 'configurar': {
        if (e.votacion && abiertaAhora(e.votacion, ctx.ahora)) return e // no se cambia en mitad de una votación
        const opciones = (Array.isArray(a.opciones) ? a.opciones : []).map((o) => String(o).slice(0, 60)).slice(0, MAX_OPCIONES)
        return { ...e, pregunta: String(a.pregunta ?? '').slice(0, 140), opciones, segundos: segundosValidos(a.segundos, e.segundos) }
      }
      case 'iniciar': {
        const v = nuevaVotacion(e.opciones, e.segundos, ctx.ahora)
        return v.abierta ? { ...e, modo: 'votacion', votacion: v } : e
      }
      case 'parar':
        return e.votacion ? { ...e, votacion: cerrar(e.votacion) } : e
      case 'verResultado':
        return { ...e, verResultado: !!a.ver }
      case 'quitar':
        return { ...e, votacion: null }
      case 'configurarSorteo':
        if (abiertoAhora(e.sorteo, ctx.ahora)) return e
        return {
          ...e,
          sorteo: { ...e.sorteo, comando: String(a.comando ?? '').trim().slice(0, 30) || e.sorteo.comando, excluirMods: !!a.excluirMods },
          segundosSorteo: segundosValidos(a.segundos, e.segundosSorteo),
        }
      case 'abrirSorteo':
        return { ...e, modo: 'sorteo', sorteo: abrir(e.sorteo, e.segundosSorteo, ctx.ahora) }
      case 'elegirGanador':
        return { ...e, sorteo: elegir(e.sorteo, ctx.azar) }
      case 'quitarSorteo':
        return { ...e, sorteo: { ...nuevoSorteo(e.sorteo.comando, e.sorteo.excluirMods) } }
      default:
        return e
    }
  },
  chat(e, m, ctx) {
    let r = e
    if (e.votacion) {
      const v = votar(e.votacion, m, ctx.ahora)
      if (v !== e.votacion) r = { ...r, votacion: v }
    }
    const s = apuntar(e.sorteo, m, ctx.ahora)
    if (s !== e.sorteo) r = { ...r, sorteo: s }
    return r
  },
  proximoCambio(e, ctx) {
    const fines = [e.votacion?.abierta ? e.votacion.fin : null, e.sorteo.abierto ? e.sorteo.fin : null]
    const futuros = fines.filter((f): f is number => f !== null && f > ctx.ahora)
    return futuros.length ? Math.min(...futuros) : null
  },
  control(e, ctx): VistaVotacionControl {
    const { apuntados, ...sorteo } = e.sorteo
    const lista = Object.values(apuntados)
    return {
      ...e,
      votacion: e.votacion
        ? { ...recuento(e.votacion), abierta: abiertaAhora(e.votacion, ctx.ahora), fin: e.votacion.fin, opciones: e.votacion.opciones }
        : null,
      sorteo: { ...sorteo, abiertoAhora: abiertoAhora(e.sorteo, ctx.ahora), apuntados: lista.length, ultimos: lista.slice(-30).reverse() },
    }
  },
  publica(e, ctx): VistaVotacionPublica {
    const v = e.votacion
    let vista: VistaVotacionPublica['votacion'] = null
    if (v) {
      const abierta = abiertaAhora(v, ctx.ahora)
      // Cerrada y sin «ver resultado»: no se enseña nada.
      if (abierta || e.verResultado) {
        const r = recuento(v)
        vista = { pregunta: e.pregunta, opciones: v.opciones, porOpcion: r.porOpcion, total: r.total, ganadoras: abierta ? [] : r.ganadoras, abierta, fin: v.fin }
      }
    }
    const s = e.sorteo
    const haySorteo = s.abierto || s.ganador
    return {
      modo: e.modo,
      votacion: vista,
      sorteo: haySorteo
        ? { comando: s.comando, abierto: abiertoAhora(s, ctx.ahora), fin: s.fin, apuntados: cuantos(s), ganador: s.ganador?.usuario ?? null }
        : null,
    }
  },
})

export const NOMBRE_PLATAFORMA: Record<Plataforma, string> = { twitch: 'Twitch', kick: 'Kick', simulado: 'Simulador' }
