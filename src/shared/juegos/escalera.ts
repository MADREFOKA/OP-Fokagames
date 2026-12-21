/** La escalera de 15 rondas del Yonkoncurso y del Quizz (puntos, dificultad, seguros y títulos). */

export type Peldano = { ronda: number; dificultad: number; puntos: number; seguro: boolean }

export const RONDAS: Peldano[] = [
  [1, 100], [1, 200], [2, 350], [2, 500], [2, 750, true],
  [3, 1000], [3, 1500], [3, 2000], [4, 3000], [4, 5000, true],
  [4, 7500], [4, 10000], [5, 15000], [5, 20000], [5, 30000, true],
].map(([dificultad, puntos, seguro], i) => ({ ronda: i + 1, dificultad: dificultad as number, puntos: puntos as number, seguro: !!seguro }))

export const ULTIMA = RONDAS.length

/** Limpia una escalera editada en el panel: de 1 a 30 rondas, dificultad 1–5, puntos crecientes no obligatorios. */
export function limpiarRondas(r: unknown): Peldano[] {
  if (!Array.isArray(r) || !r.length) return RONDAS
  return r.slice(0, 30).map((x, i) => {
    const o = (x ?? {}) as Partial<Peldano>
    const d = Math.min(5, Math.max(1, Math.round(Number(o.dificultad)) || 1))
    const p = Math.min(1e9, Math.max(0, Math.round(Number(o.puntos)) || 0))
    return { ronda: i + 1, dificultad: d, puntos: p, seguro: !!o.seguro }
  })
}

const TITULOS: [number, string][] = [
  [30000, 'Rey de los Piratas'],
  [20000, 'Yonko'],
  [15000, 'Almirante'],
  [10000, 'Siete Guerreros del Mar'],
  [7500, 'Supernova'],
  [5000, 'Capitán Pirata'],
  [3000, 'Primera Espada'],
  [2000, 'Oficial Pirata'],
  [1500, 'Marinero Veterano'],
  [1000, 'Tripulante'],
  [750, 'Grumete'],
  [0, 'Polizón'],
]

export const titulo = (puntos: number) => TITULOS.find(([min]) => puntos >= min)![1]

/** Puntos ganados al superar la ronda `r` (0 si ninguna). */
export const puntosDe = (r: number, rondas: Peldano[] = RONDAS) => (r >= 1 ? rondas[Math.min(r, rondas.length) - 1].puntos : 0)

/** Puntos asegurados si se falla en la ronda `r`: los del último seguro superado. */
export const seguroAntesDe = (r: number, rondas: Peldano[] = RONDAS) => {
  let p = 0
  for (const x of rondas) if (x.ronda < r && x.seguro) p = x.puntos
  return p
}

export type Campeon = { nombre: string; puntos: number; titulo: string; cuando: number }

export const anotarCampeon = (lista: Campeon[], c: Campeon) =>
  [...lista, c].sort((a, b) => b.puntos - a.puntos || a.cuando - b.cuando).slice(0, 50)

export const limpiarConcursante = (n: unknown) => String(n ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30)
