/**
 * Servidor local: sirve las pantallas (panel, overlay, jugar) y un WebSocket por el que hablan con el núcleo.
 *
 * - Desde este mismo PC (127.0.0.1) el panel entra sin PIN.
 * - Desde otro dispositivo de la red (la tablet) el panel necesita el PIN.
 * - El overlay (vista pública) no necesita PIN: nunca lleva nada secreto.
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import type { MensajeCliente, MensajeServidor, Rol } from '../../shared/protocolo'
import type { AlPuente, DelPuente, MensajeAJugador, MensajeJugador } from '../../shared/sala'

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
}

/** Lo más grande que se acepta al subir un CSV de preguntas. */
const MAX_CSV = 8 * 1024 * 1024
/** Lo más grande que se acepta al subir una animación o un sonido. */
const MAX_COPIA = 1024 * 1024 * 1024
const MAX_MEDIO = 80 * 1024 * 1024

const PAGINAS: Record<string, string> = { '/panel': 'panel.html', '/overlay': 'overlay.html', '/jugar': 'jugar.html', '/puente': 'puente.html' }

export const esLocal = (req: IncomingMessage) => {
  const ip = req.socket.remoteAddress ?? ''
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
}

export type Cliente = { ws: WebSocket; rol: Rol; previa: boolean; ultimo?: string }

export type OpcionesServidor = {
  dirWeb: string
  puerto: number
  pin: () => string
  /** El JSON de datos actual, para el buscador del panel. */
  datosJson: () => string
  alMensaje: (c: Cliente, m: Extract<MensajeCliente, { t: 'accion' }>) => void
  alCambiarClientes: () => void
  vistaPara: (rol: Rol) => MensajeServidor
  /** Para pruebas: decidir qué conexiones cuentan como de este PC. */
  esLocal?: (req: IncomingMessage) => boolean
  /** Móviles en la red local (sin PeerJS). */
  jugadorLan?: {
    hola: (id: string, nombre: string, enviar: (m: MensajeAJugador) => void, cerrar: () => void) => void
    mensaje: (id: string, m: MensajeJugador) => void
    fuera: (id: string, enviar: (m: MensajeAJugador) => void) => void
  }
  /** Carpeta Medios del presentador (animaciones y sonidos), servida en /medios/. */
  dirMedios?: string
  /** Subir un CSV de preguntas desde el panel (POST /api/preguntas?nombre=…). */
  subirPreguntas?: (nombre: string, texto: string) => unknown
  /** Subir una animación, imagen o sonido a la carpeta Medios (POST /api/medios?nombre=…). */
  subirMedio?: (nombre: string, datos: Buffer) => unknown
  /** Atajo de teclado o Stream Deck (GET/POST /api/atajo/<id>?pin=…). */
  atajo?: (id: string) => { ok: boolean; error?: string }
  /** Copia de seguridad: GET /api/copia la descarga y POST /api/copia la recupera. */
  copia?: { crear: () => Uint8Array; restaurar: (zip: Buffer) => unknown }
  /** La ventana oculta que hace de anfitriona PeerJS (solo desde este PC). */
  puente?: { conectado: (enviar: (m: AlPuente) => void) => void; mensaje: (m: DelPuente) => void; fuera: () => void }
}

/** Como mucho `n` mensajes cada `ms` por conexión (los de más se ignoran). */
function limitador(n: number, ms: number) {
  let desde = Date.now()
  let cuenta = 0
  return () => {
    const ahora = Date.now()
    if (ahora - desde > ms) {
      desde = ahora
      cuenta = 0
    }
    return ++cuenta <= n
  }
}

export class Servidor {
  private http: Server
  private wss: WebSocketServer
  clientes = new Set<Cliente>()
  puerto = 0
  /** PIN fallado por IP: 5 intentos por minuto. */
  private fallos = new Map<string, { n: number; desde: number }>()

