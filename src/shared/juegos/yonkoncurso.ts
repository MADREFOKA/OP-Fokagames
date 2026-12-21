/**
 * Yonkoncurso: 15 preguntas de cuatro opciones con dificultad creciente, tres seguros y seis comodines
 * (50/50, voto del chat, sacrificio, cambio, llamada y ruleta). Las reglas son las del Fokagames antiguo.
 */
import type { Plataforma } from '../chat'
import { definirJuego, type Contexto, type Efecto } from '../juego'
import { abiertaAhora, cerrar as cerrarVoto, nuevaVotacion, recuento, votar, type Votacion } from '../herramientas/votacion'
import { abiertoAhora, abrir as abrirSorteo, apuntar, cuantos, elegir, nuevoSorteo, type Apuntado, type Sorteo } from '../herramientas/sorteo'
import { elegirPregunta, type Info, type PreguntaYonko } from '../preguntas'
import { anotarCampeon, limpiarConcursante, limpiarRondas, RONDAS, seguroAntesDe, titulo, type Campeon, type Peldano } from './escalera'

export const COMODINES = ['cincuenta', 'voto', 'sacrificio', 'cambio', 'llamada', 'ruleta'] as const
export type Comodin = (typeof COMODINES)[number]
export const NOMBRE_COMODIN: Record<Comodin, string> = {
  cincuenta: '50/50',
  voto: 'Voto del chat',
  sacrificio: 'Sacrificio',
  cambio: 'Cambio',
  llamada: 'Llamada',
  ruleta: 'Ruleta',
}
/** El cambio de pregunta solo vale desde esta ronda. */
export const RONDA_CAMBIO = 5
/** Cuántas respuestas malas quita la ruleta (sale una al azar). */
export const RULETA = [0, 1, 3, 1, 2, 1, 3, 2, 1, 2]

/** Momentos con animación o sonido propios (se configuran en el panel). */
export const EVENTOS = ['bien', 'mal', ...COMODINES] as const
export type Evento = (typeof EVENTOS)[number]
export type Medio = { anim: string; sonido: string }

export type Ajustes = {
  segundosVoto: number
  segundosSacrificio: number
  segundosLlamada: number
  /** Duración del timeout al sacrificado si el concursante falla. */
  segundosTimeout: number
  comando: string
  medios: Partial<Record<Evento, Medio>>
  /** Imagen propia de cada comodín (vacío = la que trae la app). */
  imagenes: Partial<Record<Comodin, string>>
  rondas: Peldano[]
}

/** Lo que trae la app de serie: imágenes de los comodines y sonidos (como en el Fokajuegos antiguo). */
export const IMAGEN_COMODIN: Record<Comodin, string> = {
  cincuenta: 'app:comodines/cincuenta.jpg',
  voto: 'app:comodines/voto.jpg',
  sacrificio: 'app:comodines/sacrificio.jpg',
  cambio: 'app:comodines/cambio.jpg',
  llamada: 'app:comodines/llamada.jpg',
  ruleta: 'app:comodines/ruleta.jpg',
}
export const SONIDO_EVENTO: Record<Evento, string> = {
  bien: 'app:sonidos/bien.ogg',
  mal: 'app:sonidos/mal.ogg',
  cincuenta: 'app:sonidos/mitad.ogg',
  voto: 'app:sonidos/chat.ogg',
  sacrificio: 'app:sonidos/vida.ogg',
  cambio: 'app:sonidos/cambio.ogg',
  llamada: 'app:sonidos/llamada.ogg',
  // El original no tenía sonido para la ruleta.
  ruleta: '',
}

export type Activo =
  | { t: 'voto'; v: Votacion }
  | { t: 'sacrificio'; s: Sorteo }
  | { t: 'llamada'; fin: number }
  | { t: 'ruleta'; resultado: number; desde: number }
  | null

