/**
 * Kick: lee el chat por el WebSocket de Pusher que usa la propia web de kick.com (no es la API oficial, pero no
 * necesita cuenta; la oficial recibe el chat por webhooks y exige una URL pública, que un PC de casa no tiene).
 *
 * - Busca el chatroom a partir del nombre del canal (si Cloudflare bloquea la búsqueda, se puede poner a mano).
 * - Ping periódico y reconexión con espera creciente.
 * - Los timeouts en Kick se hacen a mano de momento.
 */
import WebSocket from 'ws'
import type { EstadoConexion, MensajeChat } from '../../shared/chat'

export const PUSHER_KICK = 'wss://ws-us2.pusher.com/app/32cbd69e4b950bf97679?protocol=7&client=js&version=8.4.0&flash=false'

export type OpcionesKick = {
  alMensaje: (m: MensajeChat) => void
  alEstado: (e: EstadoConexion & { chatroomId?: number }) => void
  /** fetch para buscar el chatroom (en Electron, el de Chromium, que pasa mejor Cloudflare). */
  fetch?: typeof fetch
  urlPusher?: string
  urlApi?: string
  esperaBaseMs?: number
}

/** Los emotes de Kick llegan como «[emote:123:nombre]»: se deja solo el nombre. */
export const limpiarEmotes = (t: string) => t.replace(/\[emote:\d+:([^\]]*)\]/g, '$1')

export class ConectorKick {
  estado: EstadoConexion & { chatroomId?: number } = { estado: 'desconectado' }
  private ws: WebSocket | null = null
  private vivo = false
  private fallos = 0
  private canal = ''
  private chatroomId = 0
  private ping: ReturnType<typeof setInterval> | undefined
  private sinPong: ReturnType<typeof setTimeout> | undefined
  private espera: ReturnType<typeof setTimeout> | undefined

  constructor(private o: OpcionesKick) {}

  private poner(e: EstadoConexion) {
    this.estado = { ...e, ...(this.chatroomId ? { chatroomId: this.chatroomId } : {}) }
    this.o.alEstado(this.estado)
  }

  /** Busca el id del chatroom con el nombre del canal. */
  async buscarChatroom(canal: string): Promise<number | null> {
    const base = this.o.urlApi ?? 'https://kick.com/api/v2/channels'
    try {
      const r = await (this.o.fetch ?? fetch)(`${base}/${encodeURIComponent(canal)}`, { headers: { Accept: 'application/json' } })
      if (!r.ok) return null
      const j = (await r.json()) as { chatroom?: { id?: number } }
      return typeof j.chatroom?.id === 'number' ? j.chatroom.id : null
    } catch {
      return null
    }
  }

  async conectar(canal: string, chatroomId?: number) {
    this.desconectar(false)
    this.canal = canal.trim().replace(/^@/, '').toLowerCase()
    if (!this.canal && !chatroomId) return this.poner({ estado: 'desconectado', error: 'Escribe el nombre del canal de Kick.' })
    this.vivo = true
    this.poner({ estado: 'conectando', canal: this.canal })
    this.chatroomId = chatroomId && chatroomId > 0 ? chatroomId : 0
    if (!this.chatroomId) {
      const id = await this.buscarChatroom(this.canal)
      if (!this.vivo) return
      if (!id) {
        this.vivo = false
        return this.poner({
          estado: 'desconectado',
          error: 'No he podido encontrar el chat de ese canal (puede que Kick lo bloquee). Pon el «Chatroom ID» a mano.',
        })
      }
      this.chatroomId = id
    }
    this.abrir()
  }

  desconectar(avisar = true) {
    this.vivo = false
    clearInterval(this.ping)
    clearTimeout(this.sinPong)
    clearTimeout(this.espera)
    this.ws?.removeAllListeners()
    this.ws?.close()
    this.ws = null
    if (avisar) this.poner({ estado: 'desconectado' })
  }

  private enviar(o: object) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(o))
  }

  private abrir() {
    const ws = new WebSocket(this.o.urlPusher ?? PUSHER_KICK)
    this.ws = ws
    ws.on('message', (raw) => {
      let m: { event?: string; data?: unknown; channel?: string }
      try {
        m = JSON.parse(String(raw))
      } catch {
        return
      }
      const datos = () => (typeof m.data === 'string' ? JSON.parse(m.data) : m.data) as any
      switch (m.event) {
        case 'pusher:connection_established': {
          const segundos = Number(datos()?.activity_timeout) || 120
          this.enviar({ event: 'pusher:subscribe', data: { auth: '', channel: `chatrooms.${this.chatroomId}.v2` } })
          clearInterval(this.ping)
          // Ping antes de que Pusher dé la conexión por inactiva; si no contesta en 30 s, se reabre.
          this.ping = setInterval(() => {
            this.enviar({ event: 'pusher:ping', data: {} })
            clearTimeout(this.sinPong)
            this.sinPong = setTimeout(() => ws.terminate(), 30_000)
          }, Math.max(5, Math.min(segundos, 60)) * 1000)
          break
        }
        case 'pusher_internal:subscription_succeeded':
          this.fallos = 0
          this.poner({ estado: 'conectado', canal: this.canal || `chatroom ${this.chatroomId}` })
          break
        case 'pusher:pong':
          clearTimeout(this.sinPong)
          break
        case 'pusher:ping':
          this.enviar({ event: 'pusher:pong', data: {} })
          break
        case 'pusher:error': {
          const code = Number(datos()?.code)
          // 4000–4099: error de la app (clave de Pusher cambiada): no sirve reintentar sin más.
          if (code >= 4000 && code < 4100) {
            this.desconectar(false)
            this.poner({ estado: 'desconectado', error: `Kick ha cambiado la conexión del chat (error ${code}). Hay que actualizar la app.` })
          }
          break
        }
        case 'App\\Events\\ChatMessageEvent': {
          const d = datos()
          if (d?.sender) this.recibir(d)
          break
        }
      }
    })
    ws.on('close', () => {
      clearInterval(this.ping)
      clearTimeout(this.sinPong)
      if (this.ws !== ws || !this.vivo) return
      this.programarReintento()
    })
    ws.on('error', () => ws.terminate())
  }

  private programarReintento() {
    clearTimeout(this.espera)
    const base = this.o.esperaBaseMs ?? 1000
    const ms = Math.min(30 * base, base * 2 ** this.fallos++)
    this.poner({ estado: 'reconectando', canal: this.canal })
    this.espera = setTimeout(() => this.vivo && this.abrir(), ms)
  }

  private recibir(d: { content?: string; sender: { id: number | string; username?: string; slug?: string; identity?: { badges?: { type: string }[] } } }) {
    const tipos = new Set((d.sender.identity?.badges ?? []).map((b) => b.type))
    const nombre = d.sender.username ?? d.sender.slug ?? 'alguien'
    this.o.alMensaje({
      plataforma: 'kick',
      usuarioId: String(d.sender.id),
      usuario: nombre,
      texto: limpiarEmotes(String(d.content ?? '')),
      mod: tipos.has('moderator') || tipos.has('broadcaster'),
      sub: tipos.has('subscriber') || tipos.has('og') || tipos.has('founder'),
      streamer: tipos.has('broadcaster') || (d.sender.slug ?? nombre).toLowerCase() === this.canal,
      cuando: Date.now(),
    })
  }
}
