/**
 * Adivina el opening (como el del Fokajuegos antiguo): una lista de openings con nombre, subtítulo e imagen, y su
 * audio (un archivo de Medios o un vídeo de YouTube). Suena el opening; si lo adivinan se marca acierto, si no,
 * rendición, y OBS enseña la solución. Fallo hace sonar el error y un destello.
 * Nuevo: el chat puede adivinar escribiendo el nombre (o el número); gana el primero y se lleva un punto.
 */
import type { MensajeChat } from '../chat'
import { definirJuego } from '../juego'

export const MAX_OPENINGS = 200

export type Opening = {
  id: string
  nombre: string
  /** Debajo del nombre: «Opening 1 · Hiroshi Kitadani». */
  sub: string
  /** Imagen de la solución: archivo de Medios, URL o vacío. */
  imagen: string
  /** Audio o vídeo: archivo de Medios, URL de YouTube o vacío. */
  audio: string
  /** Otras respuestas que valen en el chat, separadas por comas (p. ej. «we are, op1»). */
  respuestas: string
  /** Segundo desde el que empieza a sonar. */
  inicio: number
  jugado: boolean
}

export type Sonando = { desde: number; offset: number } | null

export type EstadoOpening = {
  lista: Opening[]
  actual: string | null
  fase: 'parado' | 'jugando' | 'resuelto'
  como: 'acierto' | 'rendicion' | null
  /** Quién lo ha adivinado (del chat o escrito por el presentador). */
  ganador: string | null
  /** Dónde suena: en este PC (el panel) o dentro de OBS. */
  donde: 'panel' | 'obs'
  /** Reproducción en OBS: cuándo empezó y desde qué segundo. */
  sonando: Sonando
  volumen: number
  chat: boolean
  /** Puntos del chat en esta sesión. */
  puntos: Record<string, { nombre: string; n: number }>
  verRanking: boolean
  fallo: { n: number; sonido: string } | null
}

export type AccionOpening =
  | { t: 'anadir'; op: Partial<Opening> }
  | { t: 'editar'; id: string; op: Partial<Opening> }
  | { t: 'quitar'; id: string }
  | { t: 'mover'; id: string; a: number }
  | { t: 'cargar'; id: string }
  | { t: 'azar' }
  | { t: 'acierto'; ganador?: string }
  | { t: 'rendirse' }
  | { t: 'fallo' }
  | { t: 'parar' }
  | { t: 'reiniciarJugados' }
  | { t: 'donde'; donde: 'panel' | 'obs' }
  | { t: 'play' }
  | { t: 'pausa' }
  | { t: 'volumen'; v: number }
  | { t: 'chat'; si: boolean }
  | { t: 'verRanking'; ver: boolean }
  | { t: 'limpiarPuntos' }

const texto = (x: unknown, max = 200) => (typeof x === 'string' ? x.trim().slice(0, max) : '')

/** Para comparar respuestas: minúsculas, sin tildes ni signos. */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** ¿El mensaje acierta el opening? Vale el nombre completo dentro del mensaje o una de las otras respuestas. */
export function acierta(op: Opening, mensaje: string) {
  const m = ` ${normalizar(mensaje)} `
  const validas = [op.nombre, ...op.respuestas.split(',')].map(normalizar).filter((x) => x.length >= 2)
  return validas.some((v) => m.includes(` ${v} `))
}

const limpiarOp = (op: Partial<Opening>, base?: Opening): Opening => ({
  id: base?.id ?? texto(op.id, 40) ?? '',
  nombre: op.nombre !== undefined ? texto(op.nombre, 120) : (base?.nombre ?? ''),
  sub: op.sub !== undefined ? texto(op.sub, 160) : (base?.sub ?? ''),
  imagen: op.imagen !== undefined ? texto(op.imagen, 500) : (base?.imagen ?? ''),
  audio: op.audio !== undefined ? texto(op.audio, 500) : (base?.audio ?? ''),
  respuestas: op.respuestas !== undefined ? texto(op.respuestas, 300) : (base?.respuestas ?? ''),
  inicio: op.inicio !== undefined ? Math.max(0, Math.min(3600, Math.round(Number(op.inicio) || 0))) : (base?.inicio ?? 0),
  jugado: base?.jugado ?? false,
})

