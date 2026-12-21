/**
 * Banco de preguntas: se lee de CSV (los mismos que usaba el Fokagames antiguo) y vive en la carpeta
 * Documentos/OP-Fokagames/Preguntas del presentador. Nunca va al repositorio.
 */
import { normalizar } from './texto'

export type Info = { texto: string; imagen: string; video: string }

export type PreguntaYonko = {
  id: string
  pregunta: string
  opciones: [string, string, string, string]
  /** 0 = A … 3 = D */
  correcta: number
  dificultad: number
  categoria: string
  info: Info
}

export type PreguntaQuizz = { id: string; pregunta: string; respuesta: string; dificultad: number; categoria: string; info: Info }

export type PreguntaRosco = { id: string; letra: string; pregunta: string; respuesta: string; contiene: boolean }

/** Davy Back Fight: una pregunta de un arco, con pista y/o cuatro opciones para los comodines. */
export type PreguntaDbf = {
  id: string
  saga: string
  arco: string
  pregunta: string
  respuesta: string
  pista: string
  /** Vacío si la pregunta no tiene opciones. */
  opciones: string[]
  /** Índice de la buena en `opciones` (-1 si no hay opciones). */
  correcta: number
  dificultad: number
  info: string
}

export type TipoBanco = 'yonkoncurso' | 'quizz' | 'pasapalabra' | 'dbf'

export type ArchivoBanco = { nombre: string; tipo: TipoBanco | null; preguntas: number; errores: string[] }

export type InfoBanco = {
  carpeta: string
  archivos: ArchivoBanco[]
  /** Preguntas por dificultad (1–5) y cuántas quedan sin usar. */
  yonkoncurso: { total: number[]; libres: number[] }
  quizz: { total: number[]; libres: number[] }
  /** Roscos: preguntas por archivo (cada archivo es un rosco). */
  pasapalabra: { nombre: string; preguntas: number }[]
  dbf: { total: number; libres: number; sinArco: number }
}

export type Banco = {
  yonkoncurso: PreguntaYonko[]
  quizz: PreguntaQuizz[]
  roscos: { nombre: string; preguntas: PreguntaRosco[] }[]
  dbf: PreguntaDbf[]
  usadas: ReadonlySet<string>
}

export const BANCO_VACIO: Banco = { yonkoncurso: [], quizz: [], roscos: [], dbf: [], usadas: new Set() }

/** CSV con comillas, saltos de línea dentro de comillas, BOM y separador «,» o «;» (Excel en español). */
export function leerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '')
  const primera = t.slice(0, t.indexOf('\n') >>> 0)
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ','
  const filas: string[][] = []
  let fila: string[] = []
  let campo = ''
  let comillas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (comillas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          campo += '"'
          i++
        } else comillas = false
      } else campo += c
    } else if (c === '"' && campo === '') comillas = true
    else if (c === sep) {
      fila.push(campo)
      campo = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      fila.push(campo)
      campo = ''
      if (fila.some((x) => x.trim())) filas.push(fila)
      fila = []
    } else campo += c
  }
  fila.push(campo)
  if (fila.some((x) => x.trim())) filas.push(fila)
  return filas
}

