/**
 * Conexiones de los móviles (por PeerJS a través del puente, o por WebSocket en la red local) y envío de la
 * vista de cada jugador. El estado de la sala está en el motor; esto solo mueve mensajes.
 */
import type { AlPuente, DelPuente, MensajeAJugador, MensajeJugador, OpcionesPeer } from '../../shared/sala'
import type { Motor } from './motor'

type Conexion = { via: 'lan' | 'peer'; enviar: (m: MensajeAJugador) => void; cerrar: () => void; ultimo?: string }

export type EstadoPuente = { estado: 'apagado' | 'abriendo' | 'abierto' | 'error'; error?: string }

export class RedSala {
  private conexiones = new Map<string, Conexion>()
  private alPuente: ((m: AlPuente) => void) | null = null
  private ultimaSala = ''
  puente: EstadoPuente = { estado: 'apagado' }

  constructor(private motor: Motor, private peer: () => OpcionesPeer | null, private alCambiar: () => void) {}

  // ── Entradas ────────────────────────────────────────────────────────────────────────────────────────────────

  hola(id: string, nombre: string, c: Conexion) {
    const r = this.motor.entrarJugador(id, nombre)
    if (r !== 'ok') {
      c.enviar({ t: 'rechazado', motivo: r })
      c.cerrar()
      return
    }
    // Si ya estaba (otra pestaña, o volvió por otro camino), la conexión vieja se cierra.
    const vieja = this.conexiones.get(id)
    // (Por PeerJS lo hace el propio puente, que tiene una conexión por jugador.)
    if (vieja && !(vieja.via === 'peer' && c.via === 'peer')) vieja.cerrar()
    this.conexiones.set(id, c)
    this.difundir()
  }

  mensaje(id: string, m: MensajeJugador) {
    if (m?.t === 'jugar' && this.conexiones.has(id)) this.motor.aplicarJugador(id, m.a)
  }

  fuera(id: string, via: 'lan' | 'peer', enviar?: (m: MensajeAJugador) => void) {
    const c = this.conexiones.get(id)
    if (!c || c.via !== via || (enviar && c.enviar !== enviar)) return
    this.conexiones.delete(id)
    this.motor.salirJugador(id)
  }

  echar(id: string) {
    const c = this.conexiones.get(id)
    if (!c) return
    c.enviar({ t: 'rechazado', motivo: 'echado' })
    c.cerrar()
    this.conexiones.delete(id)
  }

  // ── Puente PeerJS ───────────────────────────────────────────────────────────────────────────────────────────

  puenteConectado(enviar: (m: AlPuente) => void) {
    this.alPuente = enviar
    this.ultimaSala = ''
    this.sincronizarPuente()
  }

  puenteMensaje(m: DelPuente) {
    switch (m?.t) {
      case 'deJugador':
        if (m.m?.t === 'hola') {
          const id = String(m.id)
          this.hola(id, String(m.m.nombre ?? ''), {
            via: 'peer',
            enviar: (x) => this.alPuente?.({ t: 'aJugador', id, m: x }),
            cerrar: () => this.alPuente?.({ t: 'cerrarJugador', id }),
          })
        } else this.mensaje(String(m.id), m.m)
        return
      case 'fueraJugador':
        return this.fuera(String(m.id), 'peer')
      case 'estadoPuente':
        this.puente = { estado: m.estado === 'abierto' ? 'abierto' : 'error', ...(m.error ? { error: String(m.error).slice(0, 200) } : {}) }
        this.alCambiar()
        return
    }
  }

  puenteFuera() {
    this.alPuente = null
    this.puente = { estado: this.motor.estado.sala.abierta ? 'error' : 'apagado', ...(this.motor.estado.sala.abierta ? { error: 'Se ha cerrado la conexión para móviles a distancia.' } : {}) }
    for (const [id, c] of this.conexiones) if (c.via === 'peer') this.fuera(id, 'peer')
    this.alCambiar()
  }

  /** Abre o cierra la sala en PeerJS cuando cambia (abierta / código). */
  private sincronizarPuente() {
    const s = this.motor.estado.sala
    const clave = s.abierta ? s.codigo : ''
    if (clave === this.ultimaSala || !this.alPuente) return
    this.ultimaSala = clave
    this.puente = clave ? { estado: 'abriendo' } : { estado: 'apagado' }
    this.alPuente({ t: 'sala', codigo: clave || null, peer: this.peer() })
  }

  // ── Salida ──────────────────────────────────────────────────────────────────────────────────────────────────

  /** Tras cada cambio: puente al día y a cada móvil su vista (solo si ha cambiado). */
  difundir() {
    this.sincronizarPuente()
    const s = this.motor.estado.sala
    for (const [id, c] of this.conexiones) {
      if (!s.abierta) {
        c.enviar({ t: 'rechazado', motivo: 'cerrada' })
        c.cerrar()
        this.conexiones.delete(id)
        continue
      }
      const v = this.motor.vistaJugador(id)
      if (!v) {
        // Lo han echado desde el panel.
        this.echar(id)
        continue
      }
      const texto = JSON.stringify(v)
      if (texto === c.ultimo) continue
      c.ultimo = texto
      c.enviar({ t: 'vista', v })
    }
  }

  cuantos() {
    return this.conexiones.size
  }
}
