/**
 * Conexión del móvil con la app. Dos caminos:
 * - Con ?sala=CÓDIGO (la página pública): PeerJS hasta la app anfitriona.
 * - Sin código (servida por la propia app en la red local): WebSocket directo.
 * El id del jugador se guarda en el móvil: al recargar o reconectar recupera su sitio.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { leerPeer, limpiarCodigo, PREFIJO_PEER, type MensajeAJugador, type MensajeJugador, type VistaJugador } from '../../shared/sala'

export type EstadoJugador = 'conectando' | 'conectado' | 'reconectando' | 'sin-sala' | 'cerrada' | 'llena' | 'echado'

const leer = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* sin almacenamiento */
  }
}

/** Id fijo de este móvil (crypto.randomUUID no existe en http de la red local). */
export function miId() {
  let id = leer('opf-jugador-id')
  if (!id || !/^[\w-]{8,40}$/.test(id)) {
    id = Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')
    guardar('opf-jugador-id', id)
  }
  return id
}

export const nombreGuardado = () => leer('opf-jugador-nombre') ?? ''
export const guardarNombre = (n: string) => guardar('opf-jugador-nombre', n)

export const parametros = () => {
  const q = new URLSearchParams(location.search)
  return { codigo: limpiarCodigo(q.get('sala') ?? ''), peer: leerPeer(q.get('p') ?? '') }
}

export function useJugador(nombre: string | null) {
  const [vista, setVista] = useState<VistaJugador | null>(null)
  const [estado, setEstado] = useState<EstadoJugador>('conectando')
  const enviarRef = useRef<(m: MensajeJugador) => void>(() => {})

  useEffect(() => {
    if (!nombre) return
    const id = miId()
    const { codigo, peer: opciones } = parametros()
    let vivo = true
    let espera: ReturnType<typeof setTimeout>
    let terminado = false
    let cerrada = false
    const alMensaje = (m: MensajeAJugador) => {
      if (m.t === 'vista') {
        setVista(m.v)
        setEstado('conectado')
      } else if (m.t === 'rechazado') {
        // Sala cerrada: se vuelve a probar de vez en cuando por si la abren. Echado o llena: se para.
        if (m.motivo === 'cerrada') cerrada = true
        else terminado = true
        setEstado(m.motivo)
      }
    }
    const reintentar = (ms: number, como: EstadoJugador = 'reconectando') => {
      if (!vivo || terminado) return
      if (cerrada) {
        cerrada = false
        espera = setTimeout(abrir, 5000)
        return
      }
      setEstado((x) => (x === 'conectado' || x === 'reconectando' ? 'reconectando' : x === 'cerrada' ? x : como))
      espera = setTimeout(abrir, ms)
    }
    let cerrar = () => {}

    const abrir = async () => {
      if (!vivo) return
      if (codigo) {
        // PeerJS: un id aleatorio para este móvil y conexión al de la sala.
        const { default: Peer } = await import('peerjs')
        const p = new Peer({ debug: 0, ...(opciones ?? {}) })
        cerrar = () => p.destroy()
        p.on('error', (e) => {
          const tipo = (e as { type?: string }).type
          p.destroy()
          reintentar(tipo === 'peer-unavailable' ? 3000 : 2000, tipo === 'peer-unavailable' ? 'sin-sala' : 'reconectando')
        })
        p.on('open', () => {
          const c = p.connect(PREFIJO_PEER + codigo, { reliable: true })
          c.on('open', () => {
            enviarRef.current = (m) => c.open && c.send(m)
            c.send({ t: 'hola', id, nombre } satisfies MensajeJugador)
          })
          c.on('data', (d) => alMensaje(d as MensajeAJugador))
          c.on('close', () => {
            p.destroy()
            reintentar(1500)
          })
        })
      } else {
        const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
        cerrar = () => ws.close()
        ws.onopen = () => {
          enviarRef.current = (m) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m))
          ws.send(JSON.stringify({ t: 'hola', rol: 'jugador', id, nombre }))
        }
        ws.onmessage = (e) => alMensaje(JSON.parse(e.data) as MensajeAJugador)
        ws.onclose = () => reintentar(1500)
      }
    }
    void abrir()
    return () => {
      vivo = false
      clearTimeout(espera)
      cerrar()
    }
  }, [nombre])

  const jugar = useCallback((a: unknown) => enviarRef.current({ t: 'jugar', a }), [])
  return { vista, estado, jugar }
}
