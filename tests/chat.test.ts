import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { WebSocketServer, type WebSocket } from 'ws'
import { esComando, leerVoto, type EstadoConexion, type MensajeChat } from '../src/shared/chat'
import { abiertaAhora, nuevaVotacion, recuento, votar } from '../src/shared/herramientas/votacion'
import { abrir, apuntar, elegir, nuevoSorteo } from '../src/shared/herramientas/sorteo'
import { votacion, type EstadoVotacion, type VistaVotacionPublica } from '../src/shared/juegos/votacion'
import { datosVacios } from '../src/shared/datos'
import type { Cofre, Secretos } from '../src/main/chat/cofre'
import { ConectorKick, limpiarEmotes } from '../src/main/chat/kick'
import { ConectorTwitch, SCOPES } from '../src/main/chat/twitch'

const msg = (usuario: string, texto: string, extra: Partial<MensajeChat> = {}): MensajeChat => ({
  plataforma: 'twitch', usuarioId: usuario, usuario, texto, mod: false, sub: false, streamer: false, cuando: 0, ...extra,
})

describe('leer votos y comandos', () => {
  const op = ['Zoro', 'Sanji', 'Nami']
  it('letra, número, «!voto» y nombre', () => {
    expect(leerVoto('a', op)).toBe(0)
    expect(leerVoto('B', op)).toBe(1)
    expect(leerVoto('!voto c', op)).toBe(2)
    expect(leerVoto('!2', op)).toBe(1)
    expect(leerVoto('3', op)).toBe(2)
    expect(leerVoto('sanji', op)).toBe(1)
  })
  it('lo que no es voto no cuenta', () => {
    expect(leerVoto('d', op)).toBeNull()
    expect(leerVoto('4', op)).toBeNull()
    expect(leerVoto('a mí me gusta zoro', op)).toBeNull()
    expect(leerVoto('', op)).toBeNull()
  })
  it('comando sin importar mayúsculas ni acentos, pero exacto', () => {
    expect(esComando('!Sacrificó', '!sacrifico')).toBe(true)
    expect(esComando('sacrifico', '!sacrifico')).toBe(false)
    expect(esComando('!sacrifico ya', '!sacrifico')).toBe(false)
  })
})

describe('votación', () => {
  it('un voto por persona: cuenta el último; Twitch y Kick por separado', () => {
    let v = nuevaVotacion(['A', 'B'], 30, 0)
    v = votar(v, msg('pepe', 'a'), 1)
    v = votar(v, msg('pepe', 'a'), 2) // repetido
    v = votar(v, msg('pepe', 'b'), 3) // cambia
    v = votar(v, msg('pepe', 'b', { plataforma: 'kick' }), 4) // otra persona (Kick)
    v = votar(v, msg('ana', 'a'), 5)
    const r = recuento(v)
    expect(r.porOpcion).toEqual([1, 2])
    expect(r.porPlataforma.kick).toEqual([0, 1])
    expect(r.total).toBe(3)
    expect(r.ganadoras).toEqual([1])
  })
  it('se cierra sola al acabar el tiempo', () => {
    let v = nuevaVotacion(['A', 'B'], 10, 0)
    expect(abiertaAhora(v, 9_999)).toBe(true)
    v = votar(v, msg('tarde', 'a'), 10_000)
    expect(v.abierta).toBe(false)
    expect(recuento(v).total).toBe(0)
  })
  it('empate: dos ganadoras', () => {
    let v = nuevaVotacion(['A', 'B'], null, 0)
    v = votar(v, msg('x', 'a'), 1)
    v = votar(v, msg('y', 'b'), 1)
    expect(recuento(v).ganadoras).toEqual([0, 1])
  })
})