/** Id de YouTube de una URL (o null si no lo es). */
export function idYoutube(url: string) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : null
}

const inicial = (): EstadoOpening => ({
  lista: [], actual: null, fase: 'parado', como: null, ganador: null, donde: 'panel', sonando: null, volumen: 80,
  chat: true, puntos: {}, verRanking: false, fallo: null,
})

const cargar = (e: EstadoOpening, id: string): EstadoOpening => ({
  ...e,
  actual: id,
  fase: 'jugando',
  como: null,
  ganador: null,
  sonando: null,
  lista: e.lista.map((o) => (o.id === id ? { ...o, jugado: true } : o)),
})

const resolver = (e: EstadoOpening, como: 'acierto' | 'rendicion', ganador: string | null): EstadoOpening =>
  e.fase === 'jugando' ? { ...e, fase: 'resuelto', como, ganador, sonando: null } : e

export const opening = definirJuego<EstadoOpening, AccionOpening>({
  id: 'opening',
  nombre: 'Adivina el opening',
  descripcion: 'Suena un opening y hay que adivinarlo; también el chat.',
  inicial,
  // Al reiniciar se conserva la lista y los ajustes.
  reiniciar: (e) => ({ ...inicial(), lista: e.lista.map((o) => ({ ...o, jugado: false })), donde: e.donde, volumen: e.volumen, chat: e.chat }),
  aplicar(e, a, ctx) {
    const actual = e.lista.find((o) => o.id === e.actual) ?? null
    switch (a.t) {
      case 'anadir': {
        const op = limpiarOp(a.op ?? {})
        if (!op.nombre || e.lista.length >= MAX_OPENINGS) return e
        op.id = `op-${Math.floor(ctx.ahora).toString(36)}-${Math.floor(ctx.azar() * 1e6).toString(36)}`
        return { ...e, lista: [...e.lista, op] }
      }
      case 'editar': {
        const base = e.lista.find((o) => o.id === a.id)
        if (!base) return e
        const op = limpiarOp(a.op ?? {}, base)
        if (!op.nombre) return e
        return { ...e, lista: e.lista.map((o) => (o.id === a.id ? op : o)) }
      }
      case 'quitar':
        if (!e.lista.some((o) => o.id === a.id)) return e
        return { ...e, lista: e.lista.filter((o) => o.id !== a.id), ...(e.actual === a.id ? { actual: null, fase: 'parado' as const, sonando: null } : {}) }
      case 'mover': {
        const i = e.lista.findIndex((o) => o.id === a.id)
        const j = Math.max(0, Math.min(e.lista.length - 1, Number(a.a)))
        if (i < 0 || i === j) return e
        const l = [...e.lista]
        const [x] = l.splice(i, 1)
        l.splice(j, 0, x)
        return { ...e, lista: l }
      }
      case 'cargar':
        return e.lista.some((o) => o.id === a.id) ? cargar(e, a.id) : e
      case 'azar': {
        let quedan = e.lista.filter((o) => !o.jugado && o.id !== e.actual)
        let lista = e.lista
        if (!quedan.length) {
          // Todos jugados: se empieza otra vuelta.
          lista = e.lista.map((o) => ({ ...o, jugado: false }))
          quedan = lista.filter((o) => o.id !== e.actual)
        }
        if (!quedan.length) return e
        return cargar({ ...e, lista }, quedan[Math.floor(ctx.azar() * quedan.length)].id)
      }
      case 'acierto':
        return resolver(e, 'acierto', texto(a.ganador, 40) || null)
      case 'rendirse':
        return resolver(e, 'rendicion', null)
      case 'fallo':
        return e.fase === 'jugando' ? { ...e, fallo: { n: (e.fallo?.n ?? 0) + 1, sonido: 'app:sonidos/mal.ogg' } } : e
      case 'parar':
        return e.fase === 'parado' ? e : { ...e, fase: 'parado', actual: null, sonando: null, como: null, ganador: null }
      case 'reiniciarJugados':
        return { ...e, lista: e.lista.map((o) => ({ ...o, jugado: false })) }
      case 'donde':
        return a.donde === 'obs' || a.donde === 'panel' ? { ...e, donde: a.donde, sonando: null } : e
      case 'play':
        if (!actual || e.sonando) return e
        return { ...e, sonando: { desde: ctx.ahora, offset: actual.inicio } }
      case 'pausa':
        if (!e.sonando) return e
        // Recuerda por dónde iba, para seguir desde ahí.
        return {
          ...e,
          sonando: null,
          lista: e.lista.map((o) => (o.id === e.actual ? { ...o, inicio: Math.round(e.sonando!.offset + (ctx.ahora - e.sonando!.desde) / 1000) } : o)),
        }
      case 'volumen':
        return { ...e, volumen: Math.max(0, Math.min(100, Math.round(Number(a.v) || 0))) }
      case 'chat':
        return { ...e, chat: !!a.si }
      case 'verRanking':
        return { ...e, verRanking: !!a.ver }
      case 'limpiarPuntos':
        return { ...e, puntos: {} }
      default:
        return e
    }
  },
  chat(e, m: MensajeChat) {
    if (!e.chat || e.fase !== 'jugando') return e
    const op = e.lista.find((o) => o.id === e.actual)
    if (!op || !acierta(op, m.texto)) return e
    const clave = `${m.plataforma}:${m.usuarioId}`
    const antes = e.puntos[clave]
    return {
      ...resolver(e, 'acierto', m.usuario),
      puntos: { ...e.puntos, [clave]: { nombre: m.usuario, n: (antes?.n ?? 0) + 1 } },
    }
  },
  efectos: (antes, despues) => {
    if (despues.fase !== 'resuelto' || antes.fase === 'resuelto' || !despues.ganador) return []
    const op = despues.lista.find((o) => o.id === despues.actual)
    return op && despues.chat ? [{ t: 'chat', a: { t: 'decir', texto: `¡${despues.ganador} lo ha adivinado! Era «${op.nombre}».` } }] : []
  },
  historial: (antes, despues) => {
    if (despues.fase !== 'resuelto' || antes.fase === 'resuelto') return null
    const op = despues.lista.find((o) => o.id === despues.actual)
    if (!op) return null
    return { titulo: op.nombre, detalle: despues.como === 'acierto' ? `Lo adivina ${despues.ganador ?? 'el invitado'}` : 'Rendición' }
  },
  control: (e) => e,
  publica: (e): VistaOpeningPublica => {
    const op = e.lista.find((o) => o.id === e.actual) ?? null
    const resuelto = e.fase === 'resuelto'
    return {
      fase: e.fase,
      como: e.como,
      ganador: resuelto ? e.ganador : null,
      solucion: resuelto && op ? { nombre: op.nombre, sub: op.sub, imagen: op.imagen } : null,
      // OBS solo recibe el audio si suena allí (y nunca el nombre).
      audio: e.donde === 'obs' && op && op.audio && !idYoutube(op.audio) ? { src: op.audio, sonando: e.sonando, volumen: e.volumen, clave: op.id } : null,
      chat: e.chat,
      ranking: e.verRanking ? Object.values(e.puntos).sort((a, b) => b.n - a.n).slice(0, 8) : null,
      fallo: e.fallo,
    }
  },
})

export type VistaOpeningPublica = {
  fase: EstadoOpening['fase']
  como: EstadoOpening['como']
  ganador: string | null
  solucion: { nombre: string; sub: string; imagen: string } | null
  audio: { src: string; sonando: Sonando; volumen: number; clave: string } | null
  chat: boolean
  ranking: { nombre: string; n: number }[] | null
  fallo: EstadoOpening['fallo']
}
