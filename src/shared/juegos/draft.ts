/**
 * Draft de tripulación: cada invitado elige personajes por turnos para montar su tripulación (un personaje por
 * puesto). Nadie puede repetir personaje. Con «serpiente», el orden se invierte en cada vuelta (1-2-3, 3-2-1…).
 * Al final el chat vota la mejor tripulación (!1, !2…).
 */
import type { MensajeChat } from '../chat'
import { definirJuego } from '../juego'
import { abiertaAhora, cerrar, nuevaVotacion, recuento, votar, type Votacion } from '../herramientas/votacion'

export const PUESTOS_DRAFT = ['Capitán', 'Espadachín', 'Navegante', 'Tirador', 'Cocinero', 'Médico', 'Arqueólogo', 'Carpintero', 'Músico', 'Timonel']
export const MAX_EQUIPOS = 6

export type Fichaje = { nombre: string; imagen: string | null }
export type EquipoDraft = { nombre: string; fichajes: (Fichaje | null)[] }

export type EstadoDraft = {
  fase: 'preparar' | 'draft' | 'votar' | 'fin'
  equipos: EquipoDraft[]
  puestos: string[]
  serpiente: boolean
  /** Turno global: cuántas elecciones se han hecho. */
  turno: number
  /** Última elección, para enseñarla en grande en OBS. */
  ultimo: { equipo: number; puesto: number; fichaje: Fichaje; n: number } | null
  /** Para deshacer. */
  historia: { equipo: number; puesto: number; turno: number }[]
  votacion: Votacion | null
  ganador: number | null
}

export type AccionDraft =
  | { t: 'configurar'; equipos: string[]; puestos: string[]; serpiente: boolean }
  | { t: 'empezar' }
  | { t: 'elegir'; puesto: number; fichaje: Fichaje }
  | { t: 'deshacer' }
  | { t: 'votar'; segundos?: number | null }
  | { t: 'cerrarVoto' }
  | { t: 'ganador'; i: number | null }
  | { t: 'preparar' }

const texto = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '')

/** ¿A qué equipo le toca en la elección número `turno`? */
export function equipoDelTurno(turno: number, n: number, serpiente: boolean) {
  if (n <= 0) return 0
  const vuelta = Math.floor(turno / n)
  const i = turno % n
  return serpiente && vuelta % 2 === 1 ? n - 1 - i : i
}

const total = (e: EstadoDraft) => e.equipos.length * e.puestos.length
const usado = (e: EstadoDraft, nombre: string) => e.equipos.some((q) => q.fichajes.some((f) => f?.nombre.toLowerCase() === nombre.toLowerCase()))

const inicial = (): EstadoDraft => ({
  fase: 'preparar',
  equipos: [
    { nombre: 'Invitado 1', fichajes: [] },
    { nombre: 'Invitado 2', fichajes: [] },
  ],
  puestos: PUESTOS_DRAFT.slice(0, 6),
  serpiente: true,
  turno: 0,
  ultimo: null,
  historia: [],
  votacion: null,
  ganador: null,
})

/** El turno salta a un equipo al que le queden puestos libres. */
function siguienteTurno(e: EstadoDraft, desde: number) {
  for (let t = desde; t < desde + total(e) * 2; t++) {
    const q = e.equipos[equipoDelTurno(t, e.equipos.length, e.serpiente)]
    if (q.fichajes.some((f) => f === null)) return t
  }
  return desde
}