  constructor(private o: OpcionesServidor) {
    this.http = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://x')
      const ruta = url.pathname
      if (ruta === '/') {
        res.writeHead(302, { Location: '/panel' }).end()
        return
      }
      if (ruta === '/datos.json') {
        res.writeHead(200, { 'Content-Type': TIPOS['.json'], 'Cache-Control': 'no-store' }).end(o.datosJson())
        return
      }
      if (ruta === '/api/preguntas') return this.recibir(req, res, MAX_CSV, this.o.subirPreguntas && ((b) => this.o.subirPreguntas!(url.searchParams.get('nombre') ?? 'preguntas.csv', b.toString('utf8'))))
      if (ruta === '/api/medios') return this.recibir(req, res, MAX_MEDIO, this.o.subirMedio && ((b) => this.o.subirMedio!(url.searchParams.get('nombre') ?? 'medio', b)))
      if (ruta.startsWith('/api/atajo/') && o.atajo) {
        // Siempre con el PIN (también desde este PC), para que ninguna web pueda pulsar atajos por su cuenta.
        const pin = url.searchParams.get('pin') ?? req.headers['x-pin']
        const r = pin === this.o.pin() ? o.atajo(decodeURIComponent(ruta.slice(11))) : { ok: false, error: 'PIN' }
        res.writeHead(r.ok ? 200 : r.error === 'PIN' ? 403 : 409, { 'Content-Type': TIPOS['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(r))
        return
      }
      if (ruta === '/api/copia' && o.copia) {
        if (req.method === 'POST') return this.recibir(req, res, MAX_COPIA, (b) => o.copia!.restaurar(b))
        const local = (this.o.esLocal ?? esLocal)(req)
        if (!local && url.searchParams.get('pin') !== this.o.pin()) return void res.writeHead(403).end()
        const zip = o.copia.crear()
        const fecha = new Date().toISOString().slice(0, 10)
        res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="OP-Fokagames-copia-${fecha}.zip"`, 'Cache-Control': 'no-store' }).end(Buffer.from(zip))
        return
      }
      if (ruta.startsWith('/medios/') && o.dirMedios) return this.servirArchivo(ruta.slice(8), res, o.dirMedios)
      const archivo = PAGINAS[ruta] ?? ruta.slice(1)
      this.servirArchivo(archivo, res)
    })

    this.wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 })
    this.http.on('upgrade', (req, socket, head) => {
      if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws') return socket.destroy()
      this.wss.handleUpgrade(req, socket, head, (ws) => this.conectar(ws, req))
    })
  }

  /** Subidas del panel: solo desde este PC, o con el PIN en la cabecera X-Pin (la tablet). */
  private recibir(req: IncomingMessage, res: import('node:http').ServerResponse, max: number, guardar: ((b: Buffer) => unknown) | undefined) {
    const json = (code: number, v: unknown) => res.writeHead(code, { 'Content-Type': TIPOS['.json'] }).end(JSON.stringify(v))
    if (req.method !== 'POST' || !guardar) return json(405, { error: 'Solo POST' })
    const local = (this.o.esLocal ?? esLocal)(req)
    if (!local && req.headers['x-pin'] !== this.o.pin()) return json(403, { error: 'PIN' })
    let total = 0
    const trozos: Buffer[] = []
    req.on('data', (c: Buffer) => {
      total += c.length
      if (total > max) {
        json(413, { error: 'El archivo es demasiado grande.' })
        req.destroy()
      } else trozos.push(c)
    })
    req.on('end', () => {
      if (res.headersSent) return
      try {
        json(200, guardar(Buffer.concat(trozos)))
      } catch (e) {
        json(500, { error: (e as Error).message })
      }
    })
  }

  private servirArchivo(relativo: string, res: import('node:http').ServerResponse, dir = this.o.dirWeb) {
    const base = normalize(dir + sep)
    let ruta: string
    try {
      ruta = normalize(join(base, decodeURIComponent(relativo)))
    } catch {
      res.writeHead(400).end()
      return
    }
    if (!ruta.startsWith(base) || !existsSync(ruta) || !statSync(ruta).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado')
      return
    }
    const cache = relativo.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
    res.writeHead(200, { 'Content-Type': TIPOS[extname(ruta)] ?? 'application/octet-stream', 'Cache-Control': cache })
    createReadStream(ruta).pipe(res)
  }

  private conectar(ws: WebSocket, req: IncomingMessage) {
    const local = (this.o.esLocal ?? esLocal)(req)
    let cliente: Cliente | null = null
    /** Jugadores y puente: a partir del «hola» los atiende su propio manejador. */
    let especial = false
    // Sin «hola» en 10 s, fuera.
    const espera = setTimeout(() => cliente || especial || ws.close(), 10_000)
    const enviar = (m: MensajeServidor) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m))

    ws.on('message', (raw) => {
      let m: MensajeCliente
      try {
        m = JSON.parse(String(raw))
      } catch {
        return
      }
      if (!cliente && !especial) {
        if (m?.t === 'hola' && m.rol === 'jugador' && this.o.jugadorLan) {
          especial = true
          clearTimeout(espera)
          return this.atenderJugador(ws, m)
        }
        if (m?.t === 'hola' && m.rol === 'puente' && this.o.puente) {
          if (!local) return void ws.close()
          especial = true
          clearTimeout(espera)
          return this.atenderPuente(ws)
        }
        if (m?.t !== 'hola' || (m.rol !== 'control' && m.rol !== 'publica')) return void enviar({ t: 'rechazado', motivo: 'rol' })
        if (m.rol === 'control' && !local) {
          const ip = req.socket.remoteAddress ?? ''
          const ahora = Date.now()
          let f = this.fallos.get(ip)
          if (f && ahora - f.desde >= 60_000) f = undefined
          const bloqueado = !!f && f.n >= 5
          if (bloqueado || m.pin !== this.o.pin()) {
            if (!bloqueado) this.fallos.set(ip, { n: (f?.n ?? 0) + 1, desde: f?.desde ?? ahora })
            enviar({ t: 'rechazado', motivo: 'pin' })
            setTimeout(() => ws.close(), 200)
            return
          }
          this.fallos.delete(ip)
        }
        clearTimeout(espera)
        cliente = { ws, rol: m.rol, previa: m.previa === true }
        this.clientes.add(cliente)
        const primera = JSON.stringify(this.o.vistaPara(cliente.rol))
        cliente.ultimo = primera
        ws.send(primera)
        this.o.alCambiarClientes()
        return
      }
      // Solo el panel (control) manda acciones.
      if (cliente && m?.t === 'accion' && cliente.rol === 'control') this.o.alMensaje(cliente, m)
    })
    ws.on('close', () => {
      clearTimeout(espera)
      if (cliente && this.clientes.delete(cliente)) this.o.alCambiarClientes()
    })
    ws.on('error', () => ws.close())
  }

  private atenderJugador(ws: WebSocket, hola: { id: unknown; nombre: unknown }) {
    const j = this.o.jugadorLan!
    const id = typeof hola.id === 'string' ? hola.id.slice(0, 40) : ''
    if (!/^[\w-]{8,40}$/.test(id)) return void ws.close()
    const enviar = (m: MensajeAJugador) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m))
    const permitido = limitador(40, 5000)
    ws.removeAllListeners('message')
    ws.on('message', (raw) => {
      if (!permitido()) return
      try {
        const m = JSON.parse(String(raw)) as MensajeJugador
        if (m?.t === 'jugar') j.mensaje(id, m)
      } catch {
        /* basura: se ignora */
      }
    })
    ws.on('close', () => j.fuera(id, enviar))
    j.hola(id, String(hola.nombre ?? ''), enviar, () => ws.close())
  }

  private atenderPuente(ws: WebSocket) {
    const p = this.o.puente!
    ws.removeAllListeners('message')
    ws.on('message', (raw) => {
      try {
        p.mensaje(JSON.parse(String(raw)) as DelPuente)
      } catch {
        /* nada */
      }
    })
    ws.on('close', () => p.fuera())
    p.conectado((m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)))
  }

  /** Manda a cada pantalla su vista. Se calcula una vez por rol. */
  difundir() {
    const cache = new Map<Rol, string>()
    for (const c of this.clientes) {
      if (c.ws.readyState !== c.ws.OPEN) continue
      if (!cache.has(c.rol)) cache.set(c.rol, JSON.stringify(this.o.vistaPara(c.rol)))
      const texto = cache.get(c.rol)!
      if (texto === c.ultimo) continue // nada nuevo para esta pantalla
      c.ultimo = texto
      c.ws.send(texto)
    }
  }

  /** Cierra las pantallas de control (al cambiar el PIN). Las de este PC vuelven a entrar solas. */
  echarRemotos() {
    for (const c of this.clientes) if (c.rol === 'control') c.ws.close(4001, 'pin')
  }

  cuenta() {
    let control = 0
    let publica = 0
    for (const c of this.clientes) {
      if (c.previa) continue
      if (c.rol === 'control') control++
      else publica++
    }
    return { control, publica }
  }

  /** Escucha en el puerto pedido; si está ocupado prueba los siguientes. */
  async escuchar(puerto: number, intentos = 10): Promise<number> {
    for (let i = 0; i < intentos; i++) {
      const p = puerto + i
      const ok = await new Promise<boolean>((res) => {
        const fallo = (e: NodeJS.ErrnoException) => {
          this.http.off('listening', bien)
          if (e.code === 'EADDRINUSE') res(false)
          else throw e
        }
        const bien = () => {
          this.http.off('error', fallo)
          res(true)
        }
        this.http.once('error', fallo)
        this.http.once('listening', bien)
        this.http.listen(p, '0.0.0.0')
      })
      if (ok) return (this.puerto = p)
    }
    throw new Error(`No hay ningún puerto libre entre ${puerto} y ${puerto + intentos - 1}.`)
  }

  cerrar() {
    for (const c of this.clientes) c.ws.terminate()
    this.wss.close()
    this.http.close()
  }
}
