/**
 * Pasapalabra: el rosco de letras, para uno o para 2–4 concursantes, cada uno con su rosco (los CSV de
 * Pasapalabra, uno por invitado) y su reloj.
 *
 * Con varios: si acierta, sigue el mismo; si falla o pasa, le toca al siguiente (su reloj se para y el del otro
 * arranca cuando el presentador pulsa «Seguir»). Quien completa su rosco o se queda sin tiempo sale de la ronda.
 * Gana quien más acierta; si empatan, quien menos falla.
 */
import { definirJuego, type Contexto, type Efecto } from '../juego'
import type { PreguntaRosco } from '../preguntas'

export const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'Ñ', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']
export const MAX_CONCURSANTES = 4
/** Rosco hecho con preguntas de todos los archivos. */
export const MEZCLA = '*'

export type EstadoLetra = 'pendiente' | 'acierto' | 'fallo' | 'pasada'
export type Hueco = { letra: string; p: PreguntaRosco; estado: EstadoLetra }

export type Concursante = {
  nombre: string
  rosco: string
  letras: Hueco[]
  /** Índice de la letra que toca. */
  actual: number
  /** Tiempo que le queda (ms) contado hasta `desde`. */
  restanteMs: number
  /** Desde cuándo corre su reloj (null = parado). */
  desde: number | null
  terminado: boolean
}

export type EstadoPasa = {
  fase: 'preparar' | 'jugando' | 'fin'
  concursantes: Concursante[]
  turno: number
  /** Segundos por concursante (0 = sin reloj). */
  segundos: number
  /** Acaba de cambiar el turno: se espera a «Seguir» con el reloj parado. */
  cambioTurno: boolean
  /** Lo último que pasó, para enseñarlo en OBS (la respuesta solo si falló). */
  ultima: { concursante: number; letra: string; estado: Exclude<EstadoLetra, 'pendiente'>; respuesta: string | null } | null
  /** Para deshacer la última marca (un paso). */
  anterior: Omit<EstadoPasa, 'anterior'> | null
  evento: { tipo: 'bien' | 'mal' | 'pasa'; n: number } | null
}

export type AccionPasa =
  | { t: 'empezar'; concursantes: { nombre: string; rosco: string }[]; segundos: number }
  | { t: 'marcar'; estado: 'acierto' | 'fallo' | 'pasada' }
  | { t: 'seguir' }
  | { t: 'pausar' }
  | { t: 'irA'; i: number }
  | { t: 'tiempo'; segundos: number }
  | { t: 'siguienteTurno' }
  | { t: 'deshacer' }
  | { t: 'terminar' }
  | { t: 'nuevo' }

const inicial = (): EstadoPasa => ({ fase: 'preparar', concursantes: [], turno: 0, segundos: 0, cambioTurno: false, ultima: null, anterior: null, evento: null })

export const restante = (c: Concursante, ahora: number) => Math.max(0, c.restanteMs - (c.desde === null ? 0 : ahora - c.desde))
const sinTiempo = (e: EstadoPasa, c: Concursante, ahora: number) => e.segundos > 0 && restante(c, ahora) <= 0
const quedan = (c: Concursante) => c.letras.some((h) => h.estado === 'pendiente' || h.estado === 'pasada')

/** Para el reloj (guarda lo que queda). */
const parar = (c: Concursante, ahora: number): Concursante => (c.desde === null ? c : { ...c, restanteMs: restante(c, ahora), desde: null })
const arrancar = (e: EstadoPasa, c: Concursante, ahora: number): Concursante =>
  e.segundos > 0 && c.desde === null && !c.terminado && restante(c, ahora) > 0 ? { ...c, desde: ahora } : c

/** Siguiente letra sin resolver después de `desde` (dando la vuelta); -1 si no queda ninguna. */
function siguienteLetra(c: Concursante, desde: number) {
  const n = c.letras.length
  for (let k = 1; k <= n; k++) {
    const i = (desde + k) % n
    if (c.letras[i].estado === 'pendiente' || c.letras[i].estado === 'pasada') return i
  }
  return -1
}

/** Siguiente concursante que sigue en juego (sin contar al actual); -1 si no hay. */
function siguienteTurno(e: EstadoPasa, ahora: number) {
  const n = e.concursantes.length
  for (let k = 1; k < n; k++) {
    const i = (e.turno + k) % n
    const c = e.concursantes[i]
    if (!c.terminado && !sinTiempo(e, c, ahora)) return i
  }
  return -1
}

