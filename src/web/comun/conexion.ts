/** Conexión de una pantalla con el núcleo: se reconecta sola y guarda el PIN de la tablet. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MensajeCliente, MensajeServidor, Rol, VistaControl, VistaPublica } from '../../shared/protocolo'

/** Diferencia entre el reloj del núcleo y el de esta pantalla (ms). */
let desfase = 0
/** Hora del núcleo, para las cuentas atrás. */
export const ahoraNucleo = () => Date.now() + desfase

export type EstadoConexion = 'conectando' | 'conectado' | 'reconectando' | 'pin'

const CLAVE_PIN = 'opf-pin'

/** El PIN llega en el QR (?pin=…); se guarda y se quita de la barra de direcciones. */
export function pinGuardado(): string | undefined {
  const url = new URL(location.href)
  const delQr = url.searchParams.get('pin')
  if (delQr) {
    try { localStorage.setItem(CLAVE_PIN, delQr) } catch { /* sin almacenamiento: vale para esta visita */ }
    url.searchParams.delete('pin')
    history.replaceState(null, '', url)
    return delQr
  }
  try { return localStorage.getItem(CLAVE_PIN) ?? undefined } catch { return undefined }
}

export function guardarPin(pin: string) {
  try { localStorage.setItem(CLAVE_PIN, pin) } catch { /* nada */ }
}

type VistaDe<R extends Rol> = R extends 'control' ? VistaControl : VistaPublica

export function useConexion<R extends Rol>(rol: R) {
  const [vista, setVista] = useState<VistaDe<R> | null>(null)
  const [estado, setEstado] = useState<EstadoConexion>('conectando')
  const ws = useRef<WebSocket | null>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vivo = true
    let espera: ReturnType<typeof setTimeout>
    let fallos = 0
    let rechazado = false

    const conectar = () => {
      if (!vivo) return
      const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
      ws.current = s
      s.onopen = () => {
        fallos = 0
        const q = new URLSearchParams(location.search)
        const previa = q.has('previa') || q.has('editar')
        const hola: MensajeCliente = { t: 'hola', rol, pin: rol === 'control' ? pinGuardado() : undefined, previa }
        s.send(JSON.stringify(hola))
      }
      s.onmessage = (e) => {
        const m = JSON.parse(e.data) as MensajeServidor
        if (m.t === 'vista') {
          desfase = m.v.ahora - Date.now()
          setVista(m.v as VistaDe<R>)
          setEstado('conectado')
        } else if (m.t === 'rechazado' && m.motivo === 'pin') {
          rechazado = true
          setEstado('pin')
        }
      }
      s.onclose = () => {
        if (!vivo || rechazado) return
        setEstado((x) => (x === 'pin' ? x : 'reconectando'))
        // 0,5 s, 1 s, 2 s… hasta 5 s
        espera = setTimeout(conectar, Math.min(5000, 500 * 2 ** fallos++))
      }
    }
    conectar()
    return () => {
      vivo = false
      clearTimeout(espera)
      ws.current?.close()
    }
  }, [rol, intento])

  const enviar = useCallback((juego: string | null, a: unknown) => {
    const s = ws.current
    if (s?.readyState === WebSocket.OPEN) s.send(JSON.stringify({ t: 'accion', juego, a } satisfies MensajeCliente))
  }, [])

  /** Volver a intentarlo (tras meter el PIN). */
  const reintentar = useCallback(() => {
    setEstado('conectando')
    setIntento((n) => n + 1)
  }, [])

  return { vista, estado, enviar, reintentar }
}