describe('sorteo', () => {
  it('una vez por persona, sin el streamer y, si se pide, sin mods', () => {
    let s = abrir(nuevoSorteo('!sacrifico', true), 60, 0)
    s = apuntar(s, msg('a', '!sacrifico'), 1)
    s = apuntar(s, msg('a', '!sacrifico'), 2)
    s = apuntar(s, msg('b', '!SACRIFICO'), 3)
    s = apuntar(s, msg('mod', '!sacrifico', { mod: true }), 4)
    s = apuntar(s, msg('yo', '!sacrifico', { streamer: true }), 5)
    s = apuntar(s, msg('c', 'hola'), 6)
    expect(Object.values(s.apuntados).map((x) => x.usuario)).toEqual(['a', 'b'])
    const g = elegir(s, () => 0.99)
    expect(g.ganador?.usuario).toBe('b')
    expect(g.abierto).toBe(false)
  })
  it('sin apuntados no hay ganador', () => expect(elegir(abrir(nuevoSorteo(), null, 0), Math.random).ganador).toBeNull())
})

describe('juego «Votación y sorteo»', () => {
  const ctx = (ahora: number) => ({ datos: datosVacios(), ahora, azar: () => 0 })
  it('OBS no ve el resultado si se ha pedido ocultarlo al terminar', () => {
    let e = votacion.inicial() as EstadoVotacion
    e = votacion.aplicar(e, { t: 'configurar', pregunta: '¿Quién?', opciones: ['Zoro', 'Sanji'], segundos: 5 }, ctx(0)) as EstadoVotacion
    e = votacion.aplicar(e, { t: 'iniciar' }, ctx(0)) as EstadoVotacion
    e = votacion.chat!(e, msg('a', 'a'), ctx(1)) as EstadoVotacion
    expect((votacion.publica(e, ctx(2)) as VistaVotacionPublica).votacion?.porOpcion).toEqual([1, 0])
    e = votacion.aplicar(e, { t: 'verResultado', ver: false }, ctx(3)) as EstadoVotacion
    expect((votacion.publica(e, ctx(6000)) as VistaVotacionPublica).votacion).toBeNull()
    expect(votacion.proximoCambio!(e, ctx(3))).toBe(5000)
  })
  it('no deja empezar con menos de dos opciones', () => {
    const e = votacion.inicial() as EstadoVotacion
    expect(votacion.aplicar(e, { t: 'iniciar' }, ctx(0))).toBe(e)
  })
})

// ── Servidores falsos ──────────────────────────────────────────────────────────────────────────────────────────

const cerrar: (() => void)[] = []
afterEach(() => {
  while (cerrar.length) cerrar.pop()!()
})

async function servidor(h: (req: IncomingMessage, cuerpo: string) => { status?: number; json?: unknown }) {
  const http: Server = createServer((req, res) => {
    let cuerpo = ''
    req.on('data', (c) => (cuerpo += c))
    req.on('end', () => {
      const r = h(req, cuerpo)
      res.writeHead(r.status ?? 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(r.json ?? {}))
    })
  })
  const wss = new WebSocketServer({ server: http })
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r))
  cerrar.push(() => {
    for (const c of wss.clients) c.terminate()
    wss.close()
    http.close()
  })
  const puerto = (http.address() as AddressInfo).port
  return { wss, base: `http://127.0.0.1:${puerto}`, ws: `ws://127.0.0.1:${puerto}` }
}

const memoria = (): Cofre & { s: Secretos } => {
  const c = { s: {} as Secretos, leer: () => JSON.parse(JSON.stringify(c.s)), guardar: (s: Secretos) => void (c.s = s) }
  return c
}
const esperar = async (cond: () => boolean, ms = 4000) => {
  const t0 = Date.now()
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('tiempo agotado esperando')
    await new Promise((r) => setTimeout(r, 15))
  }
}