/** Reparte una pregunta por letra: del rosco elegido o de la mezcla, primero las no usadas y sin repetir. */
function montarRosco(ctx: Contexto, rosco: string, ya: Set<string>, azar: () => number): Hueco[] {
  const fuente = rosco === MEZCLA ? ctx.preguntas.roscos.flatMap((r) => r.preguntas) : (ctx.preguntas.roscos.find((r) => r.nombre === rosco)?.preguntas ?? [])
  const letras: Hueco[] = []
  for (const letra of LETRAS) {
    // En la mezcla no se repite entre concursantes; un rosco propio es suyo aunque coincida alguna pregunta.
    const de = fuente.filter((p) => p.letra === letra && (rosco !== MEZCLA || !ya.has(p.id)))
    if (!de.length) continue
    const nuevas = de.filter((p) => !ctx.preguntas.usadas.has(p.id))
    const pool = nuevas.length ? nuevas : de
    const p = pool[Math.floor(azar() * pool.length)]
    ya.add(p.id)
    letras.push({ letra, p, estado: 'pendiente' })
  }
  return letras
}

const contar = (c: Concursante) => ({
  aciertos: c.letras.filter((h) => h.estado === 'acierto').length,
  fallos: c.letras.filter((h) => h.estado === 'fallo').length,
})

/** Ranking: más aciertos y, si empatan, menos fallos. */
export function clasificacion(cs: { nombre: string; aciertos: number; fallos: number }[]) {
  return cs.map((c, i) => ({ ...c, i })).sort((a, b) => b.aciertos - a.aciertos || a.fallos - b.fallos || a.i - b.i)
}

const ponerConcursante = (e: EstadoPasa, i: number, c: Concursante) => e.concursantes.map((x, k) => (k === i ? c : x))

/** Cierra la partida si ya nadie sigue; si no, pasa el turno al siguiente (con el reloj parado). */
function despuesDe(e: EstadoPasa, ahora: number, cambiar: boolean): EstadoPasa {
  const actual = e.concursantes[e.turno]
  const sigueActual = !actual.terminado && !sinTiempo(e, actual, ahora)
  if (!cambiar && sigueActual) return e
  const otro = siguienteTurno(e, ahora)
  if (otro >= 0) {
    const cs = e.concursantes.map((c, k) => (k === e.turno ? parar(c, ahora) : c))
    return { ...e, concursantes: cs, turno: otro, cambioTurno: true }
  }
  if (sigueActual) return e // es el único que queda: sigue él
  return { ...e, fase: 'fin', cambioTurno: false, concursantes: e.concursantes.map((c) => parar(c, ahora)) }
}

const sinAnterior = ({ anterior: _a, ...resto }: EstadoPasa) => resto

