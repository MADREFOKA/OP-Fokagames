/**
 * Davy Back Fight: dos equipos, una ronda por saga. En cada saga cada equipo elige un arco y responde la pregunta
 * de ese arco (1 punto, o 2 si el arco es x2). Elige primero el que va perdiendo.
 *
 * Comodines (una vez por partida y equipo): pista, opciones (cuatro, una buena), compañero (contesta otro del equipo)
 * y treta (si el rival falla, le robas la pregunta: si aciertas sumas sus puntos, si fallas los restas).
 * Tarjetas: cada 4 amarillas del equipo, −1; cada 2 rojas, −1; con roja, ese jugador no juega la saga siguiente.
 * Si al final empatan, se desempata con más sagas usando arcos que no hayan salido.
 */
import { definirJuego, type Contexto, type Efecto } from '../juego'
import type { PreguntaDbf } from '../preguntas'
import { normalizar } from '../texto'

export const COMODINES_DBF = ['pista', 'opciones', 'companero', 'treta'] as const
export type ComodinDbf = (typeof COMODINES_DBF)[number]
export const NOMBRE_COMODIN_DBF: Record<ComodinDbf, string> = { pista: 'Pista', opciones: 'Opciones', companero: 'Compañero', treta: 'Treta' }
export const COLORES_DBF = ['#3b8bff', '#ef4444'] as const
export const MAX_JUGADORES_DBF = 8

export type JugadorDbf = { nombre: string; amarillas: number; rojas: number; /** Índice de la saga que no juega (roja). */ fuera: number | null }
export type Equipo = {
  nombre: string
  jugadores: JugadorDbf[]
  puntos: number
  usados: ComodinDbf[]
  amarillas: number
  rojas: number
  /** Quién ha contestado ya en esta vuelta (para ir rotando). */
  yaRespondieron: string[]
}
export type ArcoDbf = { id: number; nombre: string; imagen: string | null; x2: boolean }
export type SagaDbf = { id: number; nombre: string; arcos: ArcoDbf[] }
/** Una ronda tal como la prepara el presentador: nombre y arcos (de una saga, de varias juntas o sin algunos). */
export type RondaPreparada = { nombre: string; arcos: number[] }

export type Turno = {
  equipo: 0 | 1
  arcoId: number
  x2: boolean
  p: PreguntaDbf | null
  responde: string | null
  mostrada: boolean
  verPista: boolean
  verOpciones: boolean
  companero: boolean
  resultado: 'acierto' | 'fallo' | null
  verRespuesta: boolean
  /** El otro equipo usa la treta tras el fallo. */
  robo: { equipo: 0 | 1; resultado: 'acierto' | 'fallo' | null } | null
}

export type EstadoDbf = {
  fase: 'preparar' | 'elegir' | 'responder' | 'saga-fin' | 'fin'
  equipos: [Equipo, Equipo]
  sagas: SagaDbf[]
  sagaIdx: number
  desempate: boolean
  elige: 0 | 1
  primero: 0 | 1
  elecciones: { equipo: 0 | 1; arcoId: number }[]
  propuesta: number | null
  arcosUsados: number[]
  turnos: Turno[]
  turnoIdx: number
  salidas: string[]
  comodines: ComodinDbf[]
  x2Azar: boolean
  historial: string[]
  evento: { tipo: 'bien' | 'mal' | ComodinDbf | 'tarjeta'; equipo: number; n: number; texto?: string } | null
}

export type AccionDbf =
  | { t: 'empezar'; equipos: { nombre: string; jugadores: string[] }[]; rondas: RondaPreparada[]; x2Azar: boolean; comodines?: ComodinDbf[] }
  | { t: 'marcarX2'; arcoId: number }
  /** Señala un arco; hasta confirmar se puede cambiar. */
  | { t: 'proponerArco'; arcoId: number | null }
  | { t: 'confirmarArco' }
  /** Vuelve atrás la última elección confirmada (si aún no ha empezado a responder). */
  | { t: 'deshacerEleccion' }
  | { t: 'elegirPregunta'; id: string | null }
  | { t: 'otraPregunta' }
  | { t: 'responde'; nombre: string | null }
  | { t: 'mostrar' }
  | { t: 'comodin'; c: ComodinDbf }
  | { t: 'resolver'; acierto: boolean }
  | { t: 'resolverRobo'; acierto: boolean }
  | { t: 'verRespuesta'; ver: boolean }
  | { t: 'siguiente' }
  | { t: 'siguienteSaga' }
  | { t: 'tarjeta'; equipo: number; jugador: string; tipo: 'amarilla' | 'roja' }
  | { t: 'puntos'; equipo: number; delta: number }
  | { t: 'restaurar'; equipo: number; c: ComodinDbf }
  | { t: 'terminar' }
  | { t: 'nuevo' }

