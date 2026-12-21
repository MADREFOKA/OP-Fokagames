/** Buscador local sobre datos.json: personajes (con alias), barcos, islas y arcos. */
import type { Datos } from './datos'
import { normalizar } from './texto'

export type TipoFicha = 'personaje' | 'barco' | 'isla' | 'arco'
export type Resultado = { tipo: TipoFicha; id: number; nombre: string; detalle: string; imagen: string | null }

type Entrada = Resultado & { claves: string[]; peso: number }

export function crearIndice(d: Datos): Entrada[] {
  const sagas = new Map(d.sagas.map((s) => [s.id, s.nombre]))
  const e: Entrada[] = []
  for (const p of d.personajes)
    e.push({
      tipo: 'personaje', id: p.id, nombre: p.nombre, imagen: p.imagen,
      detalle: p.afiliaciones[0] ?? p.debutArco ?? '',
      claves: [p.nombre, ...p.alias].map(normalizar), peso: p.dificultad,
    })
  for (const b of d.barcos)
    e.push({ tipo: 'barco', id: b.id, nombre: b.nombre, imagen: b.imagen ?? b.jollyRoger, detalle: b.afiliacion ?? b.tipo ?? '', claves: [normalizar(b.nombre)], peso: 3 })
  for (const i of d.islas)
    e.push({ tipo: 'isla', id: i.id, nombre: i.nombre, imagen: i.imagen, detalle: i.mar ?? '', claves: [normalizar(i.nombre)], peso: 3 })
  for (const a of d.arcos)
    e.push({ tipo: 'arco', id: a.id, nombre: a.nombre, imagen: a.imagen, detalle: sagas.get(a.sagaId) ?? '', claves: [normalizar(a.nombre)], peso: 2 })
  return e
}

/** Empieza por > alguna palabra empieza por > contiene. A igualdad, los más conocidos primero. */
export function buscar(indice: Entrada[], texto: string, opciones: { tipos?: TipoFicha[]; max?: number } = {}): Resultado[] {
  const q = normalizar(texto)
  if (!q) return []
  const max = opciones.max ?? 20
  const puntos = (c: string) => (c.startsWith(q) ? 0 : c.includes(' ' + q) ? 1 : c.includes(q) ? 2 : -1)
  const hits: { r: Entrada; s: number }[] = []
  for (const r of indice) {
    if (opciones.tipos && !opciones.tipos.includes(r.tipo)) continue
    let mejor = -1
    for (const c of r.claves) {
      const s = puntos(c)
      if (s >= 0 && (mejor < 0 || s < mejor)) mejor = s
    }
    if (mejor >= 0) hits.push({ r, s: mejor * 10 + r.peso })
  }
  hits.sort((a, b) => a.s - b.s || a.r.nombre.localeCompare(b.r.nombre, 'es'))
  return hits.slice(0, max).map(({ r: { claves: _c, peso: _p, ...res } }) => res)
}
