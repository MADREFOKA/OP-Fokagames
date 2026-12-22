/** Datos de red tapados (IP, QR con la IP), para que no salgan en el directo: se ven al pulsar y se tapan al volver a pulsar. */
import { useState, type ReactNode } from 'react'

export function Tapado({ children, etiqueta, bloque = false }: { children: ReactNode; etiqueta: string; bloque?: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setVer((x) => !x)}
      aria-label={ver ? `Ocultar ${etiqueta}` : `Ver ${etiqueta}`}
      title={ver ? 'Pulsa para ocultar' : 'Pulsa para ver'}
      className={`relative ${bloque ? 'block' : 'inline-block'} cursor-pointer rounded text-left align-middle`}
    >
      <span className={`block transition ${ver ? '' : 'blur-[6px] select-none'}`} aria-hidden={!ver}>
        {children}
      </span>
      {!ver && bloque && <span className="absolute inset-0 grid place-items-center rounded-xl bg-black/30 text-sm font-semibold text-white">Pulsa para ver</span>}
    </button>
  )
}
