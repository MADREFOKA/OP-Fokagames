import { useEffect, useState } from 'react'
import { ahoraNucleo } from './conexion'

/** Segundos que faltan hasta `fin` (hora del núcleo), actualizados 4 veces por segundo. null si no hay fin. */
export function useCuentaAtras(fin: number | null | undefined) {
  const [ahora, setAhora] = useState(ahoraNucleo)
  useEffect(() => {
    if (!fin) return
    const t = setInterval(() => setAhora(ahoraNucleo()), 250)
    return () => clearInterval(t)
  }, [fin])
  if (!fin) return null
  return Math.max(0, Math.ceil((fin - ahora) / 1000))
}