export type EstadoYonko = {
  fase: 'preparar' | 'pregunta' | 'resuelta' | 'fin'
  concursante: string
  ronda: number
  p: PreguntaYonko | null
  /** No quedaban preguntas nuevas de esa dificultad y salió una ya usada. */
  repetida: boolean
  /** Si OBS ya enseña la pregunta. */
  mostrada: boolean
  eliminadas: number[]
  marcada: number | null
  acierto: boolean | null
  usados: Comodin[]
  activo: Activo
  /** Elegido en el sacrificio: si el concursante falla, se lleva el timeout y se repite la ronda. */
  sacrificado: (Apuntado & { suerte: 'pendiente' | 'salvado' | 'castigado' }) | null
  verInfo: boolean
  final: { puntos: number; titulo: string; motivo: 'completo' | 'fallo' | 'rendido' } | null
  /** Ids de las preguntas que han salido en esta partida. */
  salidas: string[]
  campeones: Campeon[]
  verCampeones: boolean
  evento: { tipo: Evento; n: number } | null
  ajustes: Ajustes
}

export type AccionYonko =
  | { t: 'empezar'; concursante: string }
  | { t: 'mostrar' }
  | { t: 'marcar'; i: number }
  | { t: 'revelar' }
  | { t: 'siguiente' }
  | { t: 'rendirse' }
  | { t: 'terminar' }
  | { t: 'comodin'; c: Comodin }
  | { t: 'restaurar'; c: Comodin | 'todos' }
  | { t: 'cerrarVoto' }
  | { t: 'elegirSacrificado' }
  | { t: 'cancelarSacrificio' }
  | { t: 'quitarActivo' }
  | { t: 'verInfo'; ver: boolean }
  | { t: 'verCampeones'; ver: boolean }
  | { t: 'quitarCampeon'; i: number }
  | { t: 'ajustes'; ajustes: Partial<Ajustes> }

const LETRAS = ['A', 'B', 'C', 'D']

const AJUSTES: Ajustes = { segundosVoto: 30, segundosSacrificio: 60, segundosLlamada: 60, segundosTimeout: 3600, comando: '!sacrifico', medios: {}, imagenes: {}, rondas: RONDAS }

const inicial = (): EstadoYonko => ({
  fase: 'preparar', concursante: '', ronda: 0, p: null, repetida: false, mostrada: false, eliminadas: [], marcada: null,
  acierto: null, usados: [], activo: null, sacrificado: null, verInfo: false, final: null, salidas: [], campeones: [],
  verCampeones: false, evento: null, ajustes: AJUSTES,
})

/** Escalera de la partida (las partidas guardadas antes no la tenían). */
export const rondasDe = (e: { ajustes: Ajustes }) => e.ajustes.rondas ?? RONDAS

const evento = (e: EstadoYonko, tipo: Evento): EstadoYonko['evento'] => ({ tipo, n: (e.evento?.n ?? 0) + 1 })

/** Pone una pregunta nueva para la ronda actual. */
function nuevaPregunta(e: EstadoYonko, ctx: Contexto): EstadoYonko {
  const d = rondasDe(e)[e.ronda - 1].dificultad
  const x = elegirPregunta(ctx.preguntas.yonkoncurso, d, ctx.preguntas.usadas, e.salidas, ctx.azar)
  return {
    ...e, fase: 'pregunta', p: x?.p ?? null, repetida: !!x?.repetida, mostrada: false, eliminadas: [], marcada: null, acierto: null,
    verInfo: false, salidas: x ? [...e.salidas, x.p.id] : e.salidas,
    activo: e.activo?.t === 'llamada' || e.activo?.t === 'ruleta' ? null : e.activo,
  }
}

function acabar(e: EstadoYonko, puntos: number, motivo: NonNullable<EstadoYonko['final']>['motivo'], ctx: Contexto): EstadoYonko {
  const final = { puntos, titulo: titulo(puntos), motivo }
  return {
    ...e, fase: 'fin', final, activo: null, verCampeones: false,
    campeones: anotarCampeon(e.campeones, { nombre: e.concursante, puntos, titulo: final.titulo, cuando: ctx.ahora }),
  }
}

