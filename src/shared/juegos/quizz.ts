/**
 * Quizz: la misma escalera de 15 rondas, pero sin opciones. El presentador lee la pregunta, oye la respuesta y
 * dice si vale. Como en el original, fallar no acaba la partida: sale otra pregunta de la misma ronda.
 */
import { definirJuego, type Contexto, type Efecto } from '../juego'
import { elegirPregunta, type Info, type PreguntaQuizz } from '../preguntas'
import { anotarCampeon, limpiarConcursante, limpiarRondas, puntosDe, RONDAS, titulo, type Campeon, type Peldano } from './escalera'

export type EstadoQuizz = {
  fase: 'preparar' | 'pregunta' | 'resuelta' | 'fin'
  concursante: string
  ronda: number
  p: PreguntaQuizz | null
  repetida: boolean
  mostrada: boolean
  /** Enseñar la respuesta en OBS. */
  verRespuesta: boolean
  acierto: boolean | null
  fallos: number
  final: { puntos: number; titulo: string; motivo: 'completo' | 'plantado' } | null
  salidas: string[]
  campeones: Campeon[]
  verCampeones: boolean
  evento: { tipo: 'bien' | 'mal'; n: number } | null
  rondas: Peldano[]
  /** Sonidos propios de acierto y fallo (vacío = los de la app). */
  sonidos: { bien: string; mal: string }
}

export type AccionQuizz =
  | { t: 'empezar'; concursante: string }
  | { t: 'mostrar' }
  | { t: 'verRespuesta'; ver: boolean }
  | { t: 'resolver'; acierto: boolean }
  | { t: 'siguiente' }
  | { t: 'saltar' }
  | { t: 'plantarse' }
  | { t: 'terminar' }
  | { t: 'verCampeones'; ver: boolean }
  | { t: 'quitarCampeon'; i: number }
  | { t: 'ajustes'; rondas?: Peldano[]; sonidos?: Partial<{ bien: string; mal: string }> }

const inicial = (): EstadoQuizz => ({
  fase: 'preparar', concursante: '', ronda: 0, p: null, repetida: false, mostrada: false, verRespuesta: false, acierto: null,
  fallos: 0, final: null, salidas: [], campeones: [], verCampeones: false, evento: null, rondas: RONDAS, sonidos: { bien: '', mal: '' },
})

const rondasDe = (e: EstadoQuizz) => e.rondas ?? RONDAS

function nuevaPregunta(e: EstadoQuizz, ctx: Contexto): EstadoQuizz {
  const x = elegirPregunta(ctx.preguntas.quizz, rondasDe(e)[e.ronda - 1].dificultad, ctx.preguntas.usadas, e.salidas, ctx.azar)
  return {
    ...e, fase: 'pregunta', p: x?.p ?? null, repetida: !!x?.repetida, mostrada: false, verRespuesta: false, acierto: null,
    salidas: x ? [...e.salidas, x.p.id] : e.salidas,
  }
}

function acabar(e: EstadoQuizz, puntos: number, motivo: NonNullable<EstadoQuizz['final']>['motivo'], ctx: Contexto): EstadoQuizz {
  const final = { puntos, titulo: titulo(puntos), motivo }
  return { ...e, fase: 'fin', final, campeones: anotarCampeon(e.campeones, { nombre: e.concursante, puntos, titulo: final.titulo, cuando: ctx.ahora }) }
}

