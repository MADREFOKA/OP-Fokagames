/**
 * Tops.
 * - Top 8 a ciegas: la app enseña los personajes de uno en uno; los participantes los van ordenando en sus
 *   pizarras sin saber cuál viene después, y luego lo dicen en voz alta. La app no decide ningún orden.
 * - Top libre (el Top Ranking antiguo): un ranking con los puestos que quieras, que se revela puesto a puesto
 *   (normalmente del último al primero), con botón de fallo.
 */
import { definirJuego } from '../juego'

export type ItemTop = { nombre: string; imagen: string | null }
export const MAX_TOP = 20

const limpiarItem = (x: unknown): ItemTop | null => {
  const o = (x ?? {}) as Partial<ItemTop>
  const nombre = String(o.nombre ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!nombre) return null
  const imagen = typeof o.imagen === 'string' && o.imagen.trim() ? o.imagen.trim().slice(0, 1000) : null
  return { nombre, imagen }
}
const limpiarTitulo = (t: unknown) => String(t ?? '').replace(/[<>]/g, '').trim().slice(0, 80)

// ── Top 8 a ciegas ─────────────────────────────────────────────────────────────────────────────────────────────

export type EstadoTop8 = {
  titulo: string
  lista: ItemTop[]
  /** Cuántos han salido ya (en el orden de la lista). */
  salidos: number
  /** Enseñar en grande el último que ha salido. */
  verActual: boolean
  /** Enseñar la tira con los que ya han salido. */
  verSalidos: boolean
}

export type AccionTop8 =
  | { t: 'titulo'; titulo: string }
  | { t: 'lista'; lista: ItemTop[] }
  | { t: 'anadir'; item: ItemTop }
  | { t: 'quitar'; i: number }
  | { t: 'mover'; i: number; a: number }
  | { t: 'siguiente' }
  | { t: 'anterior' }
  | { t: 'verActual'; ver: boolean }
  | { t: 'verSalidos'; ver: boolean }
  | { t: 'reiniciar' }

export type VistaTop8Publica = {
  titulo: string
  total: number
  actual: (ItemTop & { n: number }) | null
  salidos: ItemTop[] | null
}

export const top8 = definirJuego<EstadoTop8, AccionTop8>({
  id: 'top8',
  nombre: 'Top 8',
  descripcion: 'Personajes de uno en uno para ordenar a ciegas en la pizarra.',
  inicial: () => ({ titulo: '', lista: [], salidos: 0, verActual: true, verSalidos: true }),
  reiniciar: (e) => ({ ...e, salidos: 0 }),
  aplicar(e, a) {
    switch (a.t) {
      case 'titulo': {
        const titulo = limpiarTitulo(a.titulo)
        return titulo === e.titulo ? e : { ...e, titulo }
      }
      case 'lista': {
        const lista = (Array.isArray(a.lista) ? a.lista : []).map(limpiarItem).filter((x): x is ItemTop => !!x).slice(0, MAX_TOP)
        return { ...e, lista, salidos: 0 }
      }
      case 'anadir': {
        const item = limpiarItem(a.item)
        if (!item || e.lista.length >= MAX_TOP) return e
        return { ...e, lista: [...e.lista, item] }
      }
      case 'quitar': {
        const i = Number(a.i)
        if (!(i >= 0 && i < e.lista.length) || i < e.salidos) return e // lo que ya ha salido no se toca
        return { ...e, lista: e.lista.filter((_, k) => k !== i) }
      }
      case 'mover': {
        const i = Number(a.i)
        const j = Number(a.a)
        if (!(i >= 0 && i < e.lista.length && j >= 0 && j < e.lista.length) || i === j || Math.min(i, j) < e.salidos) return e
        const lista = [...e.lista]
        const [x] = lista.splice(i, 1)
        lista.splice(j, 0, x)
        return { ...e, lista }
      }
      case 'siguiente':
        return e.salidos < e.lista.length ? { ...e, salidos: e.salidos + 1, verActual: true } : e
      case 'anterior':
        return e.salidos > 0 ? { ...e, salidos: e.salidos - 1 } : e
      case 'verActual':
        return e.verActual === !!a.ver ? e : { ...e, verActual: !!a.ver }
      case 'verSalidos':
        return e.verSalidos === !!a.ver ? e : { ...e, verSalidos: !!a.ver }
      case 'reiniciar':
        return e.salidos ? { ...e, salidos: 0 } : e
      default:
        return e
    }
  },
  control: (e) => e,
  publica: (e): VistaTop8Publica => ({
    titulo: e.titulo,
    total: e.lista.length,
    actual: e.verActual && e.salidos > 0 ? { ...e.lista[e.salidos - 1], n: e.salidos } : null,
    salidos: e.verSalidos && e.salidos > 0 ? e.lista.slice(0, e.salidos) : null,
  }),
})

