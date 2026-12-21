/**
 * Twitch: entrar con el «código de dispositivo» (sin secreto en la app), leer el chat por EventSub (WebSocket)
 * y escribir y dar timeouts con la API Helix. Sustituye a tmi.js: los comandos por IRC (/timeout) dejaron de
 * funcionar en 2023.
 *
 * Docs: dev.twitch.tv/docs/authentication/getting-tokens-oauth (Device Code Grant Flow),
 * dev.twitch.tv/docs/eventsub/handling-websocket-events, dev.twitch.tv/docs/api/reference (Ban User, Send Chat Message).
 */
import WebSocket from 'ws'
import type { EstadoConexion, MensajeChat } from '../../shared/chat'
import type { Cofre } from './cofre'

export const SCOPES = ['user:read:chat', 'user:write:chat', 'moderator:manage:banned_users']

export type UrlsTwitch = { id: string; api: string; eventsub: string }
export const URLS_TWITCH: UrlsTwitch = {
  id: 'https://id.twitch.tv/oauth2',
  api: 'https://api.twitch.tv/helix',
  eventsub: 'wss://eventsub.wss.twitch.tv/ws',
}

type Token = { access: string; refresh: string; login: string; userId: string }

export type OpcionesTwitch = {
  clientId: string
  cofre: Cofre
  alMensaje: (m: MensajeChat) => void
  alEstado: (e: EstadoConexion) => void
  urls?: UrlsTwitch
  fetch?: typeof fetch
  /** Para pruebas: acelerar las esperas. */
  esperaBaseMs?: number
}

const formulario = (o: Record<string, string>) => new URLSearchParams(o).toString()

export class ConectorTwitch {
  estado: EstadoConexion = { estado: 'desconectado' }
  private urls: UrlsTwitch
  private f: typeof fetch
  private token: Token | null = null
  private ws: WebSocket | null = null
  private vivo = false
  private fallos = 0
  private perro: ReturnType<typeof setTimeout> | undefined
  private espera: ReturnType<typeof setTimeout> | undefined
  private cancelarLogin: (() => void) | null = null
  private vistos: string[] = []

  constructor(private o: OpcionesTwitch) {
    this.urls = o.urls ?? URLS_TWITCH
    this.f = o.fetch ?? fetch
    const t = o.cofre.leer().twitch as Token | undefined
    if (t?.access && t.refresh) this.token = t
  }

  private poner(e: EstadoConexion) {
    this.estado = e
    this.o.alEstado(e)
  }

  private guardarToken(t: Token | null) {
    this.token = t
    const s = this.o.cofre.leer()
    if (t) s.twitch = t
    else delete s.twitch
    this.o.cofre.guardar(s)
  }

  get conectado() {
    return this.estado.estado === 'conectado'
  }

  /** Al abrir la app: si ya había token, se conecta solo. */
  async iniciar() {
    if (this.token) await this.conectar()
  }

  /** Botón «Conectar Twitch»: con token, conecta; sin token, pide el código. */
  async conectar() {
    if (this.vivo) return
    if (!this.token) return this.login()
    this.vivo = true
    this.poner({ estado: 'conectando', canal: this.token.login })
    const v = await this.validar()
    if (v === 'ok') this.abrirEventSub(this.urls.eventsub)
    else if (v === 'fallo') this.vivo = false
    // 'red': ya hay un reintento programado
  }

  desconectar(olvidar = false) {
    this.vivo = false
    this.cancelarLogin?.()
    clearTimeout(this.perro)
    clearTimeout(this.espera)
    this.ws?.removeAllListeners()
    this.ws?.close()
    this.ws = null
    if (olvidar) this.guardarToken(null)
    this.poner({ estado: 'desconectado' })
  }

  // ── Entrar con código ────────────────────────────────────────────────────────────────────────────────────────

  private async login() {
    this.cancelarLogin?.()
    let r: Response
    try {
      r = await this.f(`${this.urls.id}/device`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formulario({ client_id: this.o.clientId, scopes: SCOPES.join(' ') }),
      })
    } catch (e) {
      return this.poner({ estado: 'desconectado', error: `Sin conexión con Twitch (${(e as Error).message}).` })
    }
    if (!r.ok) return this.poner({ estado: 'desconectado', error: `Twitch no ha dado código (${r.status}). ¿Client ID correcto y app de tipo «Público»?` })
    const d = (await r.json()) as { device_code: string; user_code: string; verification_uri: string; interval: number; expires_in: number }
    const caduca = Date.now() + d.expires_in * 1000
    this.poner({ estado: 'esperando-codigo', codigo: d.user_code, url: d.verification_uri, caduca })