describe('Twitch (servidor falso)', () => {
  it('código de dispositivo → token → EventSub → mensajes, timeout y reconexiones', async () => {
    const suscripciones: string[] = []
    const bans: unknown[] = []
    let sondeos = 0
    const sesionesAbiertas: WebSocket[] = []
    const tw = await servidor((req, cuerpo) => {
      const u = req.url ?? ''
      if (u === '/oauth2/device') return { json: { device_code: 'dc', user_code: 'ABCD1234', verification_uri: 'http://x/activate', interval: 1, expires_in: 60 } }
      if (u === '/oauth2/token') {
        const p = new URLSearchParams(cuerpo)
        if (p.get('grant_type') === 'refresh_token') return { json: { access_token: 'at2', refresh_token: 'rt2' } }
        return ++sondeos < 2 ? { status: 400, json: { message: 'authorization_pending' } } : { json: { access_token: 'at1', refresh_token: 'rt1' } }
      }
      if (u === '/oauth2/validate') return { json: { login: 'madrefoka', user_id: '42', scopes: SCOPES } }
      if (u === '/helix/eventsub/subscriptions') {
        suscripciones.push(JSON.parse(cuerpo).transport.session_id)
        return { status: 202, json: {} }
      }
      if (u.startsWith('/helix/moderation/bans')) {
        bans.push(JSON.parse(cuerpo))
        return { json: { data: [] } }
      }
      return { status: 404 }
    })
    let n = 0
    tw.wss.on('connection', (ws) => {
      sesionesAbiertas.push(ws)
      ws.send(JSON.stringify({ metadata: { message_type: 'session_welcome' }, payload: { session: { id: `s${++n}`, keepalive_timeout_seconds: 10 } } }))
    })
    const mensajes: MensajeChat[] = []
    const estados: EstadoConexion['estado'][] = []
    const cofre = memoria()
    const t = new ConectorTwitch({
      clientId: 'cid', cofre, alMensaje: (m) => mensajes.push(m), alEstado: (e) => estados.push(e.estado),
      urls: { id: `${tw.base}/oauth2`, api: `${tw.base}/helix`, eventsub: tw.ws }, esperaBaseMs: 20,
    })
    cerrar.push(() => t.desconectar())

    await t.conectar()
    expect(t.estado.estado).toBe('esperando-codigo')
    await esperar(() => t.estado.estado === 'conectado')
    expect(suscripciones).toEqual(['s1'])
    expect((cofre.s.twitch as { userId: string }).userId).toBe('42')

    // Un mensaje del chat
    sesionesAbiertas[0].send(JSON.stringify({
      metadata: { message_type: 'notification', message_id: 'm1', subscription_type: 'channel.chat.message' },
      payload: { event: { chatter_user_id: '7', chatter_user_name: 'Pepe', message: { text: 'A' }, badges: [{ set_id: 'moderator' }] } },
    }))
    // repetido: Twitch puede reenviar el mismo
    sesionesAbiertas[0].send(JSON.stringify({
      metadata: { message_type: 'notification', message_id: 'm1', subscription_type: 'channel.chat.message' },
      payload: { event: { chatter_user_id: '7', chatter_user_name: 'Pepe', message: { text: 'A' } } },
    }))
    await esperar(() => mensajes.length >= 1)
    await new Promise((r) => setTimeout(r, 50))
    expect(mensajes).toHaveLength(1)
    expect(mensajes[0]).toMatchObject({ plataforma: 'twitch', usuarioId: '7', usuario: 'Pepe', texto: 'A', mod: true })

    // Timeout por Helix
    expect(await t.timeout('7', 10, 'Sacrificio')).toBeNull()
    expect(bans[0]).toEqual({ data: { user_id: '7', duration: 10, reason: 'Sacrificio' } })

    // Twitch pide reconectar: nueva sesión sin volver a suscribirse
    sesionesAbiertas[0].send(JSON.stringify({ metadata: { message_type: 'session_reconnect' }, payload: { session: { id: 's1', reconnect_url: tw.ws } } }))
    await esperar(() => sesionesAbiertas.length === 2 && sesionesAbiertas[0].readyState === sesionesAbiertas[0].CLOSED)
    expect(suscripciones).toEqual(['s1'])

    // Se corta la conexión: vuelve a abrir y a suscribirse
    sesionesAbiertas[1].terminate()
    await esperar(() => suscripciones.length === 2)
    expect(estados).toContain('reconectando')
    await esperar(() => t.estado.estado === 'conectado')

    // Al abrir la app otra vez, entra solo con el token guardado (sin código)
    t.desconectar()
    const otra = new ConectorTwitch({
      clientId: 'cid', cofre, alMensaje: () => {}, alEstado: () => {},
      urls: { id: `${tw.base}/oauth2`, api: `${tw.base}/helix`, eventsub: tw.ws }, esperaBaseMs: 20,
    })
    cerrar.push(() => otra.desconectar())
    await otra.iniciar()
    await esperar(() => otra.estado.estado === 'conectado')
    expect(sondeos).toBe(2)
  }, 15_000)

  it('token caducado: lo renueva con el refresh token', async () => {
    let validaciones = 0
    const tw = await servidor((req) => {
      if (req.url === '/oauth2/validate') return req.headers.authorization === 'OAuth viejo' ? { status: 401 } : { json: { login: 'x', user_id: '1', scopes: SCOPES } }
      if (req.url === '/oauth2/token') return { json: { access_token: 'nuevo', refresh_token: 'r2' } }
      if (req.url === '/helix/eventsub/subscriptions') return { status: 202 }
      return { status: 404 }
    })
    tw.wss.on('connection', (ws) => {
      validaciones++
      ws.send(JSON.stringify({ metadata: { message_type: 'session_welcome' }, payload: { session: { id: 's', keepalive_timeout_seconds: 10 } } }))
    })
    const cofre = memoria()
    cofre.s.twitch = { access: 'viejo', refresh: 'r1', login: 'x', userId: '1' }
    const t = new ConectorTwitch({ clientId: 'c', cofre, alMensaje: () => {}, alEstado: () => {}, urls: { id: `${tw.base}/oauth2`, api: `${tw.base}/helix`, eventsub: tw.ws } })
    cerrar.push(() => t.desconectar())
    await t.iniciar()
    await esperar(() => t.estado.estado === 'conectado')
    expect((cofre.s.twitch as { access: string }).access).toBe('nuevo')
    expect(validaciones).toBe(1)
  })
})