// ── Top libre ──────────────────────────────────────────────────────────────────────────────────────────────────

export type Puesto = ItemTop & { visible: boolean }
export type EstadoTopLibre = { titulo: string; puestos: Puesto[]; visible: boolean; fallos: number }

export type AccionTopLibre =
  | { t: 'titulo'; titulo: string }
  | { t: 'puestos'; n: number }
  | { t: 'poner'; i: number; item: ItemTop | null }
  | { t: 'revelar'; i: number; ver: boolean }
  | { t: 'siguiente' }
  | { t: 'todos'; ver: boolean }
  | { t: 'fallo' }
  | { t: 'ver'; ver: boolean }
  | { t: 'limpiar' }

export type VistaTopLibrePublica = {
  titulo: string
  /** Los ocultos van sin nombre ni imagen: en OBS no se puede ver lo que falta. */
  puestos: { n: number; nombre: string | null; imagen: string | null }[] | null
  fallo: { n: number; sonido: string } | null
}

const vacio = (): Puesto => ({ nombre: '', imagen: null, visible: false })

export const topLibre = definirJuego<EstadoTopLibre, AccionTopLibre>({
  id: 'toplibre',
  nombre: 'Top libre',
  descripcion: 'Un ranking con los puestos que quieras, revelado puesto a puesto.',
  inicial: () => ({ titulo: '', puestos: Array.from({ length: 8 }, vacio), visible: true, fallos: 0 }),
  reiniciar: (e) => ({ ...e, puestos: e.puestos.map(() => vacio()), fallos: 0 }),
  aplicar(e, a) {
    switch (a.t) {
      case 'titulo': {
        const titulo = limpiarTitulo(a.titulo)
        return titulo === e.titulo ? e : { ...e, titulo }
      }
      case 'puestos': {
        const n = Math.min(MAX_TOP, Math.max(1, Math.round(Number(a.n)) || 1))
        if (n === e.puestos.length) return e
        return { ...e, puestos: Array.from({ length: n }, (_, i) => e.puestos[i] ?? vacio()) }
      }
      case 'poner': {
        const i = Number(a.i)
        if (!(i >= 0 && i < e.puestos.length)) return e
        const item = a.item ? limpiarItem(a.item) : null
        return { ...e, puestos: e.puestos.map((p, k) => (k === i ? (item ? { ...item, visible: p.visible } : vacio()) : p)) }
      }
      case 'revelar': {
        const i = Number(a.i)
        if (!(i >= 0 && i < e.puestos.length) || e.puestos[i].visible === !!a.ver) return e
        return { ...e, visible: true, puestos: e.puestos.map((p, k) => (k === i ? { ...p, visible: !!a.ver } : p)) }
      }
      case 'siguiente': {
        // Del último puesto al primero.
        for (let i = e.puestos.length - 1; i >= 0; i--)
          if (!e.puestos[i].visible) return { ...e, visible: true, puestos: e.puestos.map((p, k) => (k === i ? { ...p, visible: true } : p)) }
        return e
      }
      case 'todos':
        return { ...e, visible: true, puestos: e.puestos.map((p) => ({ ...p, visible: !!a.ver })) }
      case 'fallo':
        return { ...e, fallos: e.fallos + 1 }
      case 'ver':
        return e.visible === !!a.ver ? e : { ...e, visible: !!a.ver }
      case 'limpiar':
        return { ...e, puestos: e.puestos.map(() => vacio()), fallos: 0 }
      default:
        return e
    }
  },
  control: (e) => e,
  publica: (e): VistaTopLibrePublica => ({
    titulo: e.titulo,
    puestos: e.visible ? e.puestos.map((p, i) => ({ n: i + 1, nombre: p.visible ? p.nombre || '—' : null, imagen: p.visible ? p.imagen : null })) : null,
    fallo: e.fallos ? { n: e.fallos, sonido: 'app:sonidos/mal.ogg' } : null,
  }),
})
