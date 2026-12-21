import type { VistaPulsadorPublica } from '../../shared/juegos/pulsador'
import { Caja } from './diseno'

export function OverlayPulsador({ v }: { v: VistaPulsadorPublica }) {
  const [primero, ...resto] = v.orden
  return (
    <Caja id="pulsador">
      {v.abierto || v.orden.length ? (
        <article className="ov-entra ov-panel px-8 py-7 text-center">
          {primero ? (
            <>
              <p className="ov-etiqueta text-[22px]">Ha pulsado</p>
              <p key={primero.nombre} className="ov-titulo ov-entra text-[100px]">
                {primero.nombre}
              </p>
              {resto.length > 0 && <p className="ov-suave mt-1 text-[24px]">Después: {resto.slice(0, 5).map((x) => x.nombre).join(' · ')}</p>}
            </>
          ) : (
            <p className="ov-titulo ov-acento text-[90px]">¡Pulsad!</p>
          )}
        </article>
      ) : null}
    </Caja>
  )
}
