import type { VistaPulsadorPublica } from '../../shared/juegos/pulsador'

export function OverlayPulsador({ v }: { v: VistaPulsadorPublica }) {
  if (!v.abierto && !v.orden.length) return null
  const [primero, ...resto] = v.orden
  return (
    <article className="anim-abajo panel absolute bottom-16 left-1/2 w-[860px] -translate-x-1/2 p-8 text-center">
      {primero ? (
        <>
          <p className="text-2xl font-bold uppercase tracking-[0.2em] text-berry">Ha pulsado</p>
          <p key={primero.nombre} className="anim-abajo font-display text-7xl font-extrabold">{primero.nombre}</p>
          {resto.length > 0 && (
            <p className="mt-3 text-2xl text-niebla">
              Después: {resto.slice(0, 5).map((x) => x.nombre).join(' · ')}
            </p>
          )}
        </>
      ) : (
        <p className="font-display text-6xl font-extrabold texto-atardecer">¡Pulsad!</p>
      )}
    </article>
  )
}