export const pasapalabra = definirJuego<EstadoPasa, AccionPasa>({
  id: 'pasapalabra',
  nombre: 'Pasapalabra',
  descripcion: 'El rosco, para uno o de 2 a 4 concursantes.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), segundos: e.segundos }),
  aplicar(e, a, ctx) {
    const ahora = ctx.ahora
    switch (a.t) {
      case 'empezar': {
        if (e.fase === 'jugando') return e
        const lista = (Array.isArray(a.concursantes) ? a.concursantes : []).slice(0, MAX_CONCURSANTES)
        if (!lista.length) return e
        const segundos = Math.max(0, Math.min(3600, Math.round(Number(a.segundos)) || 0))
        const ya = new Set<string>()
        const concursantes: Concursante[] = lista.map((x, i) => {
          const letras = montarRosco(ctx, String(x.rosco ?? MEZCLA), ya, ctx.azar)
          const nombre = String(x.nombre ?? '').replace(/[<>]/g, '').trim().slice(0, 30) || `Concursante ${i + 1}`
          return { nombre, rosco: String(x.rosco ?? MEZCLA), letras, actual: 0, restanteMs: segundos * 1000, desde: null, terminado: false }
        })
        if (concursantes.some((c) => !c.letras.length)) return e
        const turno = 0
        // Arranca parado: el reloj corre al pulsar «Seguir» (cuando el presentador empieza a leer).
        return { ...inicial(), fase: 'jugando', concursantes, turno, segundos, cambioTurno: true, evento: e.evento }
      }
      case 'seguir': {
        if (e.fase !== 'jugando') return e
        const c = e.concursantes[e.turno]
        const nuevo = arrancar(e, c, ahora)
        if (!e.cambioTurno && nuevo === c) return e
        return { ...e, cambioTurno: false, ultima: e.cambioTurno ? null : e.ultima, concursantes: ponerConcursante(e, e.turno, nuevo) }
      }
      case 'pausar': {
        if (e.fase !== 'jugando') return e
        const c = e.concursantes[e.turno]
        return c.desde === null ? e : { ...e, concursantes: ponerConcursante(e, e.turno, parar(c, ahora)) }
      }
      case 'marcar': {
        if (e.fase !== 'jugando' || e.cambioTurno || !['acierto', 'fallo', 'pasada'].includes(a.estado)) return e
        const c = e.concursantes[e.turno]
        const h = c.letras[c.actual]
        if (!h || h.estado === 'acierto' || h.estado === 'fallo') return e
        const letras = c.letras.map((x, k) => (k === c.actual ? { ...x, estado: a.estado } : x))
        const sig = siguienteLetra({ ...c, letras }, c.actual)
        const terminado = sig < 0
        let nuevo: Concursante = { ...c, letras, actual: terminado ? c.actual : sig, terminado }
        if (terminado) nuevo = parar(nuevo, ahora)
        const base: EstadoPasa = {
          ...e,
          anterior: sinAnterior(e),
          concursantes: ponerConcursante(e, e.turno, nuevo),
          ultima: { concursante: e.turno, letra: h.letra, estado: a.estado, respuesta: a.estado === 'fallo' ? h.p.respuesta : null },
          evento: { tipo: a.estado === 'acierto' ? 'bien' : a.estado === 'fallo' ? 'mal' : 'pasa', n: (e.evento?.n ?? 0) + 1 },
        }
        // Con varios, fallar o pasar da el turno al siguiente; acertar no.
        return despuesDe(base, ahora, a.estado !== 'acierto' && e.concursantes.length > 1)
      }
      case 'irA': {
        const i = Number(a.i)
        const c = e.concursantes[e.turno]
        if (e.fase !== 'jugando' || !c || !(i >= 0 && i < c.letras.length) || i === c.actual) return e
        if (c.letras[i].estado === 'acierto' || c.letras[i].estado === 'fallo') return e
        return { ...e, concursantes: ponerConcursante(e, e.turno, { ...c, actual: i }) }
      }
      case 'tiempo': {
        // Corregir el reloj del que juega (± segundos).
        const c = e.concursantes[e.turno]
        const s = Math.round(Number(a.segundos))
        if (e.fase !== 'jugando' || !c || e.segundos <= 0 || !s || Math.abs(s) > 600) return e
        const ms = Math.max(0, restante(c, ahora) + s * 1000)
        return { ...e, concursantes: ponerConcursante(e, e.turno, { ...c, restanteMs: ms, desde: c.desde === null ? null : ahora }) }
      }
      case 'siguienteTurno': {
        // Se le acabó el tiempo (o el presentador lo decide): queda fuera y sigue el siguiente.
        if (e.fase !== 'jugando') return e
        const c = parar(e.concursantes[e.turno], ahora)
        const base = { ...e, anterior: sinAnterior(e), concursantes: ponerConcursante(e, e.turno, { ...c, terminado: true }) }
        return despuesDe(base, ahora, true)
      }
      case 'deshacer': {
        if (!e.anterior) return e
        // Al deshacer, los relojes quedan parados donde estaban.
        const prev = e.anterior
        return { ...prev, anterior: null, cambioTurno: prev.fase === 'jugando' ? prev.cambioTurno : false, concursantes: prev.concursantes.map((c) => parar(c, ahora)), evento: e.evento }
      }
      case 'terminar':
        return e.fase === 'jugando' ? { ...e, fase: 'fin', cambioTurno: false, anterior: sinAnterior(e), concursantes: e.concursantes.map((c) => parar(c, ahora)) } : e
      case 'nuevo':
        return e.fase === 'preparar' ? e : { ...inicial(), segundos: e.segundos, evento: e.evento }
      default:
        return e
    }
  },
  efectos(antes, despues) {
    const ef: Efecto[] = []
    // Marcarlas otra vez al deshacer un final no hace nada: ya estaban.
    if (despues.fase === 'jugando' && antes.fase !== 'jugando')
      ef.push({ t: 'usadas', ids: despues.concursantes.flatMap((c) => c.letras.map((h) => h.p.id)) })
    return ef
  },
  proximoCambio(e, ctx) {
    if (e.fase !== 'jugando' || e.segundos <= 0) return null
    const c = e.concursantes[e.turno]
    if (!c || c.desde === null) return null
    const fin = c.desde + c.restanteMs
    return fin > ctx.ahora ? fin : null
  },
  control: (e, ctx): VistaPasaControl => {
    const c = e.concursantes[e.turno]
    const h = c?.letras[c.actual]
    return {
      fase: e.fase,
      segundos: e.segundos,
      turno: e.turno,
      cambioTurno: e.cambioTurno,
      puedeDeshacer: !!e.anterior,
      concursantes: e.concursantes.map((x) => vistaConcursante(e, x, ctx.ahora)),
      pregunta: h && e.fase === 'jugando' ? { letra: h.letra, texto: h.p.pregunta, respuesta: h.p.respuesta, contiene: h.p.contiene, estado: h.estado } : null,
      ultima: e.ultima,
      clasificacion: clasificacion(e.concursantes.map((x) => ({ nombre: x.nombre, ...contar(x) }))),
      roscos: [{ nombre: MEZCLA, preguntas: ctx.preguntas.roscos.reduce((n, r) => n + r.preguntas.length, 0) }, ...ctx.preguntas.roscos.map((r) => ({ nombre: r.nombre, preguntas: r.preguntas.length }))],
    }
  },
  publica: (e, ctx): VistaPasaPublica => {
    const c = e.concursantes[e.turno]
    const h = c?.letras[c.actual]
    return {
      fase: e.fase,
      turno: e.turno,
      cambioTurno: e.cambioTurno,
      conReloj: e.segundos > 0,
      concursantes: e.concursantes.map((x) => vistaConcursante(e, x, ctx.ahora)),
      // La pregunta no sale mientras se espera el cambio de turno.
      pregunta: h && e.fase === 'jugando' && !e.cambioTurno ? { letra: h.letra, texto: h.p.pregunta } : null,
      ultima: e.ultima,
      clasificacion: e.fase === 'fin' ? clasificacion(e.concursantes.map((x) => ({ nombre: x.nombre, ...contar(x) }))) : null,
      evento: e.evento,
    }
  },
})