/** Quita `n` respuestas malas al azar (de las que quedan). */
function quitarMalas(e: EstadoYonko, n: number, azar: () => number): number[] {
  if (!e.p) return e.eliminadas
  const malas = [0, 1, 2, 3].filter((i) => i !== e.p!.correcta && !e.eliminadas.includes(i))
  for (let i = malas.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    ;[malas[i], malas[j]] = [malas[j], malas[i]]
  }
  return [...e.eliminadas, ...malas.slice(0, n)].sort()
}

const segundos = (n: unknown, def: number, max = 86400) => {
  const x = Math.round(Number(n))
  return Number.isFinite(x) && x >= 5 && x <= max ? x : def
}

const limpiarMedio = (m: unknown): Medio => {
  const o = (m ?? {}) as Partial<Medio>
  const limpiar = (s: unknown) => String(s ?? '').trim().slice(0, 500)
  return { anim: limpiar(o.anim), sonido: limpiar(o.sonido) }
}

function usarComodin(e: EstadoYonko, c: Comodin, ctx: Contexto): EstadoYonko {
  if (e.fase !== 'pregunta' || !e.p || e.usados.includes(c) || e.activo?.t === 'voto' || e.activo?.t === 'sacrificio') return e
  if (c === 'sacrificio' && e.sacrificado) return e
  if (c === 'cambio' && e.ronda < RONDA_CAMBIO) return e
  const base = { ...e, usados: [...e.usados, c], evento: evento(e, c) }
  switch (c) {
    case 'cincuenta':
      return { ...base, eliminadas: quitarMalas(e, 2, ctx.azar), marcada: null }
    case 'ruleta': {
      const resultado = RULETA[Math.floor(ctx.azar() * RULETA.length)]
      return { ...base, activo: { t: 'ruleta', resultado, desde: ctx.ahora }, eliminadas: quitarMalas(e, resultado, ctx.azar), marcada: null }
    }
    case 'voto': {
      const v = nuevaVotacion(e.p.opciones, e.ajustes.segundosVoto, ctx.ahora)
      return { ...base, activo: { t: 'voto', v } }
    }
    case 'sacrificio':
      return { ...base, activo: { t: 'sacrificio', s: abrirSorteo(nuevoSorteo(e.ajustes.comando), e.ajustes.segundosSacrificio, ctx.ahora) } }
    case 'llamada':
      return { ...base, activo: { t: 'llamada', fin: ctx.ahora + e.ajustes.segundosLlamada * 1000 } }
    case 'cambio':
      return nuevaPregunta(base, ctx)
  }
}

