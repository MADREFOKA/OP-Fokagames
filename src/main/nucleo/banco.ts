/**
 * Banco de preguntas en disco: los CSV de la carpeta Preguntas (se pueden editar con Excel) y usadas.json.
 * Importar desde el panel solo copia el CSV a esa carpeta y vuelve a leer todo.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import {
  BANCO_VACIO,
  contarPorDificultad,
  leerBanco,
  type ArchivoBanco,
  type Banco,
  type InfoBanco,
  type TipoBanco,
} from '../../shared/preguntas'
import { escribirJson, leerJson } from './config'

/** Nombre de archivo seguro (sin rutas ni caracteres raros), siempre .csv. */
export function nombreSeguro(n: string) {
  const base = basename(n.replace(/\\/g, '/')).replace(/\.csv$/i, '')
  const limpio = base.normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 60)
  return `${limpio || 'preguntas'}.csv`
}

/** «Preguntas pasapalabra - BARBE.csv» → «BARBE». */
export const nombreRosco = (archivo: string) => archivo.replace(/\.csv$/i, '').replace(/^preguntas\s*(de\s*)?pasapalabra\s*[-–_]?\s*/i, '').trim() || archivo

export class BancoPreguntas {
  banco: Banco = BANCO_VACIO
  private archivos: ArchivoBanco[] = []
  private usadas = new Set<string>()
  private rutaUsadas: string

  constructor(readonly carpeta: string) {
    this.rutaUsadas = join(carpeta, 'usadas.json')
  }

  cargar() {
    mkdirSync(this.carpeta, { recursive: true })
    this.usadas = new Set(leerJson<{ ids: string[] }>(this.rutaUsadas)?.ids ?? [])
    const banco: Banco = { yonkoncurso: [], quizz: [], roscos: [], dbf: [], usadas: this.usadas }
    const archivos: ArchivoBanco[] = []
    const ids = { yonkoncurso: new Set<string>(), quizz: new Set<string>(), dbf: new Set<string>() }
    for (const nombre of readdirSync(this.carpeta).filter((n) => /\.csv$/i.test(n)).sort()) {
      let texto: string
      try {
        texto = readFileSync(join(this.carpeta, nombre), 'utf8')
      } catch (e) {
        archivos.push({ nombre, tipo: null, preguntas: 0, errores: [(e as Error).message] })
        continue
      }
      const l = leerBanco(texto)
      archivos.push({ nombre, tipo: l.tipo, preguntas: l.preguntas.length, errores: l.errores })
      // La misma pregunta en dos archivos cuenta una vez.
      if (l.tipo === 'yonkoncurso') for (const p of l.preguntas) !ids.yonkoncurso.has(p.id) && (ids.yonkoncurso.add(p.id), banco.yonkoncurso.push(p))
      else if (l.tipo === 'quizz') for (const p of l.preguntas) !ids.quizz.has(p.id) && (ids.quizz.add(p.id), banco.quizz.push(p))
      else if (l.tipo === 'dbf') for (const p of l.preguntas) !ids.dbf.has(p.id) && (ids.dbf.add(p.id), banco.dbf.push(p))
      else if (l.tipo === 'pasapalabra') banco.roscos.push({ nombre: nombreRosco(nombre), preguntas: l.preguntas })
    }
    this.banco = banco
    this.archivos = archivos
  }

  /** Guarda un CSV subido desde el panel. Si no se reconoce, no se guarda. */
  importar(nombre: string, texto: string): { ok: boolean; archivo: ArchivoBanco } {
    const l = leerBanco(texto)
    const n = nombreSeguro(nombre)
    const archivo: ArchivoBanco = { nombre: n, tipo: l.tipo, preguntas: l.preguntas.length, errores: l.errores }
    if (!l.tipo || !l.preguntas.length) return { ok: false, archivo }
    mkdirSync(this.carpeta, { recursive: true })
    writeFileSync(join(this.carpeta, n), texto.replace(/^\uFEFF/, ''), 'utf8')
    this.cargar()
    return { ok: true, archivo }
  }

  marcarUsadas(ids: string[]) {
    const nuevas = ids.filter((id) => !this.usadas.has(id))
    if (!nuevas.length) return false
    for (const id of nuevas) this.usadas.add(id)
    escribirJson(this.rutaUsadas, { ids: [...this.usadas] })
    return true
  }

  /** Vuelve a dejar como nuevas las de un tipo (o todas). */
  olvidarUsadas(tipo?: TipoBanco) {
    if (!tipo) this.usadas.clear()
    else {
      const de =
        tipo === 'yonkoncurso' ? this.banco.yonkoncurso : tipo === 'quizz' ? this.banco.quizz : tipo === 'dbf' ? this.banco.dbf : this.banco.roscos.flatMap((r) => r.preguntas)
      for (const p of de) this.usadas.delete(p.id)
    }
    escribirJson(this.rutaUsadas, { ids: [...this.usadas] })
  }

  get info(): InfoBanco {
    return {
      carpeta: this.carpeta,
      archivos: this.archivos,
      yonkoncurso: contarPorDificultad(this.banco.yonkoncurso, this.usadas),
      quizz: contarPorDificultad(this.banco.quizz, this.usadas),
      pasapalabra: this.banco.roscos.map((r) => ({ nombre: r.nombre, preguntas: r.preguntas.length })),
      dbf: {
        total: this.banco.dbf.length,
        libres: this.banco.dbf.filter((p) => !this.usadas.has(p.id)).length,
        sinArco: this.banco.dbf.filter((p) => !p.arco).length,
      },
    }
  }

  existe = () => existsSync(this.carpeta)
}