export type VistaConcursante = {
  nombre: string
  rosco: string
  letras: { letra: string; estado: EstadoLetra }[]
  actual: number
  restanteMs: number
  desde: number | null
  sinTiempo: boolean
  terminado: boolean
  aciertos: number
  fallos: number
}

function vistaConcursante(e: EstadoPasa, c: Concursante, ahora: number): VistaConcursante {
  return {
    nombre: c.nombre,
    rosco: c.rosco,
    letras: c.letras.map((h) => ({ letra: h.letra, estado: h.estado })),
    actual: c.actual,
    restanteMs: c.restanteMs,
    desde: c.desde,
    sinTiempo: sinTiempo(e, c, ahora),
    terminado: c.terminado || !quedan(c),
    ...contar(c),
  }
}

export type VistaPasaControl = {
  fase: EstadoPasa['fase']
  segundos: number
  turno: number
  cambioTurno: boolean
  puedeDeshacer: boolean
  concursantes: VistaConcursante[]
  pregunta: { letra: string; texto: string; respuesta: string; contiene: boolean; estado: EstadoLetra } | null
  ultima: EstadoPasa['ultima']
  clasificacion: ReturnType<typeof clasificacion>
  roscos: { nombre: string; preguntas: number }[]
}

export type VistaPasaPublica = {
  fase: EstadoPasa['fase']
  turno: number
  cambioTurno: boolean
  conReloj: boolean
  concursantes: VistaConcursante[]
  pregunta: { letra: string; texto: string } | null
  ultima: EstadoPasa['ultima']
  clasificacion: ReturnType<typeof clasificacion> | null
  evento: EstadoPasa['evento']
}