export const yonkoncurso = definirJuego<EstadoYonko, AccionYonko>({
  id: 'yonkoncurso',
  nombre: 'Yonkoncurso',
  descripcion: '15 rondas con comodines, voto del chat y sacrificio.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), campeones: e.campeones, ajustes: e.ajustes }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'empezar': {
        const concursante = limpiarConcursante(a.concursante)
        if (!concursante || (e.fase !== 'preparar' && e.fase !== 'fin')) return e
        const limpio: EstadoYonko = { ...inicial(), campeones: e.campeones, ajustes: e.ajustes, evento: e.evento, concursante, ronda: 1 }
        return nuevaPregunta(limpio, ctx)
      }
      case 'mostrar':
        return e.fase === 'pregunta' && e.p && !e.mostrada ? { ...e, mostrada: true } : e
      case 'marcar': {
        const i = Number(a.i)
        if (e.fase !== 'pregunta' || !e.p || !e.mostrada || !(i >= 0 && i <= 3) || e.eliminadas.includes(i)) return e
        return { ...e, marcada: e.marcada === i ? null : i }
      }
      case 'revelar': {
        if (e.fase !== 'pregunta' || !e.p || e.marcada === null) return e
        const acierto = e.marcada === e.p.correcta
        const sacrificado = e.sacrificado ? { ...e.sacrificado, suerte: acierto ? ('salvado' as const) : ('castigado' as const) } : null
        // Al resolver se cierra lo que hubiera abierto (voto, llamada…).
        return { ...e, fase: 'resuelta', acierto, sacrificado, activo: null, evento: evento(e, acierto ? 'bien' : 'mal') }
      }
      case 'siguiente': {
        if (e.fase !== 'resuelta') return e
        if (e.acierto) {
          const limpio = { ...e, sacrificado: null }
          const rondas = rondasDe(e)
          if (e.ronda >= rondas.length) return acabar(limpio, rondas[rondas.length - 1].puntos, 'completo', ctx)
          return nuevaPregunta({ ...limpio, ronda: e.ronda + 1 }, ctx)
        }
        // Falló: si había sacrificado, él paga y se repite la ronda con otra pregunta.
        if (e.sacrificado?.suerte === 'castigado') return nuevaPregunta({ ...e, sacrificado: null }, ctx)
        return acabar(e, seguroAntesDe(e.ronda, rondasDe(e)), 'fallo', ctx)
      }
      case 'rendirse':
        // Como en el original: quien se rinde se lleva lo asegurado.
        return e.fase === 'pregunta' ? acabar(e, seguroAntesDe(e.ronda, rondasDe(e)), 'rendido', ctx) : e
      case 'terminar':
        return e.fase === 'preparar' ? e : { ...inicial(), campeones: e.campeones, ajustes: e.ajustes, evento: e.evento }
      case 'comodin':
        return COMODINES.includes(a.c) ? usarComodin(e, a.c, ctx) : e
      case 'restaurar': {
        if (a.c === 'todos') return e.usados.length ? { ...e, usados: [] } : e
        return e.usados.includes(a.c) ? { ...e, usados: e.usados.filter((c) => c !== a.c) } : e
      }
      case 'cerrarVoto':
        return e.activo?.t === 'voto' && e.activo.v.abierta ? { ...e, activo: { t: 'voto', v: cerrarVoto(e.activo.v) } } : e
      case 'elegirSacrificado': {
        if (e.activo?.t !== 'sacrificio') return e
        const s = elegir(e.activo.s, ctx.azar)
        // Nadie se apuntó: el comodín vuelve.
        if (!s.ganador) return { ...e, activo: null, usados: e.usados.filter((c) => c !== 'sacrificio') }
        return { ...e, activo: { t: 'sacrificio', s }, sacrificado: { ...s.ganador, suerte: 'pendiente' } }
      }
      case 'cancelarSacrificio':
        return e.activo?.t === 'sacrificio' && !e.sacrificado ? { ...e, activo: null, usados: e.usados.filter((c) => c !== 'sacrificio') } : e
      case 'quitarActivo':
        if (!e.activo || (e.activo.t === 'sacrificio' && !e.sacrificado)) return e
        return { ...e, activo: null }
      case 'verInfo':
        return e.fase === 'resuelta' && e.verInfo !== !!a.ver ? { ...e, verInfo: !!a.ver } : e
      case 'verCampeones':
        return e.verCampeones !== !!a.ver ? { ...e, verCampeones: !!a.ver } : e
      case 'quitarCampeon': {
        const i = Number(a.i)
        return i >= 0 && i < e.campeones.length ? { ...e, campeones: e.campeones.filter((_, k) => k !== i) } : e
      }
      case 'ajustes': {
        const x = a.ajustes ?? {}
        const medios: Ajustes['medios'] = { ...e.ajustes.medios }
        if (x.medios && typeof x.medios === 'object')
          for (const ev of EVENTOS) if (ev in x.medios) medios[ev] = limpiarMedio((x.medios as Record<string, unknown>)[ev])
        const imagenes: Ajustes['imagenes'] = { ...(e.ajustes.imagenes ?? {}) }
        if (x.imagenes && typeof x.imagenes === 'object')
          for (const c of COMODINES) if (c in x.imagenes) imagenes[c] = String((x.imagenes as Record<string, unknown>)[c] ?? '').trim().slice(0, 500)
        // La escalera solo se cambia entre partidas.
        const rondas = x.rondas && (e.fase === 'preparar' || e.fase === 'fin') ? limpiarRondas(x.rondas) : rondasDe(e)
        const comando = typeof x.comando === 'string' && /^!\S{1,24}$/.test(x.comando.trim()) ? x.comando.trim() : e.ajustes.comando
        return {
          ...e,
          ajustes: {
            segundosVoto: segundos(x.segundosVoto, e.ajustes.segundosVoto, 600),
            segundosSacrificio: segundos(x.segundosSacrificio, e.ajustes.segundosSacrificio, 600),
            segundosLlamada: segundos(x.segundosLlamada, e.ajustes.segundosLlamada, 600),
            segundosTimeout: segundos(x.segundosTimeout, e.ajustes.segundosTimeout, 1209600),
            comando,
            medios,
            imagenes,
            rondas,
          },
        }
      }
      default:
        return e
    }
  },
  chat(e, m, ctx) {
    if (e.activo?.t === 'voto') {
      const v = votar(e.activo.v, m, ctx.ahora)
      return v === e.activo.v ? e : { ...e, activo: { t: 'voto', v } }
    }
    if (e.activo?.t === 'sacrificio' && !e.sacrificado) {
      const s = apuntar(e.activo.s, m, ctx.ahora)
      return s === e.activo.s ? e : { ...e, activo: { t: 'sacrificio', s } }
    }
    return e
  },
  efectos(antes, despues) {
    const ef: Efecto[] = []
    if (despues.p && despues.p.id !== antes.p?.id) ef.push({ t: 'usadas', ids: [despues.p.id] })
    if (despues.activo?.t === 'sacrificio' && antes.activo?.t !== 'sacrificio')
      ef.push({ t: 'chat', a: { t: 'decir', texto: `¡Sacrificio! Escribe ${despues.ajustes.comando} para jugarte un timeout por ${despues.concursante}.` } })
    const s = despues.sacrificado
    if (s?.suerte === 'castigado' && antes.sacrificado?.suerte !== 'castigado')
      ef.push({
        t: 'chat',
        a: { t: 'timeout', plataforma: s.plataforma as Plataforma, usuarioId: s.usuarioId, usuario: s.usuario, segundos: despues.ajustes.segundosTimeout, motivo: 'Sacrificio en el Yonkoncurso' },
      })
    return ef
  },
  proximoCambio(e, ctx) {
    const a = e.activo
    if (a?.t === 'voto' && a.v.abierta && a.v.fin && a.v.fin > ctx.ahora) return a.v.fin
    if (a?.t === 'sacrificio' && a.s.abierto && a.s.fin && a.s.fin > ctx.ahora) return a.s.fin
    if (a?.t === 'llamada' && a.fin > ctx.ahora) return a.fin
    return null
  },
  control: (e, ctx) => vistaControl(e, ctx),
  publica: (e, ctx) => vistaPublica(e, ctx),
})

