/** Qué apunta cada juego en el historial al terminar una partida (sin tocar los módulos). */
import type { ModuloJuego } from '../juego'
import type { EstadoYonko } from './yonkoncurso'
import type { EstadoQuizz } from './quizz'
import { clasificacion, type EstadoPasa } from './pasapalabra'
import type { EstadoDbf } from './dbf'
import type { EstadoImpostor } from './impostor'
import type { EstadoAdivina } from './adivina'

type Hist<E> = (antes: E, despues: E) => { titulo: string; detalle?: string } | null

const concurso: Hist<EstadoYonko | EstadoQuizz> = (a, d) =>
  d.fase === 'fin' && a.fase !== 'fin' && d.final
    ? { titulo: `${d.concursante}: ${d.final.puntos} pts`, detalle: `${d.final.titulo} · ${({ completo: 'completo', fallo: 'falla', rendido: 'se rinde', plantado: 'se planta' } as Record<string, string>)[d.final.motivo] ?? d.final.motivo}` }
    : null

const pasapalabra: Hist<EstadoPasa> = (a, d) => {
  if (d.fase !== 'fin' || a.fase === 'fin' || !d.concursantes.length) return null
  const cs = clasificacion(
    d.concursantes.map((c) => ({ nombre: c.nombre, aciertos: c.letras.filter((l) => l.estado === 'acierto').length, fallos: c.letras.filter((l) => l.estado === 'fallo').length })),
  )
  return { titulo: cs.length > 1 ? `Gana ${cs[0].nombre}` : cs[0].nombre, detalle: cs.map((c) => `${c.nombre} ${c.aciertos}✓ ${c.fallos}✗`).join(' · ') }
}

const dbf: Hist<EstadoDbf> = (a, d) => {
  if (d.fase !== 'fin' || a.fase === 'fin') return null
  const [x, y] = d.equipos
  return { titulo: x.puntos === y.puntos ? 'Empate' : `Gana ${x.puntos > y.puntos ? x.nombre : y.nombre}`, detalle: `${x.nombre} ${x.puntos} – ${y.puntos} ${y.nombre}` }
}

const impostor: Hist<EstadoImpostor> = (a, d) =>
  d.ganan && !a.ganan
    ? { titulo: `Ganan los ${d.ganan}`, detalle: `Impostor: ${d.impostores.map((i) => d.jugadores[i]?.nombre).join(' y ')} · ${d.secreto?.nombre ?? ''}` }
    : null

const adivina: Hist<EstadoAdivina> = (a, d) => {
  if (d.fase !== 'fin' || a.fase === 'fin') return null
  const orden = d.jugadores.filter((j) => j.acertado !== null).sort((x, y) => x.acertado! - y.acertado!)
  return { titulo: orden[0] ? `Primero: ${orden[0].nombre}` : 'Sin aciertos', detalle: orden.map((j) => `${j.acertado}º ${j.nombre}`).join(' · ') }
}

const HIST: Record<string, Hist<never>> = { yonkoncurso: concurso, quizz: concurso, pasapalabra, davybackfight: dbf, impostor, adivina } as Record<string, Hist<never>>

export const conHistorial = (m: ModuloJuego): ModuloJuego => (HIST[m.id] && !m.historial ? { ...m, historial: HIST[m.id] as unknown as ModuloJuego['historial'] } : m)
