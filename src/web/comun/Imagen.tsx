import { useState } from 'react'

/** Imagen externa (OPBD guarda URLs de otras webs): si no carga, se enseña la inicial. */
export function Imagen({ src, alt, className = '', sinImagen }: { src: string | null; alt: string; className?: string; sinImagen?: string }) {
  const [rota, setRota] = useState(false)
  if (!src || rota)
    return (
      <div aria-hidden className={`grid place-items-center bg-tinta-2/60 font-display font-bold text-niebla ${className}`}>
        {sinImagen ?? alt.slice(0, 1).toUpperCase()}
      </div>
    )
  return <img src={src} alt={alt} referrerPolicy="no-referrer" loading="lazy" onError={() => setRota(true)} className={`object-cover ${className}`} />
}
