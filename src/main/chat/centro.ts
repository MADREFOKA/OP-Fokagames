/** Junta Twitch, Kick y el simulador: todos los mensajes salen con el mismo formato hacia el motor. */
import type { AccionChat, InfoChat, MensajeChat } from '../../shared/chat'
import type { Ajustes } from '../nucleo/config'
import type { Cofre } from './cofre'
import { ConectorKick, type OpcionesKick } from './kick'
import { ConectorTwitch, type OpcionesTwitch } from './twitch'

const ULTIMOS = 40

export type OpcionesCentro = {
  ajustes: Ajustes
  cofre: Cofre
  alMensaje: (m: MensajeChat) => void
  alCambiar: () => void
  /** Avisos para el panel (timeout fallido, etc.). */
  alAviso?: (texto: string) => void
  fetchWeb?: typeof fetch
  twitch?: Partial<OpcionesTwitch>
  kick?: Partial<OpcionesKick>
}

export class CentroChat {
  twitch: ConectorTwitch
  kick: ConectorKick
  private ultimos: MensajeChat[] = []

  constructor(private o: OpcionesCentro) {
    this.twitch = new ConectorTwitch({
      clientId: o.ajustes.valor.twitchClientId,
      cofre: o.cofre,
      alMensaje: (m) => this.recibir(m),
      alEstado: () => o.alCambiar(),
      ...o.twitch,
    })
    this.kick = new ConectorKick({ alMensaje: (m) => this.recibir(m), alEstado: () => o.alCambiar(), fetch: o.fetchWeb, ...o.kick })
  }

  /** Al abrir la app: reconecta lo que estaba conectado la última vez. */
  async iniciar() {
    await this.twitch.iniciar()
    const { kickCanal, kickChatroomId } = this.o.ajustes.valor
    if (kickCanal || kickChatroomId) await this.kick.conectar(kickCanal, kickChatroomId || undefined)
  }

  info(): InfoChat {
    return { twitch: this.twitch.estado, kick: this.kick.estado, ultimos: this.ultimos.slice(-30) }
  }

  recibir(m: MensajeChat) {
    if (!m.texto.trim()) return
    this.ultimos.push(m)
    if (this.ultimos.length > ULTIMOS) this.ultimos.splice(0, this.ultimos.length - ULTIMOS)
    this.o.alMensaje(m)
  }

  async accion(a: AccionChat) {
    switch (a.t) {
      case 'twitchConectar':
        return this.twitch.conectar()
      case 'twitchDesconectar':
        return this.twitch.desconectar(!!a.olvidar)
      case 'kickConectar': {
        const canal = String(a.canal ?? '').trim().slice(0, 40)
        const id = Number(a.chatroomId) > 0 ? Math.floor(Number(a.chatroomId)) : 0
        this.o.ajustes.cambiar({ kickCanal: canal, kickChatroomId: id })
        await this.kick.conectar(canal, id || undefined)
        // Si lo encontró solo, se guarda el id para la próxima vez.
        if (!id && this.kick.estado.chatroomId) this.o.ajustes.cambiar({ kickChatroomId: this.kick.estado.chatroomId })
        return
      }
      case 'kickDesconectar':
        this.o.ajustes.cambiar({ kickCanal: '', kickChatroomId: 0 })
        return this.kick.desconectar()
      case 'simular': {
        const usuario = String(a.usuario ?? '').trim().slice(0, 25) || 'espectador'
        const plataforma = a.plataforma === 'kick' ? 'kick' : a.plataforma === 'twitch' ? 'twitch' : 'simulado'
        return this.recibir({
          plataforma, usuarioId: `sim-${usuario.toLowerCase()}`, usuario, texto: String(a.texto ?? '').slice(0, 500),
          mod: !!a.mod, sub: false, streamer: false, cuando: Date.now(),
        })
      }
      case 'timeout': {
        const segundos = Number(a.segundos)
        if (!(segundos > 0)) return
        if (a.plataforma === 'twitch') {
          const error = await this.twitch.timeout(String(a.usuarioId), segundos, a.motivo)
          this.o.alAviso?.(error ?? `Timeout de ${segundos} s a ${a.usuario} en Twitch.`)
        } else if (a.plataforma === 'kick') {
          this.o.alAviso?.(`Haz el timeout a ${a.usuario} a mano en Kick (${segundos} s).`)
        } else this.o.alAviso?.(`(Simulador) timeout de ${segundos} s a ${a.usuario}.`)
        return
      }
      case 'decir':
        if (this.twitch.conectado) await this.twitch.decir(String(a.texto ?? ''))
        return
    }
  }

  cerrar() {
    this.twitch.desconectar(false)
    this.kick.desconectar(false)
  }
}