const equipoVacio = (nombre: string, jugadores: string[] = []): Equipo => ({
  nombre, jugadores: jugadores.map((n) => ({ nombre: n, amarillas: 0, rojas: 0, fuera: null })), puntos: 0, usados: [], amarillas: 0, rojas: 0, yaRespondieron: [],
})

const inicial = (): EstadoDbf => ({
  fase: 'preparar', equipos: [equipoVacio('Equipo 1'), equipoVacio('Equipo 2')], sagas: [], sagaIdx: 0, desempate: false, elige: 0, primero: 0,
  elecciones: [], propuesta: null, arcosUsados: [], turnos: [], turnoIdx: 0, salidas: [], comodines: [...COMODINES_DBF], x2Azar: true, historial: [], evento: null,
})

const otro = (i: 0 | 1): 0 | 1 => (i === 0 ? 1 : 0)
const limpiar = (s: unknown, max = 30) => String(s ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
const puntosArco = (x2: boolean) => (x2 ? 2 : 1)

function anotar(e: EstadoDbf, texto: string): string[] {
  return [...e.historial, texto].slice(-80)
}
function evento(e: EstadoDbf, tipo: NonNullable<EstadoDbf['evento']>['tipo'], equipo: number, texto?: string): EstadoDbf['evento'] {
  return { tipo, equipo, n: (e.evento?.n ?? 0) + 1, texto }
}
const ponerEquipo = (e: EstadoDbf, i: number, eq: Equipo): [Equipo, Equipo] => (i === 0 ? [eq, e.equipos[1]] : [e.equipos[0], eq])
const ponerTurno = (e: EstadoDbf, t: Turno): Turno[] => e.turnos.map((x, k) => (k === e.turnoIdx ? t : x))

/** Arcos de la saga que aún se pueden elegir (en el desempate, los que no han salido). */
function arcosLibres(e: EstadoDbf, saga: SagaDbf) {
  const elegidos = e.elecciones.map((x) => x.arcoId)
  const libres = saga.arcos.filter((a) => !e.arcosUsados.includes(a.id) && !elegidos.includes(a.id))
  // Si la saga solo tiene un arco libre, el segundo equipo puede repetirlo.
  if (!libres.length && e.elecciones.length === 1) return saga.arcos.filter((a) => elegidos.includes(a.id))
  return libres
}

/** Pone un arco x2 al azar en la saga (si está activado) entre los que se pueden elegir. */
function prepararSaga(e: EstadoDbf, idx: number, ctx: Contexto): EstadoDbf {
  const saga = e.sagas[idx]
  const base: EstadoDbf = { ...e, sagaIdx: idx, elecciones: [], propuesta: null, turnos: [], turnoIdx: 0, fase: 'elegir' }
  if (!e.x2Azar) return base
  const libres = arcosLibres(base, saga)
  const yaHay = saga.arcos.some((a) => a.x2 && libres.some((l) => l.id === a.id))
  if (yaHay || libres.length < 2) return base
  const elegido = libres[Math.floor(ctx.azar() * libres.length)].id
  const sagas = e.sagas.map((s, k) => (k === idx ? { ...s, arcos: s.arcos.map((a) => ({ ...a, x2: a.id === elegido })) } : s))
  return { ...base, sagas }
}

/** Pregunta para un arco: las del CSV con ese arco (primero las no usadas), sin repetir en la partida. */
function preguntaPara(arco: string, ctx: Contexto, evitar: string[]): PreguntaDbf | null {
  const n = normalizar(arco)
  const de = ctx.preguntas.dbf.filter((p) => normalizar(p.arco) === n && !evitar.includes(p.id))
  if (!de.length) return null
  const nuevas = de.filter((p) => !ctx.preguntas.usadas.has(p.id))
  const pool = nuevas.length ? nuevas : de
  return pool[Math.floor(ctx.azar() * pool.length)]
}

/** Siguiente jugador del equipo que puede contestar (rotando y sin los que tienen roja en esta saga). */
function sugerirResponde(eq: Equipo, sagaIdx: number): string | null {
  const pueden = eq.jugadores.filter((j) => j.fuera !== sagaIdx)
  if (!pueden.length) return null
  return (pueden.find((j) => !eq.yaRespondieron.includes(j.nombre)) ?? pueden[0]).nombre
}

function arcoDe(e: EstadoDbf, id: number) {
  return e.sagas[e.sagaIdx]?.arcos.find((a) => a.id === id) ?? null
}

function empezarRespuestas(e: EstadoDbf, ctx: Contexto): EstadoDbf {
  const orden = [...e.elecciones].sort((a, b) => (a.equipo === e.primero ? -1 : b.equipo === e.primero ? 1 : 0))
  const salidas = [...e.salidas]
  const turnos: Turno[] = orden.map((x) => {
    const arco = arcoDe(e, x.arcoId)!
    const p = preguntaPara(arco.nombre, ctx, salidas)
    if (p) salidas.push(p.id)
    return {
      equipo: x.equipo, arcoId: x.arcoId, x2: arco.x2, p, responde: sugerirResponde(e.equipos[x.equipo], e.sagaIdx), mostrada: false,
      verPista: false, verOpciones: false, companero: false, resultado: null, verRespuesta: false, robo: null,
    }
  })
  return { ...e, fase: 'responder', turnos, turnoIdx: 0, salidas, arcosUsados: [...e.arcosUsados, ...e.elecciones.map((x) => x.arcoId)] }
}

/** Sagas que aún tienen al menos dos arcos sin usar (para desempatar). */
const sagaDesempate = (e: EstadoDbf, desde: number) => {
  for (let k = 0; k < e.sagas.length; k++) {
    const i = (desde + k) % e.sagas.length
    if (e.sagas[i].arcos.filter((a) => !e.arcosUsados.includes(a.id)).length >= 2) return i
  }
  return -1
}

export const dbf = definirJuego<EstadoDbf, AccionDbf>({
  id: 'davybackfight',
  nombre: 'Davy Back Fight',
  descripcion: 'Dos equipos, una ronda por saga, un arco por equipo y comodines.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), comodines: e.comodines, x2Azar: e.x2Azar }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'empezar': {
        if (e.fase !== 'preparar' && e.fase !== 'fin') return e
        const eqs = (Array.isArray(a.equipos) ? a.equipos : []).slice(0, 2)
        if (eqs.length !== 2) return e
        const equipos = eqs.map((x, i) => {
          const jugadores = [...new Set((Array.isArray(x.jugadores) ? x.jugadores : []).map((n) => limpiar(n)).filter(Boolean))].slice(0, MAX_JUGADORES_DBF)
          return equipoVacio(limpiar(x.nombre) || `Equipo ${i + 1}`, jugadores)
        }) as [Equipo, Equipo]
        // Cada ronda con sus arcos (un arco no puede estar en dos rondas).
        const usados = new Set<number>()
        const sagas: SagaDbf[] = (Array.isArray(a.rondas) ? a.rondas : [])
          .slice(0, 40)
          .map((r, i) => {
            const arcos: ArcoDbf[] = []
            for (const id of Array.isArray(r?.arcos) ? r.arcos : []) {
              const x = ctx.datos.arcos.find((y) => y.id === Number(id))
              if (x && !usados.has(x.id)) {
                usados.add(x.id)
                arcos.push({ id: x.id, nombre: x.nombre, imagen: x.imagen, x2: false })
              }
            }
            return { id: i + 1, nombre: limpiar(r?.nombre, 60) || `Ronda ${i + 1}`, arcos }
          })
          .filter((s) => s.arcos.length > 0)
        if (!sagas.length) return e
        const comodines = Array.isArray(a.comodines) ? COMODINES_DBF.filter((c) => a.comodines!.includes(c)) : [...COMODINES_DBF]
        const nuevo: EstadoDbf = { ...inicial(), equipos, sagas, comodines, x2Azar: !!a.x2Azar, evento: e.evento, historial: [`Empieza: ${equipos[0].nombre} contra ${equipos[1].nombre}`] }
        return prepararSaga(nuevo, 0, ctx)
      }
      case 'marcarX2': {
        if (e.fase !== 'elegir' || e.elecciones.length) return e
        const saga = e.sagas[e.sagaIdx]
        if (!saga.arcos.some((x) => x.id === a.arcoId)) return e
        const sagas = e.sagas.map((s, k) => (k === e.sagaIdx ? { ...s, arcos: s.arcos.map((x) => (x.id === a.arcoId ? { ...x, x2: !x.x2 } : x)) } : s))
        return { ...e, sagas }
      }
      case 'proponerArco': {
        if (e.fase !== 'elegir') return e
        if (a.arcoId === null) return e.propuesta === null ? e : { ...e, propuesta: null }
        const saga = e.sagas[e.sagaIdx]
        const arco = arcosLibres(e, saga).find((x) => x.id === Number(a.arcoId))
        if (!arco || e.propuesta === arco.id) return e
        return { ...e, propuesta: arco.id }
      }
      case 'confirmarArco': {
        if (e.fase !== 'elegir' || e.propuesta === null) return e
        const saga = e.sagas[e.sagaIdx]
        const arco = arcosLibres(e, saga).find((x) => x.id === e.propuesta)
        if (!arco) return { ...e, propuesta: null }
        const elecciones = [...e.elecciones, { equipo: e.elige, arcoId: arco.id }]
        const sig: EstadoDbf = {
          ...e, elecciones, propuesta: null, elige: otro(e.elige), historial: anotar(e, `${e.equipos[e.elige].nombre} elige ${arco.nombre}${arco.x2 ? ' (x2)' : ''}`),
        }
        return elecciones.length >= 2 ? empezarRespuestas(sig, ctx) : sig
      }
      case 'deshacerEleccion': {
        if (e.fase !== 'elegir' || !e.elecciones.length) return e
        const ultima = e.elecciones[e.elecciones.length - 1]
        return { ...e, elecciones: e.elecciones.slice(0, -1), elige: ultima.equipo, propuesta: ultima.arcoId, historial: anotar(e, `${e.equipos[ultima.equipo].nombre} cambia de arco`) }
      }
      case 'elegirPregunta': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t || t.resultado) return e
        // null = pregunta libre (la dice el presentador en voz alta).
        const p = a.id === null ? null : (ctx.preguntas.dbf.find((x) => x.id === a.id) ?? null)
        if (a.id !== null && !p) return e
        return { ...e, turnos: ponerTurno(e, { ...t, p, mostrada: false, verPista: false, verOpciones: false }), salidas: p ? [...e.salidas, p.id] : e.salidas }
      }
      case 'otraPregunta': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t || t.resultado) return e
        const arco = arcoDe(e, t.arcoId)
        const p = arco ? preguntaPara(arco.nombre, ctx, e.salidas) : null
        if (!p) return e
        return { ...e, turnos: ponerTurno(e, { ...t, p, mostrada: false, verPista: false, verOpciones: false }), salidas: [...e.salidas, p.id] }
      }
      case 'responde': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t || t.resultado) return e
        const nombre = a.nombre === null ? null : (e.equipos[t.equipo].jugadores.find((j) => j.nombre === a.nombre)?.nombre ?? undefined)
        if (nombre === undefined) return e
        return { ...e, turnos: ponerTurno(e, { ...t, responde: nombre }) }
      }
      case 'mostrar': {
        const t = e.turnos[e.turnoIdx]
        return e.fase === 'responder' && t && !t.mostrada ? { ...e, turnos: ponerTurno(e, { ...t, mostrada: true }) } : e
      }
      case 'comodin': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t || !e.comodines.includes(a.c)) return e
        // La treta la usa el otro equipo, justo después de que este falle.
        const quien = a.c === 'treta' ? otro(t.equipo) : t.equipo
        const eq = e.equipos[quien]
        if (eq.usados.includes(a.c)) return e
        let turno = t
        if (a.c === 'treta') {
          if (t.resultado !== 'fallo' || t.robo) return e
          turno = { ...t, robo: { equipo: quien, resultado: null } }
        } else {
          if (t.resultado) return e
          if (a.c === 'pista') {
            if (!t.p?.pista) return e
            turno = { ...t, verPista: true, mostrada: true }
          } else if (a.c === 'opciones') {
            if (!t.p?.opciones.length) return e
            turno = { ...t, verOpciones: true, mostrada: true }
          } else turno = { ...t, companero: true }
        }
        return {
          ...e,
          equipos: ponerEquipo(e, quien, { ...eq, usados: [...eq.usados, a.c] }),
          turnos: ponerTurno(e, turno),
          historial: anotar(e, `${eq.nombre} usa ${NOMBRE_COMODIN_DBF[a.c]}`),
          evento: evento(e, a.c, quien),
        }
      }
      case 'resolver': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t || t.resultado) return e
        const eq = e.equipos[t.equipo]
        const pts = a.acierto ? puntosArco(t.x2) : 0
        const yaRespondieron = t.responde ? [...eq.yaRespondieron.filter((n) => n !== t.responde), t.responde] : eq.yaRespondieron
        const todos = eq.jugadores.filter((j) => j.fuera !== e.sagaIdx).every((j) => yaRespondieron.includes(j.nombre))
        const nuevoEq = { ...eq, puntos: eq.puntos + pts, yaRespondieron: todos ? [] : yaRespondieron }
        return {
          ...e,
          equipos: ponerEquipo(e, t.equipo, nuevoEq),
          turnos: ponerTurno(e, { ...t, resultado: a.acierto ? 'acierto' : 'fallo', mostrada: true }),
          historial: anotar(e, `${eq.nombre}${t.responde ? ` (${t.responde})` : ''} ${a.acierto ? `acierta: +${pts}` : 'falla'}`),
          evento: evento(e, a.acierto ? 'bien' : 'mal', t.equipo),
        }
      }
      case 'resolverRobo': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t?.robo || t.robo.resultado) return e
        const q = t.robo.equipo
        const eq = e.equipos[q]
        const pts = puntosArco(t.x2)
        return {
          ...e,
          equipos: ponerEquipo(e, q, { ...eq, puntos: eq.puntos + (a.acierto ? pts : -pts) }),
          turnos: ponerTurno(e, { ...t, robo: { equipo: q, resultado: a.acierto ? 'acierto' : 'fallo' } }),
          historial: anotar(e, `Treta de ${eq.nombre}: ${a.acierto ? `acierta, +${pts}` : `falla, −${pts}`}`),
          evento: evento(e, a.acierto ? 'bien' : 'mal', q),
        }
      }
      case 'verRespuesta': {
        const t = e.turnos[e.turnoIdx]
        return t && e.fase === 'responder' && t.verRespuesta !== !!a.ver ? { ...e, turnos: ponerTurno(e, { ...t, verRespuesta: !!a.ver }) } : e
      }
      case 'siguiente': {
        const t = e.turnos[e.turnoIdx]
        if (e.fase !== 'responder' || !t?.resultado || (t.robo && !t.robo.resultado)) return e
        if (e.turnoIdx + 1 < e.turnos.length) return { ...e, turnoIdx: e.turnoIdx + 1 }
        return { ...e, fase: 'saga-fin' }
      }
      case 'siguienteSaga': {
        if (e.fase !== 'saga-fin') return e
        const [p0, p1] = [e.equipos[0].puntos, e.equipos[1].puntos]
        // Elige primero el que va perdiendo; si empatan, el que eligió segundo en la saga anterior.
        const primero: 0 | 1 = p0 < p1 ? 0 : p1 < p0 ? 1 : otro(e.primero)
        const base = { ...e, primero, elige: primero }
        const fin = (empate: boolean): EstadoDbf => ({ ...base, fase: 'fin', historial: anotar(e, empate ? 'Empate final' : `Gana ${e.equipos[p0 > p1 ? 0 : 1].nombre}`) })
        if (!e.desempate && e.sagaIdx + 1 < e.sagas.length) return prepararSaga(base, e.sagaIdx + 1, ctx)
        if (p0 !== p1) return fin(false)
        const i = sagaDesempate(e, e.desempate ? e.sagaIdx + 1 : 0)
        if (i < 0) return fin(true)
        return prepararSaga({ ...base, desempate: true, historial: anotar(e, `Desempate: ${e.sagas[i].nombre}`) }, i, ctx)
      }
      case 'tarjeta': {
        const i = Number(a.equipo)
        if ((i !== 0 && i !== 1) || e.fase === 'preparar' || (a.tipo !== 'amarilla' && a.tipo !== 'roja')) return e
        const eq = e.equipos[i]
        const j = eq.jugadores.find((x) => x.nombre === a.jugador)
        if (!j) return e
        const roja = a.tipo === 'roja'
        const amarillas = eq.amarillas + (roja ? 0 : 1)
        const rojas = eq.rojas + (roja ? 1 : 0)
        const castigo = roja ? rojas % 2 === 0 : amarillas % 4 === 0
        const jugadores = eq.jugadores.map((x) =>
          x === j ? { ...x, amarillas: x.amarillas + (roja ? 0 : 1), rojas: x.rojas + (roja ? 1 : 0), fuera: roja ? e.sagaIdx + 1 : x.fuera } : x,
        )
        const texto = `${roja ? 'Roja' : 'Amarilla'} a ${j.nombre}${castigo ? `: ${eq.nombre} pierde 1 punto` : ''}${roja ? '. No juega la saga siguiente' : ''}`
        return {
          ...e,
          equipos: ponerEquipo(e, i, { ...eq, jugadores, amarillas, rojas, puntos: eq.puntos - (castigo ? 1 : 0) }),
          historial: anotar(e, texto),
          evento: evento(e, 'tarjeta', i, texto),
        }
      }
      case 'puntos': {
        const i = Number(a.equipo)
        const d = Math.round(Number(a.delta))
        if ((i !== 0 && i !== 1) || !d || Math.abs(d) > 10 || e.fase === 'preparar') return e
        const eq = e.equipos[i]
        return { ...e, equipos: ponerEquipo(e, i, { ...eq, puntos: eq.puntos + d }), historial: anotar(e, `Corrección: ${eq.nombre} ${d > 0 ? '+' : ''}${d}`) }
      }
      case 'restaurar': {
        const i = Number(a.equipo)
        if (i !== 0 && i !== 1) return e
        const eq = e.equipos[i]
        return eq.usados.includes(a.c) ? { ...e, equipos: ponerEquipo(e, i, { ...eq, usados: eq.usados.filter((c) => c !== a.c) }) } : e
      }
      case 'terminar':
        return e.fase === 'preparar' || e.fase === 'fin' ? e : { ...e, fase: 'fin', historial: anotar(e, 'Partida terminada a mano') }
      case 'nuevo':
        return e.fase === 'preparar' ? e : { ...inicial(), comodines: e.comodines, x2Azar: e.x2Azar, evento: e.evento }
      default:
        return e
    }
  },
  efectos(antes, despues) {
    const ef: Efecto[] = []
    // Se marca usada al enseñarla, no al prepararla (si se cambia sin enseñar, queda libre para otro día).
    const t = despues.turnos[despues.turnoIdx]
    const ta = antes.turnos[antes.turnoIdx]
    if (t?.p && t.mostrada && !(ta?.p?.id === t.p.id && ta.mostrada)) ef.push({ t: 'usadas', ids: [t.p.id] })
    return ef
  },
  control: (e, ctx): VistaDbfControl => {
    const t = e.turnos[e.turnoIdx]
    const saga = e.sagas[e.sagaIdx]
    const arco = t ? arcoDe(e, t.arcoId) : null
    const n = arco ? normalizar(arco.nombre) : ''
    return {
      ...e,
      libres: saga && e.fase === 'elegir' ? arcosLibres(e, saga).map((x) => x.id) : [],
      delArco: arco ? ctx.preguntas.dbf.filter((p) => normalizar(p.arco) === n).map((p) => ({ id: p.id, pregunta: p.pregunta, usada: ctx.preguntas.usadas.has(p.id) || e.salidas.includes(p.id) })) : [],
      hayPreguntas: ctx.preguntas.dbf.length,
      sagasDatos: ctx.datos.sagas
        .slice()
        .sort((x, y) => x.orden - y.orden)
        .map((s) => ({
          id: s.id,
          nombre: s.nombre,
          arcos: ctx.datos.arcos
            .filter((r) => r.sagaId === s.id)
            .sort((x, y) => x.orden - y.orden)
            .map((r) => ({ id: r.id, nombre: r.nombre })),
        })),
      ganador: ganador(e),
    }
  },
  publica: (e): VistaDbfPublica => {
    const t = e.turnos[e.turnoIdx]
    const saga = e.sagas[e.sagaIdx]
    const arcoT = t ? arcoDe(e, t.arcoId) : null
    return {
      fase: e.fase,
      desempate: e.desempate,
      equipos: e.equipos.map((q, i) => ({
        nombre: q.nombre,
        color: COLORES_DBF[i],
        puntos: q.puntos,
        quedan: e.comodines.filter((c) => !q.usados.includes(c)),
        amarillas: q.amarillas,
        rojas: q.rojas,
        fuera: q.jugadores.filter((j) => j.fuera === e.sagaIdx).map((j) => j.nombre),
      })),
      saga: saga ? { nombre: saga.nombre, n: e.sagaIdx + 1, total: e.sagas.length } : null,
      elige: e.fase === 'elegir' ? e.elige : null,
      arcos:
        e.fase === 'elegir' && saga
          ? saga.arcos.map(({ x2: _x2, ...x }) => ({
              ...x,
              de: e.elecciones.find((c) => c.arcoId === x.id)?.equipo ?? null,
              libre: arcosLibres(e, saga).some((l) => l.id === x.id),
              propuesta: e.propuesta === x.id,
            }))
          : null,
      turno:
        e.fase === 'responder' && t && arcoT
          ? {
              equipo: t.equipo,
              arco: arcoT.nombre,
              imagen: arcoT.imagen,
              // El x2 solo lo ve el presentador; en OBS se nota al sumar los puntos.
              puntos: t.resultado === 'acierto' || t.robo?.resultado ? puntosArco(t.x2) : null,
              responde: t.responde,
              companero: t.companero,
              pregunta: t.mostrada ? (t.p?.pregunta ?? null) : null,
              libre: !t.p,
              pista: t.verPista ? (t.p?.pista ?? null) : null,
              opciones: t.verOpciones ? (t.p?.opciones ?? null) : null,
              // Mientras el rival intenta la treta no se enseña cuál era la buena.
              correcta: (t.verRespuesta || (t.resultado && (!t.robo || t.robo.resultado))) && t.verOpciones ? (t.p?.correcta ?? null) : null,
              respuesta: (t.verRespuesta || (t.resultado && (!t.robo || t.robo.resultado))) && t.p ? t.p.respuesta : null,
              resultado: t.resultado,
              robo: t.robo,
            }
          : null,
      resumen: e.fase === 'saga-fin' && saga ? e.turnos.map((x) => ({ equipo: x.equipo, arco: arcoDe(e, x.arcoId)?.nombre ?? '', puntos: puntosArco(x.x2), resultado: x.resultado, robo: x.robo })) : null,
      ganador: e.fase === 'fin' ? ganador(e) : null,
      evento: e.evento ? { ...e.evento, color: COLORES_DBF[e.evento.equipo] ?? '#fff' } : null,
    }
  },
})