export const quizz = definirJuego<EstadoQuizz, AccionQuizz>({
  id: 'quizz',
  nombre: 'Quizz',
  descripcion: 'Preguntas sin opciones: el presentador decide si vale. Fallar no elimina.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), campeones: e.campeones, rondas: rondasDe(e), sonidos: e.sonidos ?? inicial().sonidos }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'empezar': {
        const concursante = limpiarConcursante(a.concursante)
        if (!concursante || (e.fase !== 'preparar' && e.fase !== 'fin')) return e
        return nuevaPregunta({ ...inicial(), campeones: e.campeones, evento: e.evento, rondas: rondasDe(e), sonidos: e.sonidos ?? inicial().sonidos, concursante, ronda: 1 }, ctx)
      }
      case 'mostrar':
        return e.fase === 'pregunta' && e.p && !e.mostrada ? { ...e, mostrada: true } : e
      case 'verRespuesta':
        return e.p && e.fase !== 'fin' && e.verRespuesta !== !!a.ver ? { ...e, verRespuesta: !!a.ver } : e
      case 'resolver': {
        if (e.fase !== 'pregunta' || !e.p) return e
        const acierto = !!a.acierto
        return {
          ...e, fase: 'resuelta', acierto, mostrada: true, fallos: e.fallos + (acierto ? 0 : 1),
          evento: { tipo: acierto ? 'bien' : 'mal', n: (e.evento?.n ?? 0) + 1 },
        }
      }
      case 'siguiente': {
        if (e.fase !== 'resuelta') return e
        if (!e.acierto) return nuevaPregunta(e, ctx)
        const rondas = rondasDe(e)
        if (e.ronda >= rondas.length) return acabar(e, puntosDe(rondas.length, rondas), 'completo', ctx)
        return nuevaPregunta({ ...e, ronda: e.ronda + 1 }, ctx)
      }
      case 'saltar':
        // Pregunta mal escrita o que nadie entiende: otra de la misma ronda, sin contar fallo.
        return e.fase === 'pregunta' ? nuevaPregunta(e, ctx) : e
      case 'plantarse': {
        if (e.fase !== 'pregunta' && e.fase !== 'resuelta') return e
        const superadas = e.fase === 'resuelta' && e.acierto ? e.ronda : e.ronda - 1
        return acabar(e, puntosDe(superadas, rondasDe(e)), 'plantado', ctx)
      }
      case 'terminar':
        return e.fase === 'preparar' ? e : { ...inicial(), campeones: e.campeones, evento: e.evento, rondas: rondasDe(e), sonidos: e.sonidos ?? inicial().sonidos }
      case 'verCampeones':
        return e.verCampeones !== !!a.ver ? { ...e, verCampeones: !!a.ver } : e
      case 'quitarCampeon': {
        const i = Number(a.i)
        return i >= 0 && i < e.campeones.length ? { ...e, campeones: e.campeones.filter((_, k) => k !== i) } : e
      }
      case 'ajustes': {
        const rondas = a.rondas && (e.fase === 'preparar' || e.fase === 'fin') ? limpiarRondas(a.rondas) : rondasDe(e)
        const s0 = e.sonidos ?? inicial().sonidos
        const limpiar = (v: unknown, def: string) => (typeof v === 'string' ? v.trim().slice(0, 500) : def)
        return { ...e, rondas, sonidos: { bien: limpiar(a.sonidos?.bien, s0.bien), mal: limpiar(a.sonidos?.mal, s0.mal) } }
      }
      default:
        return e
    }
  },
  efectos(antes, despues) {
    const ef: Efecto[] = []
    if (despues.p && despues.p.id !== antes.p?.id) ef.push({ t: 'usadas', ids: [despues.p.id] })
    return ef
  },
  control: (e, ctx): VistaQuizzControl => {
    const libres = [0, 0, 0, 0, 0]
    for (const p of ctx.preguntas.quizz) if (!ctx.preguntas.usadas.has(p.id) && !e.salidas.includes(p.id)) libres[p.dificultad - 1]++
    return { ...e, libres }
  },
  publica: (e): VistaQuizzPublica => ({
    fase: e.fase,
    concursante: e.concursante,
    ronda: e.ronda,
    pregunta: e.p && e.mostrada && e.fase !== 'fin' ? { texto: e.p.pregunta, categoria: e.p.categoria } : null,
    respuesta: e.p && e.verRespuesta && e.fase !== 'fin' ? e.p.respuesta : null,
    info: e.p && e.verRespuesta && e.fase === 'resuelta' ? e.p.info : null,
    acierto: e.fase === 'resuelta' ? e.acierto : null,
    final: e.final,
    campeones: e.verCampeones ? e.campeones.slice(0, 10) : null,
    evento: e.evento ? { ...e.evento, sonido: (e.sonidos ?? inicial().sonidos)[e.evento.tipo] || `app:sonidos/${e.evento.tipo}.wav` } : null,
    rondas: rondasDe(e),
    puntos: e.ronda > 1 ? rondasDe(e)[Math.min(e.ronda - 1, rondasDe(e).length) - 1].puntos : 0,
  }),
})

export type VistaQuizzControl = EstadoQuizz & { libres: number[] }
export type VistaQuizzPublica = {
  fase: EstadoQuizz['fase']
  concursante: string
  ronda: number
  pregunta: { texto: string; categoria: string } | null
  respuesta: string | null
  info: Info | null
  acierto: boolean | null
  final: EstadoQuizz['final']
  campeones: Campeon[] | null
  evento: (NonNullable<EstadoQuizz['evento']> & { sonido: string }) | null
  rondas: Peldano[]
  puntos: number
}
