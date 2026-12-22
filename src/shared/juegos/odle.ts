/**
 * Kaizokuodle en directo: el chat (y los invitados, desde el panel) intenta adivinar un personaje secreto
 * escribiendo nombres. Cada intento nuevo sale en OBS comparado con el secreto, como en la web Kaizokuodle:
 * verde = igual, amarillo = en parte, rojo = no; en números, flecha hacia el secreto.
 */
import { clavePersona, type MensajeChat } from '../chat'
import type { Datos, Personaje } from '../datos'
import { definirJuego } from '../juego'
import { normalizar } from './opening'

export const COLUMNAS_ODLE = ['Afiliación', 'Fruta', 'Haki', 'Raza', 'Origen', 'Estado', 'Recompensa', 'Altura', 'Debut'] as const
export type Columna = (typeof COLUMNAS_ODLE)[number]
export type Pista = { v: string; c: 'si' | 'parte' | 'no'; flecha?: 'sube' | 'baja' }
export type Intento = { id: number; quien: string; plataforma: string }

export type EstadoOdle = {
  fase: 'parado' | 'jugando' | 'fin'
  secreto: number | null
  dificultad: 1 | 2 | 3 | 5
  intentos: Intento[]
  ganador: string | null
  /** Columnas que el presentador ha destapado del secreto como pista. */
  pistas: Columna[]
  /** Segundos entre intentos de una misma persona del chat. */
  espera: number
  ultimoDe: Record<string, number>
  puntos: Record<string, { nombre: string; n: number }>
  chat: boolean
  /** El presentador también juega: el panel no enseña el secreto. */
  presentadorJuega: boolean
}

export type AccionOdle =
  | { t: 'nuevo'; id?: number }
  | { t: 'dificultad'; d: 1 | 2 | 3 | 5 }
  | { t: 'intento'; id: number; quien?: string }
  | { t: 'pista'; col: Columna }
  | { t: 'rendirse' }
  | { t: 'espera'; s: number }
  | { t: 'chat'; si: boolean }
  | { t: 'limpiarPuntos' }
  | { t: 'presentadorJuega'; si: boolean }

const cache = new WeakMap<Personaje[], Map<string, number>>()

/** Nombre escrito → id de personaje: nombre completo, alias, o el nombre de pila / apellido si no se repite. */
export function indiceNombres(ps: Personaje[]) {
  const c = cache.get(ps)
  if (c) return c
  const m = new Map<string, number>()
  const cuenta = new Map<string, number>()
  const sueltas: [string, number][] = []
  for (const p of ps) {
    for (const n of [p.nombre, ...p.alias]) {
      const k = normalizar(n)
      if (k && !m.has(k)) m.set(k, p.id)
    }
    const partes = normalizar(p.nombre).split(' ').filter((x) => x.length >= 3)
    for (const x of new Set([partes[0], partes.at(-1)].filter(Boolean) as string[])) {
      cuenta.set(x, (cuenta.get(x) ?? 0) + 1)
      sueltas.push([x, p.id])
    }
  }
  for (const [x, id] of sueltas) if (cuenta.get(x) === 1 && !m.has(x)) m.set(x, id)
  cache.set(ps, m)
  return m
}