// ── Vistas ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type VistaActivo =
  | { t: 'voto'; abierta: boolean; fin: number | null; porOpcion: number[]; total: number; ganadoras: number[]; duracion: number }
  | { t: 'sacrificio'; abierto: boolean; fin: number | null; apuntados: number; comando: string; ultimos: string[]; duracion: number }
  | { t: 'llamada'; fin: number; duracion: number }
  | { t: 'ruleta'; resultado: number; desde: number }
  | null

function vistaActivo(e: EstadoYonko, ctx: Contexto): VistaActivo {
  const a = e.activo
  if (!a) return null
  if (a.t === 'voto') {
    const r = recuento(a.v)
    return { t: 'voto', abierta: abiertaAhora(a.v, ctx.ahora), fin: a.v.fin, porOpcion: r.porOpcion, total: r.total, ganadoras: r.ganadoras, duracion: e.ajustes.segundosVoto * 1000 }
  }
  if (a.t === 'sacrificio')
    return {
      t: 'sacrificio', abierto: abiertoAhora(a.s, ctx.ahora), fin: a.s.fin, apuntados: cuantos(a.s), comando: a.s.comando,
      ultimos: Object.values(a.s.apuntados).slice(-8).map((x) => x.usuario),
      duracion: e.ajustes.segundosSacrificio * 1000,
    }
  if (a.t === 'llamada') return { ...a, duracion: e.ajustes.segundosLlamada * 1000 }
  return a
}