export const draft = definirJuego<EstadoDraft, AccionDraft>({
  id: 'draft',
  nombre: 'Draft de tripulación',
  descripcion: 'Cada invitado ficha personajes por turnos para su tripulación; el chat vota la mejor.',
  inicial,
  reiniciar: (e) => ({ ...inicial(), equipos: e.equipos.map((q) => ({ nombre: q.nombre, fichajes: [] })), puestos: e.puestos, serpiente: e.serpiente }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'configurar': {
        if (e.fase !== 'preparar') return e
        const equipos = (Array.isArray(a.equipos) ? a.equipos : []).map((n) => texto(n, 30)).filter(Boolean).slice(0, MAX_EQUIPOS)
        const puestos = (Array.isArray(a.puestos) ? a.puestos : []).map((n) => texto(n, 30)).filter(Boolean).slice(0, 15)
        if (equipos.length < 2 || !puestos.length) return e
        return { ...e, equipos: equipos.map((nombre) => ({ nombre, fichajes: [] })), puestos, serpiente: !!a.serpiente }
      }
      case 'empezar':
        if (e.fase !== 'preparar' && e.fase !== 'fin') return e
        return { ...e, fase: 'draft', turno: 0, ultimo: null, historia: [], votacion: null, ganador: null, equipos: e.equipos.map((q) => ({ ...q, fichajes: e.puestos.map(() => null) })) }
      case 'elegir': {
        if (e.fase !== 'draft') return e
        const qi = equipoDelTurno(e.turno, e.equipos.length, e.serpiente)
        const p = Number(a.puesto)
        const nombre = texto(a.fichaje?.nombre, 80)
        const q = e.equipos[qi]
        if (!nombre || !(p >= 0 && p < e.puestos.length) || q.fichajes[p] !== null || usado(e, nombre)) return e
        const fichaje: Fichaje = { nombre, imagen: typeof a.fichaje?.imagen === 'string' ? a.fichaje.imagen.slice(0, 500) : null }
        const equipos = e.equipos.map((x, i) => (i === qi ? { ...x, fichajes: x.fichajes.map((f, j) => (j === p ? fichaje : f)) } : x))
        const hechos = e.historia.length + 1
        const t: EstadoDraft = { ...e, equipos, historia: [...e.historia, { equipo: qi, puesto: p, turno: e.turno }], ultimo: { equipo: qi, puesto: p, fichaje, n: hechos } }
        return hechos >= total(e) ? { ...t, fase: 'votar', votacion: null } : { ...t, turno: siguienteTurno(t, e.turno + 1) }
      }
      case 'deshacer': {
        const h = e.historia.at(-1)
        if (!h || (e.fase !== 'draft' && e.fase !== 'votar') || e.votacion) return e
        const equipos = e.equipos.map((x, i) => (i === h.equipo ? { ...x, fichajes: x.fichajes.map((f, j) => (j === h.puesto ? null : f)) } : x))
        const historia = e.historia.slice(0, -1)
        return { ...e, fase: 'draft', equipos, historia, turno: h.turno, ultimo: null }
      }
      case 'votar':
        if (e.fase !== 'votar' && e.fase !== 'fin') return e
        return { ...e, fase: 'votar', ganador: null, votacion: nuevaVotacion(e.equipos.map((q) => q.nombre), a.segundos ?? null, ctx.ahora) }
      case 'cerrarVoto': {
        if (!e.votacion) return e
        const v = cerrar(e.votacion)
        const r = recuento(v)
        return { ...e, votacion: v, fase: 'fin', ganador: r.ganadoras.length === 1 ? r.ganadoras[0] : null }
      }
      case 'ganador': {
        const i = a.i === null ? null : Number(a.i)
        if (i !== null && !(i >= 0 && i < e.equipos.length)) return e
        return { ...e, fase: 'fin', ganador: i, votacion: e.votacion ? cerrar(e.votacion) : null }
      }
      case 'preparar':
        return { ...inicial(), equipos: e.equipos.map((q) => ({ nombre: q.nombre, fichajes: [] })), puestos: e.puestos, serpiente: e.serpiente }
      default:
        return e
    }
  },
  chat(e, m: MensajeChat, ctx) {
    if (e.fase !== 'votar' || !e.votacion || !abiertaAhora(e.votacion, ctx.ahora)) return e
    const v = votar(e.votacion, m, ctx.ahora)
    return v === e.votacion ? e : { ...e, votacion: v }
  },
  historial: (a, d) =>
    d.fase === 'fin' && a.fase !== 'fin'
      ? { titulo: d.ganador !== null ? `Gana la tripulación de ${d.equipos[d.ganador].nombre}` : 'Empate en la votación', detalle: d.equipos.map((q) => `${q.nombre}: ${q.fichajes.map((f) => f?.nombre).filter(Boolean).join(', ')}`).join(' · ') }
      : null,
  control: (e, ctx) => ({ ...e, turnoDe: e.fase === 'draft' ? equipoDelTurno(e.turno, e.equipos.length, e.serpiente) : null, recuento: e.votacion ? recuento(e.votacion) : null, abierta: !!e.votacion && abiertaAhora(e.votacion, ctx.ahora) }),
  publica: (e, ctx): VistaDraftPublica => ({
    fase: e.fase,
    equipos: e.equipos,
    puestos: e.puestos,
    turnoDe: e.fase === 'draft' ? equipoDelTurno(e.turno, e.equipos.length, e.serpiente) : null,
    ultimo: e.ultimo,
    votos: e.votacion ? recuento(e.votacion).porOpcion : null,
    votoAbierto: !!e.votacion && abiertaAhora(e.votacion, ctx.ahora),
    fin: e.votacion?.fin ?? null,
    ganador: e.ganador,
  }),
  proximoCambio: (e) => (e.votacion?.abierta && e.votacion.fin ? e.votacion.fin : null),
})

export type VistaDraftControl = EstadoDraft & { turnoDe: number | null; recuento: ReturnType<typeof recuento> | null; abierta: boolean }
export type VistaDraftPublica = {
  fase: EstadoDraft['fase']
  equipos: EquipoDraft[]
  puestos: string[]
  turnoDe: number | null
  ultimo: EstadoDraft['ultimo']
  votos: number[] | null
  votoAbierto: boolean
  fin: number | null
  ganador: number | null
}