const ganador = (e: EstadoDbf): 0 | 1 | 'empate' => (e.equipos[0].puntos > e.equipos[1].puntos ? 0 : e.equipos[1].puntos > e.equipos[0].puntos ? 1 : 'empate')

export type VistaDbfControl = EstadoDbf & {
  libres: number[]
  delArco: { id: string; pregunta: string; usada: boolean }[]
  hayPreguntas: number
  sagasDatos: { id: number; nombre: string; arcos: { id: number; nombre: string }[] }[]
  ganador: 0 | 1 | 'empate'
}

export type VistaDbfPublica = {
  fase: EstadoDbf['fase']
  desempate: boolean
  equipos: { nombre: string; color: string; puntos: number; quedan: ComodinDbf[]; amarillas: number; rojas: number; fuera: string[] }[]
  saga: { nombre: string; n: number; total: number } | null
  elige: 0 | 1 | null
  arcos: (Omit<ArcoDbf, 'x2'> & { de: 0 | 1 | null; libre: boolean; propuesta: boolean })[] | null
  turno: {
    equipo: 0 | 1
    arco: string
    imagen: string | null
    puntos: number | null
    responde: string | null
    companero: boolean
    pregunta: string | null
    libre: boolean
    pista: string | null
    opciones: string[] | null
    correcta: number | null
    respuesta: string | null
    resultado: Turno['resultado']
    robo: Turno['robo']
  } | null
  resumen: { equipo: 0 | 1; arco: string; puntos: number; resultado: Turno['resultado']; robo: Turno['robo'] }[] | null
  ganador: 0 | 1 | 'empate' | null
  evento: (NonNullable<EstadoDbf['evento']> & { color: string }) | null
}
