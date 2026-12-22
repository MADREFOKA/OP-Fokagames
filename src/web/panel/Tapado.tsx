/**
 * Datos de red tapados (IP, QR con la IP, PIN) para que no salgan en el directo. Se ven al pulsar y se tapan al
 * volver a pulsar. El desenfoque queda recortado al tamaño exacto de lo que tapa.
 */
import { useState, type ReactNode } from 'react'

export function Tapado({ children, etiqueta, bloque = false }: { children: ReactNode; etiqueta: string; bloque?: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setVer((x) => !x)}
      aria-label={ver ? `Ocultar ${etiqueta}` : `Ver ${etiqueta}`}
      aria-pressed={ver}
      title={ver ? 'Pulsa para ocultar' : 'Pulsa para ver'}
      className={`group relative max-w-full cursor-pointer overflow-hidden rounded-lg text-left align-middle ${bloque ? 'block self-start' : 'inline-flex'}`}
    >
      <span className={`block transition-[filter] duration-200 ${ver ? '' : 'blur-md select-none'}`} aria-hidden={!ver}>
        {children}
      </span>
      {!ver && (
        <span className={`absolute inset-0 flex items-center justify-center gap-1.5 bg-mar/55 font-semibold text-papel group-hover:bg-mar/40 ${bloque ? 'text-sm' : 'text-[0.8125rem]'}`}>
          <Ojo />
          {bloque ? 'Mostrar QR' : 'Mostrar'}
        </span>
      )}
    </button>
  )
}

function Ojo() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
