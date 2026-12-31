/**
 * Carta del tablero de Código secreto, igual en el móvil y en el panel.
 * Quien sabe los colores (el capitán, o el presentador si no juega) los ve sin tener que fijarse:
 * - de un equipo: borde grueso de su color y un velo de ese color encima; las del propio equipo, más marcadas;
 * - neutral: borde claro, sin velo;
 * - la bomba: borde negro, la imagen oscurecida y una 💣 encima.
 * Destapada: la carta entera del color que era.
 */
import type { Color, Equipo, TipoCarta } from '../../shared/juegos/codigo'
import { ETIQUETA_TIPO, ICONO_TIPO } from './tipos'

export const HEX: Record<Color, string> = { rojo: '#d23545', azul: '#2f72d6', neutral: '#cdbf9e', bomba: '#0a0a0a' }

export function CartaCodigo({
  c,
  propio,
  puedo,
  onTocar,
  grande = false,
}: {
  c: { nombre: string; imagen: string | null; tipo?: TipoCarta; destapada: boolean; color: Color | null }
  /** Equipo de quien mira (para marcar más sus cartas). */
  propio?: Equipo | null
  puedo: boolean
  onTocar: () => void
  grande?: boolean
}) {
  const tipo = c.tipo ?? 'personaje'
  const sabe = !c.destapada && c.color !== null
  const equipo = c.color === 'rojo' || c.color === 'azul'
  const mio = sabe && equipo && c.color === propio
  const borde = sabe ? (c.color === 'neutral' ? `2px solid ${HEX.neutral}99` : `${mio ? 4 : 3}px solid ${c.color === 'bomba' ? '#000' : HEX[c.color!]}`) : undefined
  return (
    <button
      disabled={!puedo}
      onClick={onTocar}
      style={{ border: borde, background: c.destapada && c.color ? HEX[c.color] : undefined }}
      className={`relative overflow-hidden rounded-md text-left font-semibold leading-tight ${grande ? 'text-xs' : 'text-[10px]'} ${c.destapada ? (c.color === 'neutral' ? 'text-[#2b2418]' : 'text-white') : 'bg-white/5'} ${puedo ? 'active:scale-95' : ''}`}
      aria-label={`${c.nombre}${sabe ? ` (${c.color === 'bomba' ? 'bomba' : c.color})` : ''}`}
    >
      {c.imagen ? (
        <img
          src={c.imagen}
          alt=""
          className={`${grande ? 'aspect-[4/3]' : 'aspect-square'} w-full object-cover object-top ${c.destapada ? 'opacity-30' : ''} ${sabe && c.color === 'bomba' ? 'brightness-[0.35] grayscale' : ''}`}
        />
      ) : (
        <span className={`grid ${grande ? 'aspect-[4/3] text-2xl' : 'aspect-square text-xl'} w-full place-items-center`} aria-hidden>
          {ICONO_TIPO[tipo]}
        </span>
      )}
      {/* Velo de color: más fuerte en las de tu equipo. */}
      {sabe && equipo && <span className="pointer-events-none absolute inset-0" style={{ background: HEX[c.color!], opacity: mio ? 0.45 : 0.3 }} aria-hidden />}
      {sabe && c.color === 'bomba' && (
        <span className={`pointer-events-none absolute inset-0 grid place-items-center bg-black/45 ${grande ? 'text-4xl' : 'text-2xl'}`} aria-hidden>
          💣
        </span>
      )}
      {c.destapada && c.color === 'bomba' && (
        <span className={`pointer-events-none absolute inset-0 grid place-items-center ${grande ? 'text-4xl' : 'text-2xl'}`} aria-hidden>
          💥
        </span>
      )}
      {tipo !== 'personaje' && <span className={`absolute left-0.5 top-0.5 rounded bg-black/65 px-1 uppercase text-white ${grande ? 'text-[10px]' : 'text-[8px]'}`}>{ETIQUETA_TIPO[tipo]}</span>}
      <span className={`relative line-clamp-2 min-h-[2.3em] break-words px-1 py-0.5 leading-[1.15] hyphens-auto ${sabe && equipo ? 'text-white' : ''}`} style={sabe && equipo ? { background: `${HEX[c.color!]}cc` } : sabe && c.color === 'bomba' ? { background: '#000', color: '#fff' } : undefined}>
        {c.nombre}
      </span>
    </button>
  )
}