const fmtBerries = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 2 })} mil mill.` : n >= 1e6 ? `${(n / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mill.` : n.toLocaleString('es-ES')

function lista(a: string[], b: string[], vacio: string): Pista {
  if (!a.length && !b.length) return { v: vacio, c: 'si' }
  const comunes = a.filter((x) => b.includes(x)).length
  const v = a.length ? a.slice(0, 2).join(', ') : vacio
  return { v, c: comunes === a.length && a.length === b.length ? 'si' : comunes ? 'parte' : 'no' }
}

function numero(a: number | null, b: number | null, fmt: (n: number) => string): Pista {
  if (a === null) return { v: '?', c: b === null ? 'si' : 'no' }
  if (b === null) return { v: fmt(a), c: 'no' }
  return a === b ? { v: fmt(a), c: 'si' } : { v: fmt(a), c: 'no', flecha: b > a ? 'sube' : 'baja' }
}

/** Compara un intento con el secreto, columna a columna. */
export function comparar(p: Personaje, s: Personaje): Record<Columna, Pista> {
  const igual = (a: string | null, b: string | null): Pista => ({ v: a ?? '?', c: a !== null && a === b ? 'si' : 'no' })
  return {
    Afiliación: p.afiliaciones[0] && p.afiliaciones[0] === s.afiliaciones[0] ? { v: p.afiliaciones[0], c: 'si' } : lista(p.afiliaciones, s.afiliaciones, 'Ninguna'),
    Fruta: lista(p.frutaTipos, s.frutaTipos, 'Sin fruta'),
    Haki: lista(p.haki, s.haki, 'Sin haki'),
    Raza: lista(p.razas, s.razas, '?'),
    Origen: igual(p.origen, s.origen),
    Estado: igual(p.estado, s.estado),
    Recompensa: numero(p.recompensa, s.recompensa, fmtBerries),
    Altura: numero(p.altura, s.altura, (n) => `${n.toLocaleString('es-ES')} m`),
    Debut: { ...numero(p.debutCap, s.debutCap, (n) => `Cap. ${n}`), v: p.debutArco ?? (p.debutCap ? `Cap. ${p.debutCap}` : '?') },
  }
}

const porId = (d: Datos, id: number | null) => (id === null ? undefined : d.personajes.find((p) => p.id === id))

const inicial = (): EstadoOdle => ({ fase: 'parado', secreto: null, dificultad: 2, intentos: [], ganador: null, pistas: [], espera: 5, ultimoDe: {}, puntos: {}, chat: true, presentadorJuega: false })

function intentar(e: EstadoOdle, id: number, quien: string, plataforma: string): EstadoOdle {
  if (e.fase !== 'jugando' || e.intentos.some((x) => x.id === id)) return e
  const intentos = [...e.intentos, { id, quien, plataforma }]
  return id === e.secreto ? { ...e, intentos, fase: 'fin', ganador: quien } : { ...e, intentos }
}

export const odle = definirJuego<EstadoOdle, AccionOdle>({
  id: 'odle',
  nombre: 'Kaizokuodle en directo',
  descripcion: 'El chat adivina un personaje secreto escribiendo nombres; cada intento da pistas.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), dificultad: e.dificultad, espera: e.espera, chat: e.chat, puntos: e.puntos, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'nuevo': {
        const ps = ctx.datos.personajes
        let id: number | undefined
        if (typeof a.id === 'number') id = ps.find((p) => p.id === a.id)?.id
        else {
          const pool = ps.filter((p) => p.dificultad <= e.dificultad)
          const l = pool.length ? pool : ps
          id = l[Math.floor(ctx.azar() * l.length)]?.id
        }
        if (id === undefined) return e
        return { ...e, fase: 'jugando', secreto: id, intentos: [], ganador: null, pistas: [], ultimoDe: {} }
      }
      case 'dificultad':
        return [1, 2, 3, 5].includes(a.d) ? { ...e, dificultad: a.d } : e
      case 'intento': {
        const p = porId(ctx.datos, Number(a.id))
        return p ? intentar(e, p.id, (typeof a.quien === 'string' && a.quien.trim().slice(0, 40)) || 'Presentador', 'panel') : e
      }
      case 'pista':
        return COLUMNAS_ODLE.includes(a.col) && !e.pistas.includes(a.col) && e.fase === 'jugando' ? { ...e, pistas: [...e.pistas, a.col] } : e
      case 'rendirse':
        return e.fase === 'jugando' ? { ...e, fase: 'fin', ganador: null } : e
      case 'espera':
        return { ...e, espera: Math.max(0, Math.min(120, Math.round(Number(a.s) || 0))) }
      case 'chat':
        return { ...e, chat: !!a.si }
      case 'limpiarPuntos':
        return { ...e, puntos: {} }
      case 'presentadorJuega':
        return { ...e, presentadorJuega: !!a.si }
      default:
        return e
    }
  },
  chat(e, m: MensajeChat, ctx) {
    if (!e.chat || e.fase !== 'jugando') return e
    const id = indiceNombres(ctx.datos.personajes).get(normalizar(m.texto))
    if (id === undefined) return e
    const k = clavePersona(m)
    if (e.espera && ctx.ahora - (e.ultimoDe[k] ?? -Infinity) < e.espera * 1000) return e
    const t = intentar({ ...e, ultimoDe: { ...e.ultimoDe, [k]: ctx.ahora } }, id, m.usuario, m.plataforma)
    if (t.intentos.length === e.intentos.length) return e
    if (t.fase === 'fin') t.puntos = { ...e.puntos, [k]: { nombre: m.usuario, n: (e.puntos[k]?.n ?? 0) + 1 } }
    return t
  },
  efectos: (a, d, ctx) => {
    if (d.fase !== 'fin' || a.fase === 'fin' || !d.ganador) return []
    const s = porId(ctx.datos, d.secreto)
    return s ? [{ t: 'chat', a: { t: 'decir', texto: `¡${d.ganador} lo ha adivinado en el intento ${d.intentos.length}! Era ${s.nombre}.` } }] : []
  },
  historial: (a, d) => (d.fase === 'fin' && a.fase !== 'fin' ? { titulo: d.ganador ? `Lo adivina ${d.ganador}` : 'Rendición', detalle: `${d.intentos.length} intentos` } : null),
  control: (e, ctx) => {
    const s = porId(ctx.datos, e.secreto)
    return { ...e, ultimoDe: {}, secretoInfo: s && !(e.presentadorJuega && e.fase === 'jugando') ? { nombre: s.nombre, imagen: s.imagen } : null }
  },
  publica: (e, ctx): VistaOdlePublica => {
    const s = porId(ctx.datos, e.secreto)
    const intentos = s
      ? e.intentos
          .map((x) => {
            const p = porId(ctx.datos, x.id)
            return p ? { nombre: p.nombre, imagen: p.imagen, quien: x.quien, acierto: p.id === s.id, pistas: comparar(p, s) } : null
          })
          .filter((x) => !!x)
          .reverse()
      : []
    const pistas = s ? comparar(s, s) : null
    return {
      fase: e.fase,
      intentos: intentos.slice(0, 8),
      total: e.intentos.length,
      ganador: e.ganador,
      pistas: pistas ? e.pistas.map((c) => ({ col: c, v: pistas[c].v })) : [],
      solucion: e.fase === 'fin' && s ? { nombre: s.nombre, imagen: s.imagen } : null,
      chat: e.chat,
    }
  },
})

export type VistaOdleControl = EstadoOdle & { secretoInfo: { nombre: string; imagen: string | null } | null }
export type VistaOdlePublica = {
  fase: EstadoOdle['fase']
  intentos: { nombre: string; imagen: string | null; quien: string; acierto: boolean; pistas: Record<Columna, Pista> }[]
  total: number
  ganador: string | null
  pistas: { col: Columna; v: string }[]
  solucion: { nombre: string; imagen: string | null } | null
  chat: boolean
}