/** Id estable a partir del texto de la pregunta: así «usadas» sobrevive a reordenar o reimportar el CSV. */
export function idPregunta(tipo: string, ...partes: string[]) {
  let h = 2166136261
  for (const c of `${tipo}|${partes.map((p) => normalizar(p)).join('|')}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return `${tipo[0]}${(h >>> 0).toString(36)}`
}

const LETRAS = ['A', 'B', 'C', 'D']
const dificultad = (x: string | undefined) => Math.min(5, Math.max(1, Math.round(Number(x)) || 1))

export type Leido =
  | { tipo: 'yonkoncurso'; preguntas: PreguntaYonko[]; errores: string[] }
  | { tipo: 'quizz'; preguntas: PreguntaQuizz[]; errores: string[] }
  | { tipo: 'pasapalabra'; preguntas: PreguntaRosco[]; errores: string[] }
  | { tipo: 'dbf'; preguntas: PreguntaDbf[]; errores: string[] }
  | { tipo: null; preguntas: []; errores: string[] }

/** Reconoce el tipo por las columnas y convierte las filas. Las filas malas se saltan y se cuentan. */
export function leerBanco(texto: string): Leido {
  const filas = leerCsv(texto)
  if (!filas.length) return { tipo: null, preguntas: [], errores: ['El archivo está vacío.'] }
  const cab = filas[0].map((c) => normalizar(c).replace(/\s+/g, '_'))
  const col = (n: string) => cab.indexOf(n)
  const errores: string[] = []
  const filasDatos = filas.slice(1)
  const fallo = (i: number, motivo: string) => errores.length < 20 && errores.push(`Fila ${i + 2}: ${motivo}`)
  const info = (f: string[]): Info => ({
    texto: (f[col('info_texto')] ?? '').trim(),
    imagen: (f[col('info_imagen')] ?? '').trim(),
    video: (f[col('info_video')] ?? '').trim(),
  })

  if (col('respuesta_a') >= 0 && col('pregunta') >= 0) {
    const preguntas: PreguntaYonko[] = []
    const vistos = new Set<string>()
    filasDatos.forEach((f, i) => {
      const pregunta = (f[col('pregunta')] ?? '').trim()
      const opciones = ['a', 'b', 'c', 'd'].map((l) => (f[col(`respuesta_${l}`)] ?? '').trim()) as PreguntaYonko['opciones']
      const correcta = LETRAS.indexOf((f[col('correcta')] ?? '').trim().toUpperCase())
      if (!pregunta) return void fallo(i, 'sin pregunta')
      if (opciones.some((o) => !o)) return void fallo(i, 'le falta alguna respuesta')
      if (correcta < 0) return void fallo(i, 'la correcta tiene que ser A, B, C o D')
      const id = idPregunta('yonkoncurso', pregunta, opciones[correcta])
      if (vistos.has(id)) return void fallo(i, 'repetida')
      vistos.add(id)
      preguntas.push({ id, pregunta, opciones, correcta, dificultad: dificultad(f[col('dificultad')]), categoria: (f[col('categoria')] ?? '').trim(), info: info(f) })
    })
    return { tipo: 'yonkoncurso', preguntas, errores }
  }
  // Davy Back Fight: lleva la columna «arco» (las del Fokagames antiguo: saga, arco, pista, opcion_a…d, info).
  if (col('arco') >= 0 && col('pregunta') >= 0 && col('respuesta') >= 0) {
    const preguntas: PreguntaDbf[] = []
    const vistos = new Set<string>()
    filasDatos.forEach((f, i) => {
      const c = (n: string) => (col(n) >= 0 ? (f[col(n)] ?? '').trim() : '')
      const pregunta = c('pregunta')
      const respuesta = c('respuesta')
      if (!pregunta || !respuesta) return void fallo(i, 'faltan pregunta o respuesta')
      const ops = ['a', 'b', 'c', 'd'].map((l) => c(`opcion_${l}`))
      let opciones: string[] = []
      let correcta = -1
      if (ops.some(Boolean)) {
        if (ops.some((o) => !o)) fallo(i, 'tiene opciones a medias: se usa sin opciones')
        else {
          // La buena: la letra de «correcta» o, si no está, la opción que coincide con la respuesta.
          correcta = LETRAS.indexOf(c('correcta').toUpperCase())
          if (correcta < 0) correcta = ops.findIndex((o) => normalizar(o) === normalizar(respuesta))
          if (correcta < 0) fallo(i, 'ninguna opción coincide con la respuesta: se usa sin opciones')
          else opciones = ops
        }
      }
      const id = idPregunta('dbf', c('arco'), pregunta, respuesta)
      if (vistos.has(id)) return void fallo(i, 'repetida')
      vistos.add(id)
      preguntas.push({ id, saga: c('saga'), arco: c('arco'), pregunta, respuesta, pista: c('pista'), opciones, correcta, dificultad: dificultad(c('dificultad')), info: c('info') || c('info_texto') })
    })
    return { tipo: 'dbf', preguntas, errores }
  }
  if (col('letra') >= 0 && col('pregunta') >= 0 && col('respuesta') >= 0) {
    const preguntas: PreguntaRosco[] = []
    filasDatos.forEach((f, i) => {
      const bruta = (f[col('letra')] ?? '').trim().toUpperCase().slice(0, 1)
      const letra = bruta === 'Ñ' ? 'Ñ' : bruta.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      const pregunta = (f[col('pregunta')] ?? '').trim()
      const respuesta = (f[col('respuesta')] ?? '').trim()
      if (!/^[A-ZÑ]$/.test(letra) || !pregunta || !respuesta) return void fallo(i, 'faltan letra, pregunta o respuesta')
      // La Ñ se normaliza a N: se marca aparte para que no choque con la N.
      preguntas.push({ id: idPregunta('pasapalabra', letra === 'Ñ' ? 'enye' : letra, pregunta), letra, pregunta, respuesta, contiene: /^contiene/i.test(pregunta) })
    })
    return { tipo: 'pasapalabra', preguntas, errores }
  }
  if (col('pregunta') >= 0 && col('respuesta') >= 0) {
    const preguntas: PreguntaQuizz[] = []
    const vistos = new Set<string>()
    filasDatos.forEach((f, i) => {
      const pregunta = (f[col('pregunta')] ?? '').trim()
      const respuesta = (f[col('respuesta')] ?? '').trim()
      if (!pregunta || !respuesta) return void fallo(i, 'faltan pregunta o respuesta')
      const id = idPregunta('quizz', pregunta, respuesta)
      if (vistos.has(id)) return void fallo(i, 'repetida')
      vistos.add(id)
      preguntas.push({ id, pregunta, respuesta, dificultad: dificultad(f[col('dificultad')]), categoria: (f[col('categoria')] ?? '').trim(), info: info(f) })
    })
    return { tipo: 'quizz', preguntas, errores }
  }
  return {
    tipo: null,
    preguntas: [],
    errores: ['No reconozco las columnas. Yonkoncurso: pregunta, respuesta_a…d, correcta, dificultad. Quizz: pregunta, respuesta, dificultad. Pasapalabra: Letra, Pregunta, Respuesta. Davy Back Fight: saga, arco, pregunta, respuesta, pista, opcion_a…d.'],
  }
}

/**
 * Elige una pregunta de esa dificultad: primero las nunca usadas; si no quedan, las ya usadas (y lo dice).
 * `evitar` son las que ya han salido en esta partida (esas nunca se repiten si hay otra).
 */
export function elegirPregunta<P extends { id: string; dificultad: number }>(
  lista: P[],
  d: number,
  usadas: ReadonlySet<string>,
  evitar: string[],
  azar: () => number,
): { p: P; repetida: boolean } | null {
  const fuera = new Set(evitar)
  // Si no hay de esa dificultad, la más cercana (primero por arriba).
  const orden = [d, d + 1, d - 1, d + 2, d - 2, d + 3, d - 3, d + 4, d - 4].filter((x) => x >= 1 && x <= 5)
  for (const dd of orden) {
    const de = lista.filter((p) => p.dificultad === dd && !fuera.has(p.id))
    if (!de.length) continue
    const libres = de.filter((p) => !usadas.has(p.id))
    const pool = libres.length ? libres : de
    return { p: pool[Math.floor(azar() * pool.length)], repetida: !libres.length }
  }
  return null
}

export const contarPorDificultad = (lista: { id: string; dificultad: number }[], usadas: ReadonlySet<string>) => {
  const total = [0, 0, 0, 0, 0]
  const libres = [0, 0, 0, 0, 0]
  for (const p of lista) {
    total[p.dificultad - 1]++
    if (!usadas.has(p.id)) libres[p.dificultad - 1]++
  }
  return { total, libres }
}