describe('Kick (servidor falso)', () => {
  it('busca el chatroom, se suscribe, lee mensajes y reconecta', async () => {
    const kk = await servidor((req) => (req.url === '/api/v2/channels/madrefoka' ? { json: { chatroom: { id: 777 } } } : { status: 404 }))
    const suscritos: string[] = []
    const sockets: WebSocket[] = []
    kk.wss.on('connection', (ws) => {
      sockets.push(ws)
      ws.send(JSON.stringify({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '1', activity_timeout: 120 }) }))
      ws.on('message', (raw) => {
        const m = JSON.parse(String(raw))
        if (m.event === 'pusher:subscribe') {
          suscritos.push(m.data.channel)
          ws.send(JSON.stringify({ event: 'pusher_internal:subscription_succeeded', channel: m.data.channel, data: '{}' }))
        }
      })
    })
    const mensajes: MensajeChat[] = []
    const k = new ConectorKick({ alMensaje: (m) => mensajes.push(m), alEstado: () => {}, urlApi: `${kk.base}/api/v2/channels`, urlPusher: kk.ws, esperaBaseMs: 20 })
    cerrar.push(() => k.desconectar())
    await k.conectar('@MadreFoka')
    await esperar(() => k.estado.estado === 'conectado')
    expect(suscritos).toEqual(['chatrooms.777.v2'])
    expect(k.estado.chatroomId).toBe(777)

    sockets[0].send(JSON.stringify({
      event: 'App\\Events\\ChatMessageEvent',
      channel: 'chatrooms.777.v2',
      data: JSON.stringify({ id: 'x', content: '[emote:37226:KEKW] b', sender: { id: 99, username: 'Lola', slug: 'lola', identity: { badges: [{ type: 'subscriber' }] } } }),
    }))
    await esperar(() => mensajes.length === 1)
    expect(mensajes[0]).toMatchObject({ plataforma: 'kick', usuarioId: '99', usuario: 'Lola', texto: 'KEKW b', sub: true, mod: false })

    sockets[0].terminate()
    await esperar(() => suscritos.length === 2)
    await esperar(() => k.estado.estado === 'conectado')
  })

  it('si no encuentra el canal, pide el Chatroom ID', async () => {
    const kk = await servidor(() => ({ status: 403 }))
    const k = new ConectorKick({ alMensaje: () => {}, alEstado: () => {}, urlApi: `${kk.base}/x`, urlPusher: kk.ws })
    await k.conectar('nadie')
    expect(k.estado.estado).toBe('desconectado')
    expect('error' in k.estado && k.estado.error).toContain('Chatroom ID')
  })

  it('emotes', () => expect(limpiarEmotes('hola [emote:1:Pog] [emote:2:Lul]')).toBe('hola Pog Lul'))
})
