/**
 * Motor de juego: guarda el estado de todos los juegos y aplica las acciones. Es la única fuente de verdad;
 * las pantallas solo reciben vistas. No sabe nada de red ni de Electron.
 */
import type { MensajeChat } from '../../shared/chat'
import type { Datos } from '../../shared/datos'
import type { Contexto, ModuloJuego } from '../../shared/juego'
import type { AccionSistema, Sistema, VistaControl, VistaPublica } from '../../shared/protocolo'
import { CATALOGO } from '../../shared/juegos'

export type EstadoApp = { juego: string | null; juegos: Record<string, unknown> }

export type OpcionesMotor = {
  modulos: ModuloJuego[]
  datos: () => Datos
  guardado?: Partial<EstadoApp> | null
  azar?: () => number
  ahora?: () => number
  /** Acciones de sistema que no son del motor (actualizar datos, PIN nuevo…). */
  sistema?: (a: AccionSistema) => void
}

const esAccion = (a: unknown): a is { t: string } =>
  typeof a === 'object' && a !== null && typeof (a as { t?: unknown }).t === 'string'

export class Motor {
  private modulos: Map<string, ModuloJuego>
  private oyentes = new Set<() => void>()
  estado: EstadoApp

  constructor(private o: OpcionesMotor) {
    this.modulos = new Map(o.modulos.map((m) => [m.id, m]))
    const g = o.guardado ?? {}
    const juegos: Record<string, unknown> = {}
    for (const [id, e] of Object.entries(g.juegos ?? {})) if (this.modulos.has(id)) juegos[id] = e
    const juego = g.juego && this.modulos.has(g.juego) ? g.juego : null
    this.estado = { juego, juegos }
  }

  private ctx(): Contexto {
    return { datos: this.o.datos(), ahora: (this.o.ahora ?? Date.now)(), azar: this.o.azar ?? Math.random }
  }

  private estadoDe(id: string) {
    const m = this.modulos.get(id)!
    if (!(id in this.estado.juegos)) this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [id]: m.inicial() } }
    return this.estado.juegos[id]
  }

  alCambiar(f: () => void) {
    this.oyentes.add(f)
    return () => this.oyentes.delete(f)
  }

  private reloj: ReturnType<typeof setTimeout> | undefined

  private avisar() {
    for (const f of this.oyentes) f()
    this.programar()
  }

  /** Si el juego activo tiene una cuenta atrás, avisa a las pantallas justo cuando termina. */
  private programar() {
    clearTimeout(this.reloj)
    const id = this.estado.juego
    const m = id ? this.modulos.get(id) : undefined
    if (!m?.proximoCambio) return
    const ctx = this.ctx()
    const cuando = m.proximoCambio(this.estadoDe(id!), ctx)
    if (cuando === null) return
    this.reloj = setTimeout(() => this.avisar(), Math.max(0, cuando - ctx.ahora) + 30)
  }

  /** Un mensaje del chat: lo recibe el juego activo, si le interesa. */
  chat(m: MensajeChat): boolean {
    const id = this.estado.juego
    const mod = id ? this.modulos.get(id) : undefined
    if (!id || !mod?.chat) return false
    const antes = this.estadoDe(id)
    let despues: unknown
    try {
      despues = mod.chat(antes, m, this.ctx())
    } catch (err) {
      console.error(`[motor] ${id} falló con un mensaje del chat:`, err)
      return false
    }
    if (despues === antes) return false
    this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [id]: despues } }
    this.avisar()
    return true
  }

  parar() {
    clearTimeout(this.reloj)
  }

  /** Aplica una acción. `juego` = null para las de sistema. Devuelve si algo cambió. */
  aplicar(juego: string | null, a: unknown): boolean {
    if (!esAccion(a)) return false
    if (juego === null) return this.aplicarSistema(a as AccionSistema)
    const m = this.modulos.get(juego)
    if (!m) return false
    const antes = this.estadoDe(juego)
    let despues: unknown
    try {
      despues = m.aplicar(antes, a, this.ctx())
    } catch (err) {
      console.error(`[motor] ${juego} falló con la acción ${a.t}:`, err)
      return false
    }
    if (despues === antes) return false
    this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [juego]: despues } }
    this.avisar()
    return true
  }

  private aplicarSistema(a: AccionSistema): boolean {
    switch (a.t) {
      case 'elegirJuego': {
        const id = a.id === null ? null : this.modulos.has(a.id) ? a.id : undefined
        if (id === undefined || id === this.estado.juego) return false
        if (id) this.estadoDe(id)
        this.estado = { ...this.estado, juego: id }
        this.avisar()
        return true
      }
      case 'reiniciarJuego': {
        const m = this.modulos.get(a.id)
        if (!m) return false
        this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [a.id]: m.inicial() } }
        this.avisar()
        return true
      }
      default:
        this.o.sistema?.(a)
        return false
    }
  }

  /** Para cambios de fuera del motor (datos nuevos, pantallas conectadas…). */
  refrescar() {
    this.avisar()
  }

  vistaControl(sistema: Sistema): VistaControl {
    const ctx = this.ctx()
    const control: Record<string, unknown> = {}
    for (const [id, e] of Object.entries(this.estado.juegos)) control[id] = this.modulos.get(id)!.control(e, ctx)
    return { rol: 'control', ahora: ctx.ahora, juego: this.estado.juego, juegos: CATALOGO, control, sistema }
  }

  vistaPublica(): VistaPublica {
    const id = this.estado.juego
    const ctx = this.ctx()
    if (!id) return { rol: 'publica', ahora: ctx.ahora, juego: null, publica: null }
    return { rol: 'publica', ahora: ctx.ahora, juego: id, publica: this.modulos.get(id)!.publica(this.estadoDe(id), ctx) }
  }
}
