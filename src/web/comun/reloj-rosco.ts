import { useEffect, useState } from 'react'
import type { VistaConcursante } from '../../shared/juegos/pasapalabra'
import { ahoraNucleo } from './conexion'

/** Color de cada concursante del Pasapalabra (panel y OBS). */
export const COLORES = ['#f7bd45', '#2dd4bf', '#a78bfa', '#f87171']

/** Segundos que le quedan a un concursante (su reloj puede estar corriendo). */
export function useRestante(c: VistaConcursante | undefined) {
  const [, tic] = useState(0)
  useEffect(() => {
    if (!c?.desde) return
    const t = setInterval(() => tic((x) => x + 1), 250)
    return () => clearInterval(t)
  }, [c?.desde])
  if (!c) return 0
  return Math.max(0, Math.ceil((c.restanteMs - (c.desde ? ahoraNucleo() - c.desde : 0)) / 1000))
}
