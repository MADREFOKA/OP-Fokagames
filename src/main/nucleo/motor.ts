/**
 * Motor de juego: guarda el estado de todos los juegos y aplica las acciones. Es la única fuente de verdad;
 * las pantallas solo reciben vistas. No sabe nada de red ni de Electron.
 */
import type { MensajeChat } from '../../shared/chat'
import type { Datos } from '../../shared/datos'
import type { Contexto, Efecto, ModuloJuego } from '../../shared/juego'
import { BANCO_VACIO, type Banco } from '../../shared/preguntas'
import type { AccionSistema, Sistema, VistaControl, VistaPublica } from '../../shared/protocolo'
import { CATALOGO } from '../../shared/juegos'
import { limpiarNombre, MAX_JUGADORES, nombreLibre, nuevoCodigo, type EstadoSala, type VistaJugador } from '../../shared/sala'

export type EstadoApp = { juego: string | null; juegos: Record<string, unknown>; sala: EstadoSala }

export type OpcionesMotor = {
  modulos: ModuloJuego[]
  datos: () => Datos
  guardado?: Partial<EstadoApp> | null
  azar?: () => number
  ahora?: () => number
  preguntas?: () => Banco
  /** Lo que piden los juegos hacer fuera (preguntas usadas, timeouts…). */
  efectos?: (juego: string, efectos: Efecto[]) => void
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
    // La sala se recuerda (mismo código y jugadores), pero al abrir la app nadie está conectado.
    const s = g.sala
    const sala: EstadoSala = {
      abierta: !!s?.abierta,
      codigo: typeof s?.codigo === 'string' && s.codigo.length === 4 ? s.codigo : nuevoCodigo(o.azar),
      jugadores: Array.isArray(s?.jugadores) ? s!.jugadores.slice(0, MAX_JUGADORES).map((j) => ({ ...j, conectado: false })) : [],
    }
    this.estado = { juego, juegos, sala }
  }

  private ctx(): Contexto {
    return { datos: this.o.datos(), ahora: (this.o.ahora ?? Date.now)(), azar: this.o.azar ?? Math.random, sala: this.estado.sala, preguntas: this.o.preguntas?.() ?? BANCO_VACIO }
  }

  private estadoDe(id: string) {
    const m = this.modulos.get(id)!
    if (!(id in this.estado.juegos)) this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [id]: m.inicial() } }
    return this.estado.juegos[id]
  }

  /** Guarda el estado nuevo de un juego, pide sus efectos y avisa. */
  private poner(id: string, antes: unknown, despues: unknown, ctx: Contexto) {
    this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [id]: despues } }
    const m = this.modulos.get(id)!
    if (m.efectos && this.o.efectos) {
      let ef: Efecto[] = []
      try {
        ef = m.efectos(antes, despues, ctx)
      } catch (err) {
        console.error(`[motor] ${id} falló al calcular efectos:`, err)
      }
      if (ef.length) this.o.efectos(id, ef)
    }
    this.avisar()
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
    const ctx = this.ctx()
    try {
      despues = mod.chat(antes, m, ctx)
    } catch (err) {
      console.error(`[motor] ${id} falló con un mensaje del chat:`, err)
      return false
    }
    if (despues === antes) return false
    this.poner(id, antes, despues, ctx)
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
    const ctx = this.ctx()
    try {
      despues = m.aplicar(antes, a, ctx)
    } catch (err) {
      console.error(`[motor] ${juego} falló con la acción ${a.t}:`, err)
      return false
    }
    if (despues === antes) return false
    this.poner(juego, antes, despues, ctx)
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
        const actual = this.estado.juegos[a.id]
        const nuevo = m.reiniciar && actual !== undefined ? m.reiniciar(actual) : m.inicial()
        this.estado = { ...this.estado, juegos: { ...this.estado.juegos, [a.id]: nuevo } }
        this.avisar()
        return true
      }
      case 'salaAbrir':
        this.abrirSala(!!a.abierta)
        return true
      case 'salaNueva':
        this.abrirSala(this.estado.sala.abierta, true)
        this.o.sistema?.(a)
        return true
      case 'salaEchar':
        if (!this.esJugador(String(a.id))) return false
        this.echarJugador(String(a.id))
        this.o.sistema?.(a) // la app cierra su conexión
        return true
      default:
        this.o.sistema?.(a)
        return false
    }
  }

  /** Para cambios de fuera del motor (datos nuevos, pantallas conectadas…). */
  refrescar() {
    this.avisar()
  }

  // ── Sala de móviles ───────────────────────────────────────────────────────────────────────────────────────────

  private ponerSala(sala: EstadoSala) {
    this.estado = { ...this.estado, sala }
    this.avisar()
  }

  abrirSala(abierta: boolean, codigoNuevo = false) {
    const s = this.estado.sala
    this.ponerSala({ ...s, abierta, codigo: codigoNuevo ? nuevoCodigo(this.o.azar) : s.codigo, jugadores: codigoNuevo ? [] : s.jugadores })
  }

  /** Un móvil entra (o vuelve). Devuelve el motivo si no puede. */
  entrarJugador(id: string, nombre: string): 'ok' | 'cerrada' | 'llena' {
    const s = this.estado.sala
    if (!s.abierta) return 'cerrada'
    const limpio = limpiarNombre(nombre) || 'Jugador'
    const i = s.jugadores.findIndex((j) => j.id === id)
    if (i < 0 && s.jugadores.length >= MAX_JUGADORES) return 'llena'
    const jugador = { id, nombre: nombreLibre(s.jugadores, limpio, id), conectado: true }
    const jugadores = i < 0 ? [...s.jugadores, jugador] : s.jugadores.map((j, k) => (k === i ? jugador : j))
    this.ponerSala({ ...s, jugadores })
    return 'ok'
  }

  salirJugador(id: string) {
    const s = this.estado.sala
    if (!s.jugadores.some((j) => j.id === id && j.conectado)) return
    this.ponerSala({ ...s, jugadores: s.jugadores.map((j) => (j.id === id ? { ...j, conectado: false } : j)) })
  }

  echarJugador(id: string) {
    const s = this.estado.sala
    this.ponerSala({ ...s, jugadores: s.jugadores.filter((j) => j.id !== id) })
  }

  esJugador = (id: string) => this.estado.sala.jugadores.some((j) => j.id === id)

  /** Algo que toca un jugador en su móvil: lo recibe el juego activo. */
  aplicarJugador(id: string, a: unknown): boolean {
    const juego = this.estado.juego
    const m = juego ? this.modulos.get(juego) : undefined
    if (!juego || !m?.jugador || !this.esJugador(id)) return false
    const antes = this.estadoDe(juego)
    let despues: unknown
    const ctx = this.ctx()
    try {
      despues = m.jugador.aplicar(antes, id, a, ctx)
    } catch (err) {
      console.error(`[motor] ${juego} falló con una acción de jugador:`, err)
      return false
    }
    if (despues === antes) return false
    this.poner(juego, antes, despues, ctx)
    return true
  }

  vistaJugador(id: string): VistaJugador | null {
    const yo = this.estado.sala.jugadores.find((j) => j.id === id)
    if (!yo) return null
    const juego = this.estado.juego
    const m = juego ? this.modulos.get(juego) : undefined
    return {
      codigo: this.estado.sala.codigo,
      yo: { id: yo.id, nombre: yo.nombre },
      juego,
      nombreJuego: m?.nombre ?? null,
      privada: m?.jugador ? m.jugador.vista(this.estadoDe(juego!), id, this.ctx()) : null,
    }
  }

  vistaControl(sistema: Sistema): VistaControl {
    const ctx = this.ctx()
    const control: Record<string, unknown> = {}
    for (const [id, e] of Object.entries(this.estado.juegos)) control[id] = this.modulos.get(id)!.control(e, ctx)
    return { rol: 'control', ahora: ctx.ahora, juego: this.estado.juego, juegos: CATALOGO, control, sistema, sala: this.estado.sala }
  }

  vistaPublica(): VistaPublica {
    const id = this.estado.juego
    const ctx = this.ctx()
    if (!id) return { rol: 'publica', ahora: ctx.ahora, juego: null, publica: null }
    return { rol: 'publica', ahora: ctx.ahora, juego: id, publica: this.modulos.get(id)!.publica(this.estadoDe(id), ctx) }
  }
}
