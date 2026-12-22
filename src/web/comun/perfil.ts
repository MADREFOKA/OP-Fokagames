/** Aplica el color del perfil del streamer a la página (botones principales, línea del menú, pilotos). */
import { useEffect } from 'react'

function oscurecer(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x * (1 - k)))
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

export function useColorPerfil(color: string | undefined) {
  useEffect(() => {
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return
    const r = document.documentElement.style
    r.setProperty('--sombrero', color)
    r.setProperty('--sombrero-2', oscurecer(color, 0.12))
  }, [color])
}
