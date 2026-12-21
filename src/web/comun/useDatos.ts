/** Descarga datos.json del servidor local (vuelve a hacerlo cuando cambian) y monta el buscador. */
import { useEffect, useMemo, useState } from 'react'
import { crearIndice } from '../../shared/buscador'
import type { Datos } from '../../shared/datos'

export function useDatos(generado: string | undefined) {
  const [datos, setDatos] = useState<Datos | null>(null)
  useEffect(() => {
    if (generado === undefined) return
    let vivo = true
    fetch('/datos.json', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: Datos) => vivo && setDatos(d))
      .catch(() => vivo && setDatos(null))
    return () => {
      vivo = false
    }
  }, [generado])
  const indice = useMemo(() => (datos ? crearIndice(datos) : []), [datos])
  return { datos, indice }
}
