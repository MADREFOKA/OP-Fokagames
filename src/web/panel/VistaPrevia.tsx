import { useEffect, useRef, useState } from 'react'

/** Lo que está saliendo en OBS, en pequeño (el overlay real a 1920×1080, escalado). */
export function VistaPrevia() {
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(0.2)
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(() => setEscala(el.clientWidth / 1920))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <section className="sticky top-[4.25rem] space-y-2">
      <h2 className="font-display text-lg font-semibold">Salida de OBS</h2>
      <div
        ref={caja}
        className="relative aspect-video overflow-hidden rounded-lg border border-filo"
        style={{ background: 'repeating-conic-gradient(#151c29 0 25%, #1b2332 0 50%) 0 0 / 20px 20px' }}
      >
        <iframe
          title="Vista previa del overlay"
          src="/overlay?previa=1"
          className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
          style={{ width: 1920, height: 1080, transform: `scale(${escala})` }}
        />
      </div>
      <p className="text-xs text-niebla">Los cuadros son la parte transparente: ahí se ven tus cámaras.</p>
    </section>
  )
}