export type VistaYonkoPublica = {
  fase: EstadoYonko['fase']
  concursante: string
  ronda: number
  pregunta: null | { texto: string; opciones: string[]; categoria: string }
  eliminadas: number[]
  marcada: number | null
  /** Solo cuando ya se ha resuelto. */
  correcta: number | null
  acierto: boolean | null
  info: Info | null
  usados: Comodin[]
  activo: VistaActivo
  sacrificado: { usuario: string; suerte: 'pendiente' | 'salvado' | 'castigado' } | null
  final: EstadoYonko['final']
  campeones: Campeon[] | null
  evento: (EstadoYonko['evento'] & Partial<Medio>) | null
  imagenes: Record<Comodin, string>
  rondas: Peldano[]
  puntos: number
}

export function vistaPublica(e: EstadoYonko, ctx: Contexto): VistaYonkoPublica {
  const resuelta = e.fase === 'resuelta'
  const m = e.evento ? e.ajustes.medios[e.evento.tipo] : undefined
  // Sin nada elegido, suena el sonido que trae la app.
  const medio = e.evento ? { anim: m?.anim ?? '', sonido: m?.sonido || SONIDO_EVENTO[e.evento.tipo] } : undefined
  const rondas = rondasDe(e)
  return {
    fase: e.fase,
    concursante: e.concursante,
    ronda: e.ronda,
    pregunta: e.p && e.mostrada && e.fase !== 'fin' ? { texto: e.p.pregunta, opciones: e.p.opciones, categoria: e.p.categoria } : null,
    eliminadas: e.eliminadas,
    marcada: e.mostrada ? e.marcada : null,
    correcta: resuelta && e.p ? e.p.correcta : null,
    acierto: resuelta ? e.acierto : null,
    info: resuelta && e.verInfo && e.p ? e.p.info : null,
    usados: e.usados,
    activo: vistaActivo(e, ctx),
    sacrificado: e.sacrificado ? { usuario: e.sacrificado.usuario, suerte: e.sacrificado.suerte } : null,
    final: e.final,
    campeones: e.verCampeones ? e.campeones.slice(0, 10) : null,
    evento: e.evento ? { ...e.evento, ...(medio ?? {}) } : null,
    imagenes: Object.fromEntries(COMODINES.map((c) => [c, e.ajustes.imagenes?.[c] || IMAGEN_COMODIN[c]])) as Record<Comodin, string>,
    rondas,
    // Puntos ya ganados (rondas superadas).
    puntos: e.ronda > 1 ? rondas[Math.min(e.ronda - 1, rondas.length) - 1].puntos : 0,
  }
}

export type VistaYonkoControl = Omit<EstadoYonko, 'activo' | 'p'> & {
  p: (PreguntaYonko & { letra: string }) | null
  activo: VistaActivo
  hay: number[]
  /** Cuántas preguntas quedan sin usar por dificultad. */
  libres: number[]
}

export function vistaControl(e: EstadoYonko, ctx: Contexto): VistaYonkoControl {
  const hay = [0, 0, 0, 0, 0]
  const libres = [0, 0, 0, 0, 0]
  for (const p of ctx.preguntas.yonkoncurso) {
    hay[p.dificultad - 1]++
    if (!ctx.preguntas.usadas.has(p.id) && !e.salidas.includes(p.id)) libres[p.dificultad - 1]++
  }
  return { ...e, p: e.p ? { ...e.p, letra: LETRAS[e.p.correcta] } : null, activo: vistaActivo(e, ctx), hay, libres }
}
