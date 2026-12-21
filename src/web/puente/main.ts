/**
 * Puente PeerJS: corre en una ventana oculta de la app (Chromium tiene WebRTC; Node no). Abre la sala con un id
 * fijo (opfokagames-CÓDIGO) en el servidor de PeerJS y pasa los mensajes de cada móvil al núcleo y al revés.
 */
import Peer, { type DataConnection } from 'peerjs'
import { PREFIJO_PEER, type AlPuente, type DelPuente, type MensajeJugador, type OpcionesPeer } from '../../shared/sala'

let nucleo: WebSocket | null = null
let peer: Peer | null = null
let codigoActual: string | null = null
const conexiones = new Map<string, DataConnection>()

const alNucleo = (m: DelPuente) => nucleo?.readyState === WebSocket.OPEN && nucleo.send(JSON.stringify(m))

function cerrarSala() {
  for (const c of conexiones.values()) c.close()
  conexiones.clear()
  peer?.destroy()
  peer = null
}

function abrirSala(codigo: string, opciones: OpcionesPeer | null, intento = 0) {
  cerrarSala()
  codigoActual = codigo
  const p = new Peer(PREFIJO_PEER + codigo, { debug: 0, ...(opciones ?? {}) })
  peer = p
  p.on('open', () => alNucleo({ t: 'estadoPuente', estado: 'abierto' }))
  p.on('error', (e) => {
    const tipo = (e as { type?: string }).type ?? 'desconocido'
    // El id puede seguir «ocupado» unos segundos tras reiniciar la app: se reintenta.
    if (tipo === 'unavailable-id' && intento < 8 && codigoActual === codigo) {
      setTimeout(() => codigoActual === codigo && abrirSala(codigo, opciones, intento + 1), 2500)
      return
    }
    if (tipo === 'peer-unavailable') return // un móvil que ya no está
    alNucleo({
      t: 'estadoPuente', estado: 'error',
      error: tipo === 'unavailable-id' ? 'Ese código de sala está ocupado: crea una sala nueva.' : `Conexión para móviles a distancia: ${tipo}.`,
    })
  })
  p.on('disconnected', () => {
    if (peer === p && !p.destroyed) p.reconnect()
  })
  p.on('connection', (c) => {
    let id: string | null = null
    c.on('data', (datos) => {
      const m = datos as MensajeJugador
      if (m?.t === 'hola' && typeof m.id === 'string' && /^[\w-]{8,40}$/.test(m.id)) {
        if (id && id !== m.id) return
        id = m.id
        const vieja = conexiones.get(id)
        if (vieja && vieja !== c) vieja.close()
        conexiones.set(id, c)
      }
      if (id) alNucleo({ t: 'deJugador', id, m })
    })
    c.on('close', () => {
      if (id && conexiones.get(id) === c) {
        conexiones.delete(id)
        alNucleo({ t: 'fueraJugador', id })
      }
    })
  })
}

function conectar() {
  const ws = new WebSocket(`ws://${location.host}/ws`)
  nucleo = ws
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hola', rol: 'puente' }))
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data) as AlPuente
    if (m.t === 'sala') {
      if (m.codigo) abrirSala(m.codigo, m.peer)
      else {
        // Se espera un poco para que a los móviles les llegue «sala cerrada» antes de cortar.
        codigoActual = null
        setTimeout(() => codigoActual === null && cerrarSala(), 700)
      }
    } else if (m.t === 'aJugador') {
      const c = conexiones.get(m.id)
      if (c?.open) c.send(m.m)
    } else if (m.t === 'cerrarJugador') {
      // Un momento para que llegue el último mensaje («te han echado», «sala cerrada»).
      const c = conexiones.get(m.id)
      setTimeout(() => c?.close(), 400)
    }
  }
  ws.onclose = () => {
    nucleo = null
    setTimeout(conectar, 1000)
  }
}

conectar()
