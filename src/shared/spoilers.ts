/**
 * Modo sin spoilers: los datos de OPBD tal y como se conocen en el capítulo que elija el presentador.
 * Se aplica en el núcleo, antes de que los vean los juegos, así que vale para todo (azar, buscador, pistas,
 * recompensas, OBS y móviles). Es estricto: si no se sabe en qué capítulo se conoce algo, no se enseña.
 *
 * - Personajes: solo los que han aparecido hasta ese capítulo.
 * - Recompensa: la última que tenía en ese capítulo (sin dato de capítulo, ninguna).
 * - Afiliaciones: las que tenía en ese capítulo (entrada ≤ cap y sin haber salido).
 * - Frutas: las que se conocen (sin capítulo = desde que aparece). Una «modificación» (Gomu Gomu → Nika)
 *   solo cuenta si todavía no se conoce la otra.
 * - Haki y alias: solo los que tienen capítulo y ya se conocen.
 * - Estado: «Fallecido» solo si ha muerto hasta ese capítulo.
 * - Arcos, sagas, islas, barcos y frutas: solo los que han salido.
 */
import type { Datos, Personaje } from './datos'

export type Spoilers = { activo: boolean; cap: number }
export const SPOILERS_DEFECTO: Spoilers = { activo: false, cap: 1 }
export const MAX_CAP = 2000

export function limpiarSpoilers(x: unknown, base: Spoilers = SPOILERS_DEFECTO): Spoilers {
  const p = (x && typeof x === 'object' ? x : {}) as Partial<Spoilers>
  const cap = p.cap !== undefined ? Math.round(Number(p.cap)) : base.cap
  return { activo: p.activo !== undefined ? p.activo === true : base.activo, cap: cap >= 1 && cap <= MAX_CAP ? cap : base.cap }
}

const hasta = (c: number | null | undefined, cap: number) => c !== null && c !== undefined && c <= cap

export function personajeEnCap(p: Personaje, cap: number): Personaje {
  const h = p.hist
  // Recompensa: la última conocida en ese capítulo.
  const rec = h.recompensas.filter(([c]) => c <= cap).sort((a, b) => a[0] - b[0]).at(-1)?.[1] ?? null
  // Frutas: sin capítulo, se sabe desde que aparece.
  const frutasSabidas = h.frutas.filter((f) => f.d === null || f.d <= cap)
  const frutas = frutasSabidas.some((f) => !f.m) ? frutasSabidas.filter((f) => !f.m) : frutasSabidas
  const muerto = hasta(h.muerteCap, cap)
  const afiliaciones = h.afiliaciones
    .filter((a) => (a.d === null || a.d <= cap) && !(a.h !== null && a.h <= cap))
    // Miembro hasta su muerte: deja de contar si ya ha muerto en ese capítulo.
    .filter((a) => a.a || (a.f && !muerto) || (a.h !== null && a.h > cap))
    .map((a) => a.n)
  const estado = muerto ? 'Fallecido' : p.estado === 'Fallecido' ? (h.muerteCap === null ? 'Desconocido' : 'Vivo') : p.estado
  return {
    ...p,
    recompensa: rec,
    frutas: [...new Set(frutas.map((f) => f.n))].sort(),
    frutaTipos: [...new Set(frutas.map((f) => f.t))],
    haki: h.haki.filter(([, c]) => hasta(c, cap)).map(([n]) => n),
    afiliaciones: [...new Set(afiliaciones)],
    alias: h.alias.filter(([, c]) => hasta(c, cap)).map(([n]) => n),
    estado,
    hist: { ...h, recompensas: h.recompensas.filter(([c]) => c <= cap), muerteCap: muerto ? h.muerteCap : null },
  }
}

export function datosEnCap(d: Datos, cap: number): Datos {
  const personajes = d.personajes.filter((p) => hasta(p.debutCap, cap)).map((p) => personajeEnCap(p, cap))
  const ids = new Set(personajes.map((p) => p.id))
  const arcos = d.arcos.filter((a) => hasta(a.capInicio, cap)).map((a) => (a.capFin && a.capFin > cap ? { ...a, capFin: cap } : a))
  const sagas = d.sagas.filter((s) => arcos.some((a) => a.sagaId === s.id))
  return {
    ...d,
    personajes,
    arcos,
    sagas,
    islas: d.islas.filter((i) => hasta(i.debutCap, cap)),
    barcos: d.barcos.filter((b) => hasta(b.debutCap, cap)).map((b) => (b.capitanId !== null && !ids.has(b.capitanId) ? { ...b, capitanId: null, capitan: null } : b)),
    // Las armas no llevan capítulo: en modo sin spoilers no salen.
    armas: [],
    frutas: d.frutas.filter((f) => f.desde === null || f.desde <= cap).map((f) => ({ ...f, usuarios: f.usuarios.filter((u) => ids.has(u)) })),
  }
}

/** Arcos para elegir «hasta el final de…» (de los datos completos). */
export const arcosParaElegir = (d: Datos) =>
  d.arcos.filter((a) => a.capFin).sort((a, b) => (a.capInicio ?? 0) - (b.capInicio ?? 0)).map((a) => ({ nombre: a.nombre, capFin: a.capFin! }))
