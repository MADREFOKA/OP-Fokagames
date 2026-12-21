/** Historial de partidas terminadas (historial.json en la carpeta de la app). */
import { join } from 'node:path'
import type { EntradaHistorial } from '../../shared/protocolo'
import { escribirJson, leerJson } from './config'

export const MAX_HISTORIAL = 500

export class Historial {
  private ruta: string
  entradas: EntradaHistorial[]

  constructor(dir: string) {
    this.ruta = join(dir, 'historial.json')
    const l = leerJson<EntradaHistorial[]>(this.ruta)
    this.entradas = Array.isArray(l) ? l.filter((x) => x && typeof x.titulo === 'string').slice(-MAX_HISTORIAL) : []
  }

  anotar(x: Omit<EntradaHistorial, 'id'>) {
    const id = (this.entradas.at(-1)?.id ?? 0) + 1
    this.entradas = [...this.entradas, { ...x, id }].slice(-MAX_HISTORIAL)
    escribirJson(this.ruta, this.entradas)
  }

  /** Sin id: todo. */
  borrar(id?: number) {
    this.entradas = id === undefined ? [] : this.entradas.filter((x) => x.id !== id)
    escribirJson(this.ruta, this.entradas)
  }

  reemplazar(l: EntradaHistorial[]) {
    this.entradas = l.slice(-MAX_HISTORIAL)
    escribirJson(this.ruta, this.entradas)
  }
}
