import { datosEnCap, limpiarSpoilers, type Spoilers } from '../../shared/spoilers'
import { limpiarPerfil, limpiarPrimeraVez, type Perfil, type PrimeraVez } from '../../shared/perfil'
/**
 * Motor de juego: guarda el estado de todos los juegos y aplica las acciones. Es la única fuente de verdad;
 * las pantallas solo reciben vistas. No sabe nada de red ni de Electron.
 */
import type { MensajeChat } from '../../shared/chat'
import type { Datos } from '../../shared/datos'
import type { Contexto, Efecto, ModuloJuego } from '../../shared/juego'
import { BANCO_VACIO, type Banco } from '../../shared/preguntas'
import { cajasDe, ELEMENTOS, limpiarCaja, limpiarDiseno, limpiarTema, TEMA_DEFECTO, type Diseno } from '../../shared/diseno'
import type { AccionSistema, Sistema, VistaControl, VistaPublica } from '../../shared/protocolo'
import { CATALOGO } from '../../shared/juegos'
import { limpiarNombre, MAX_JUGADORES, nombreLibre, nuevoCodigo, type EstadoSala, type VistaJugador } from '../../shared/sala'

export type EstadoApp = {
  juego: string | null
  juegos: Record<string, unknown>
  sala: EstadoSala
  diseno: Diseno
  perfil: Perfil
  primeraVez: PrimeraVez
  spoilers: Spoilers
  /** Para escuchar o ver en OBS un sonido o animación desde el panel. */
  prueba?: { src: string; n: number } | null
}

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
    // La sala se recuerda (mismo código y jugadores), pero al abrir la app nadie está conectado.
    const s = g.sala
    const sala: EstadoSala = {
      abierta: !!s?.abierta,
      codigo: typeof s?.codigo === 'string' && s.codigo.length === 4 ? s.codigo : nuevoCodigo(o.azar),
      jugadores: Array.isArray(s?.jugadores) ? s!.jugadores.slice(0, MAX_JUGADORES).map((j) => ({ ...j, conectado: false })) : [],
    }
    this.estado = { ...this.leer(g), sala }
  }

  private leer(g: Partial<EstadoApp>): Omit<EstadoApp, 'sala'> {
    const juegos: Record<string, unknown> = {}
    for (const [id, e] of Object.entries(g.juegos ?? {})) if (this.modulos.has(id)) juegos[id] = e
    const juego = g.juego && this.modulos.has(g.juego) ? g.juego : null
    return { juego, juegos, diseno: limpiarDiseno(g.diseno), perfil: limpiarPerfil(g.perfil), primeraVez: limpiarPrimeraVez(g.primeraVez), spoilers: limpiarSpoilers(g.spoilers), prueba: null }
  }

  private memo: { d: Datos; cap: number; r: Datos } | null = null
  /** Los datos que ven los juegos: los completos o, en modo sin spoilers, los de ese capítulo. */
  datosVisibles(): Datos {
    const d = this.o.datos()
    const s = this.estado.spoilers
    if (!s.activo) return d
    if (this.memo?.d !== d || this.memo.cap !== s.cap) this.memo = { d, cap: s.cap, r: datosEnCap(d, s.cap) }
    return this.memo.r
  }

  /** Recupera juegos y diseño de una copia de seguridad (la sala de ahora se queda como está). */
  restaurar(g: Partial<EstadoApp>) {
    this.estado = { ...this.leer({ ...g, juego: null }), sala: this.estado.sala }
    this.avisar()
  }

  private ctx(): Contexto {
    return { datos: this.datosVisibles(), ahora: (this.o.ahora ?? Date.now)(), azar: this.o.azar ?? Math.random, sala: this.estado.sala, preguntas: this.o.preguntas?.() ?? BANCO_VACIO }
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
    if ((m.efectos || m.historial) && this.o.efectos) {
      let ef: Efecto[] = []
      try {
        ef = m.efectos?.(antes, despues, ctx) ?? []
        const h = m.historial?.(antes, despues, ctx)
        if (h) ef = [...ef, { t: 'historial', titulo: h.titulo, ...(h.detalle ? { detalle: h.detalle } : {}) }]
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
    this.reloj = setTimeout(() => {
      // Si el juego cambia su estado al vencer el tiempo, se guarda como cualquier otro cambio.
      if (m.vencer && this.estado.juego === id) {
        const c = this.ctx()
        const antes = this.estadoDe(id!)
        let despues: unknown = antes
        try {
          despues = m.vencer(antes, c)
        } catch (err) {
          console.error(`[motor] ${id} falló al vencer el tiempo:`, err)
        }
        if (despues !== antes) return this.poner(id!, antes, despues, c)
      }
      this.avisar()
    }, Math.max(0, cuando - ctx.ahora) + 30)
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
      case 'perfil': {
        const perfil = limpiarPerfil(a.perfil, this.estado.perfil)
        // El color del perfil es también el acento de OBS, si se pide.
        const diseno = a.colorObs && perfil.color !== this.estado.diseno.tema.acento ? { ...this.estado.diseno, tema: limpiarTema({ acento: perfil.color }, this.estado.diseno.tema) } : this.estado.diseno
        this.estado = { ...this.estado, perfil, diseno }
        this.avisar()
        return true
      }
      case 'spoilers': {
        const s = limpiarSpoilers(a.spoilers, this.estado.spoilers)
        if (s.activo === this.estado.spoilers.activo && s.cap === this.estado.spoilers.cap) return false
        this.estado = { ...this.estado, spoilers: s }
        this.avisar()
        return true
      }
      case 'primeraVez':
        this.estado = { ...this.estado, primeraVez: limpiarPrimeraVez({ ...this.estado.primeraVez, ...(a.hecho ?? {}) }) }
        this.avisar()
        return true
      case 'disenoTema':
        this.ponerDiseno({ ...this.estado.diseno, tema: a.base ? limpiarTema(a.tema, TEMA_DEFECTO) : limpiarTema(a.tema, this.estado.diseno.tema) })
        return true
      case 'disenoCaja': {
        if (!ELEMENTOS[a.juego]?.some((e) => e.id === a.id)) return false
        const d = this.estado.diseno
        const actual = d.juegos[a.juego] ?? {}
        this.ponerDiseno({ ...d, juegos: { ...d.juegos, [a.juego]: { ...actual, [a.id]: { ...actual[a.id], ...limpiarCaja(a.caja) } } } })
        return true
      }
      case 'disenoReiniciar': {
        const d = this.estado.diseno
        if (!a.juego) this.ponerDiseno({ ...d, tema: TEMA_DEFECTO })
        else {
          const juegos = { ...d.juegos }
          if (a.id && juegos[a.juego]) {
            const { [a.id]: _fuera, ...resto } = juegos[a.juego]
            juegos[a.juego] = resto
          } else delete juegos[a.juego]
          this.ponerDiseno({ ...d, juegos })
        }
        return true
      }
      case 'probarMedio': {
        const src = String(a.src ?? '').slice(0, 500)
        if (!src) return false
        this.estado = { ...this.estado, prueba: { src, n: (this.estado.prueba?.n ?? 0) + 1 } }
        this.avisar()
        return true
      }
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

  private ponerDiseno(diseno: Diseno) {
    this.estado = { ...this.estado, diseno }
    this.avisar()
  }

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
      perfil: this.estado.perfil,
      privada: m?.jugador ? m.jugador.vista(this.estadoDe(juego!), id, this.ctx()) : null,
    }
  }

  vistaControl(sistema: Sistema): VistaControl {
    const ctx = this.ctx()
    const control: Record<string, unknown> = {}
    for (const [id, e] of Object.entries(this.estado.juegos)) control[id] = this.modulos.get(id)!.control(e, ctx)
    return { rol: 'control', ahora: ctx.ahora, juego: this.estado.juego, juegos: CATALOGO, control, sistema, sala: this.estado.sala, diseno: this.estado.diseno, perfil: this.estado.perfil, primeraVez: this.estado.primeraVez, spoilers: this.estado.spoilers }
  }

  vistaPublica(): VistaPublica {
    const id = this.estado.juego
    const ctx = this.ctx()
    const d = this.estado.diseno
    const diseno = { tema: d.tema, cajas: id ? cajasDe(d, id) : {} }
    const prueba = this.estado.prueba ?? null
    if (!id) return { rol: 'publica', ahora: ctx.ahora, juego: null, publica: null, diseno, prueba }
    return { rol: 'publica', ahora: ctx.ahora, juego: id, publica: this.modulos.get(id)!.publica(this.estadoDe(id), ctx), diseno, prueba }
  }
}