    let intervalo = Math.max(1, d.interval) * 1000
    let parar = false
    let espera: ReturnType<typeof setTimeout>
    this.cancelarLogin = () => {
      parar = true
      clearTimeout(espera)
      this.cancelarLogin = null
    }
    const sondear = async () => {
      if (parar) return
      if (Date.now() > caduca) {
        this.cancelarLogin?.()
        return this.poner({ estado: 'desconectado', error: 'El código ha caducado. Vuelve a pulsar «Conectar».' })
      }
      try {
        const t = await this.f(`${this.urls.id}/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formulario({ client_id: this.o.clientId, scopes: SCOPES.join(' '), device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }),
        })
        const j = (await t.json()) as { access_token?: string; refresh_token?: string; message?: string }
        if (parar) return
        if (t.ok && j.access_token && j.refresh_token) {
          this.cancelarLogin?.()
          this.token = { access: j.access_token, refresh: j.refresh_token, login: '', userId: '' }
          return void this.conectar()
        }
        if (j.message === 'slow_down') intervalo += 1000
        else if (j.message !== 'authorization_pending') {
          this.cancelarLogin?.()
          return this.poner({ estado: 'desconectado', error: `Twitch ha rechazado el acceso (${j.message ?? t.status}).` })
        }
      } catch {
        /* sin red un momento: se vuelve a intentar */
      }
      espera = setTimeout(sondear, intervalo)
    }
    espera = setTimeout(sondear, intervalo)
  }

  // ── Token ────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Comprueba el token (lo renueva si ha caducado) y apunta el usuario. 'red' = sin conexión, se reintenta. */
  private async validar(): Promise<'ok' | 'red' | 'fallo'> {
    for (let intento = 0; intento < 2; intento++) {
      let r: Response
      try {
        r = await this.f(`${this.urls.id}/validate`, { headers: { Authorization: `OAuth ${this.token!.access}` } })
      } catch (e) {
        this.programarReintento(`Sin conexión con Twitch (${(e as Error).message}).`)
        return 'red'
      }
      if (r.ok) {
        const j = (await r.json()) as { login: string; user_id: string; scopes?: string[] }
        const faltan = SCOPES.filter((s) => !(j.scopes ?? SCOPES).includes(s))
        if (faltan.length) {
          this.guardarToken(null)
          this.poner({ estado: 'desconectado', error: `Faltan permisos (${faltan.join(', ')}). Vuelve a conectar.` })
          return 'fallo'
        }
        this.guardarToken({ ...this.token!, login: j.login, userId: j.user_id })
        return 'ok'
      }
      if (r.status !== 401) {
        // Fallo de Twitch (5xx…), no de la sesión: se reintenta sin borrar el token.
        this.programarReintento(`Twitch no responde bien (${r.status}).`)
        return 'red'
      }
      if (!(await this.renovar())) break
    }
    this.guardarToken(null)
    this.poner({ estado: 'desconectado', error: 'La sesión de Twitch ha caducado. Pulsa «Conectar» y mete el código otra vez.' })
    return 'fallo'
  }

  private async renovar(): Promise<boolean> {
    if (!this.token) return false
    try {
      const r = await this.f(`${this.urls.id}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formulario({ client_id: this.o.clientId, grant_type: 'refresh_token', refresh_token: this.token.refresh }),
      })
      if (!r.ok) return false
      const j = (await r.json()) as { access_token: string; refresh_token: string }
      this.guardarToken({ ...this.token, access: j.access_token, refresh: j.refresh_token })
      return true
    } catch {
      return false
    }
  }

  /** Llamada a Helix; si el token ha caducado, lo renueva una vez y repite. */
  private async helix(ruta: string, init: RequestInit): Promise<Response> {
    const hacer = () =>
      this.f(`${this.urls.api}${ruta}`, {
        ...init,
        headers: { Authorization: `Bearer ${this.token!.access}`, 'Client-Id': this.o.clientId, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
      })
    let r = await hacer()
    if (r.status === 401 && (await this.renovar())) r = await hacer()
    return r
  }

  // ── EventSub ─────────────────────────────────────────────────────────────────────────────────────────────────

  private abrirEventSub(url: string, reconexion = false) {
    const ws = new WebSocket(url)
    const anterior = reconexion ? this.ws : null
    if (!reconexion) this.ws = ws

    ws.on('message', (raw) => {
      let m: { metadata?: { message_type?: string; message_id?: string; subscription_type?: string }; payload?: any }
      try {
        m = JSON.parse(String(raw))
      } catch {
        return
      }
      const tipo = m.metadata?.message_type
      this.vigilar(m.payload?.session?.keepalive_timeout_seconds)
      if (tipo === 'session_welcome') {
        if (reconexion) {
          // Reconexión pedida por Twitch: las suscripciones siguen; se cierra la vieja.
          this.ws = ws
          anterior?.removeAllListeners()
          anterior?.close()
          this.poner({ estado: 'conectado', canal: this.token!.login })
        } else void this.suscribir(m.payload.session.id)
      } else if (tipo === 'session_reconnect') {
        this.abrirEventSub(m.payload.session.reconnect_url, true)
      } else if (tipo === 'notification' && m.metadata?.subscription_type === 'channel.chat.message') {
        const id = m.metadata.message_id ?? ''
        if (id && this.vistos.includes(id)) return
        this.vistos.push(id)
        if (this.vistos.length > 200) this.vistos.shift()
        this.recibir(m.payload.event)
      } else if (tipo === 'revocation') {
        this.desconectar()
        this.poner({ estado: 'desconectado', error: 'Twitch ha retirado el permiso. Vuelve a conectar.' })
      }
    })
    ws.on('close', () => {
      if (this.ws !== ws || !this.vivo) return
      this.programarReintento()
    })
    ws.on('error', () => ws.close())
  }

  /** Si Twitch deja de mandar keepalives, la conexión está muerta: se reabre. */
  private vigilar(segundos?: number) {
    clearTimeout(this.perro)
    const s = segundos ?? this.ultimoKeepalive
    this.ultimoKeepalive = s
    this.perro = setTimeout(() => {
      if (!this.vivo) return
      this.ws?.removeAllListeners()
      this.ws?.close()
      this.programarReintento('Twitch dejó de responder.')
    }, (s + 5) * 1000)
  }
  private ultimoKeepalive = 10

  private async suscribir(sesion: string) {
    const t = this.token!
    const r = await this.helix('/eventsub/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        type: 'channel.chat.message',
        version: '1',
        condition: { broadcaster_user_id: t.userId, user_id: t.userId },
        transport: { method: 'websocket', session_id: sesion },
      }),
    }).catch(() => null)
    if (!r || !r.ok) {
      const txt = r ? `${r.status} ${await r.text().catch(() => '')}` : 'sin respuesta'
      console.warn('[twitch] suscripción fallida:', txt)
      return this.programarReintento(`No se pudo leer el chat (${r?.status ?? 'sin red'}).`)
    }
    this.fallos = 0
    this.poner({ estado: 'conectado', canal: t.login })
  }

  private programarReintento(error?: string) {
    if (!this.vivo) return
    clearTimeout(this.espera)
    clearTimeout(this.perro)
    const base = this.o.esperaBaseMs ?? 1000
    const ms = Math.min(30 * base, base * 2 ** this.fallos++)
    this.poner({ estado: 'reconectando', canal: this.token?.login ?? '', ...(error ? { error } : {}) })
    this.espera = setTimeout(async () => {
      if (!this.vivo) return
      const v = await this.validar()
      if (v === 'ok') this.abrirEventSub(this.urls.eventsub)
      else if (v === 'fallo') this.vivo = false
    }, ms)
  }

  private recibir(ev: {
    chatter_user_id: string
    chatter_user_name?: string
    chatter_user_login?: string
    message?: { text?: string }
    badges?: { set_id: string }[]
  }) {
    const insignias = new Set((ev.badges ?? []).map((b) => b.set_id))
    this.o.alMensaje({
      plataforma: 'twitch',
      usuarioId: String(ev.chatter_user_id),
      usuario: ev.chatter_user_name || ev.chatter_user_login || 'alguien',
      texto: String(ev.message?.text ?? ''),
      mod: insignias.has('moderator') || insignias.has('broadcaster'),
      sub: insignias.has('subscriber') || insignias.has('founder'),
      streamer: String(ev.chatter_user_id) === this.token?.userId,
      cuando: Date.now(),
    })
  }

  // ── Acciones ─────────────────────────────────────────────────────────────────────────────────────────────────

  async decir(texto: string): Promise<boolean> {
    if (!this.token?.userId) return false
    const r = await this.helix('/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ broadcaster_id: this.token.userId, sender_id: this.token.userId, message: texto.slice(0, 500) }),
    }).catch(() => null)
    return !!r?.ok
  }

  /** Timeout de `segundos` (1 s a 2 semanas). Devuelve el error, o null si fue bien. */
  async timeout(usuarioId: string, segundos: number, motivo = ''): Promise<string | null> {
    if (!this.token?.userId) return 'Twitch no está conectado.'
    const t = this.token
    const duracion = Math.max(1, Math.min(1_209_600, Math.round(segundos)))
    const r = await this.helix(`/moderation/bans?broadcaster_id=${t.userId}&moderator_id=${t.userId}`, {
      method: 'POST',
      body: JSON.stringify({ data: { user_id: usuarioId, duration: duracion, reason: motivo.slice(0, 500) } }),
    }).catch(() => null)
    if (r?.ok) return null
    if (!r) return 'Sin conexión con Twitch.'
    const j = (await r.json().catch(() => ({}))) as { message?: string }
    return `Twitch no ha aplicado el timeout (${r.status}${j.message ? `: ${j.message}` : ''}).`
  }
}
