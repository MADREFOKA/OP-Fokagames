/**
 * Perfil del streamer: su nombre, su logo y su color. Se ve en el panel, en la página de los móviles y en el
 * tema de OBS (el color). Así cada streamer usa la app con su marca.
 */
export type Perfil = {
  /** Nombre del canal o del programa («Madrefoka», «El podcast pirata»). */
  nombre: string
  /** Logo: archivo de Medios, URL o vacío (el emblema de la app). */
  logo: string
  /** Color principal (botones del panel y acento de OBS). */
  color: string
  /** Enlaces del canal, para la pantalla de los móviles. */
  twitch: string
  kick: string
}

export const PERFIL_DEFECTO: Perfil = { nombre: '', logo: '', color: '#e23a4c', twitch: '', kick: '' }

/** Lo que ve el asistente de la primera vez. */
export type PrimeraVez = { asistente: boolean; tour: boolean }
export const PRIMERA_VEZ_DEFECTO: PrimeraVez = { asistente: false, tour: false }

const hex = (x: unknown) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : null)
const txt = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const canal = (x: unknown) => txt(x, 40).replace(/^@/, '').replace(/[^\w.-]/g, '')

export function limpiarPerfil(x: unknown, base: Perfil = PERFIL_DEFECTO): Perfil {
  const p = (x && typeof x === 'object' ? x : {}) as Partial<Perfil>
  return {
    nombre: p.nombre !== undefined ? txt(p.nombre, 40) : base.nombre,
    logo: p.logo !== undefined ? txt(p.logo, 500) : base.logo,
    color: (p.color !== undefined ? hex(p.color) : null) ?? base.color,
    twitch: p.twitch !== undefined ? canal(p.twitch) : base.twitch,
    kick: p.kick !== undefined ? canal(p.kick) : base.kick,
  }
}

export const limpiarPrimeraVez = (x: unknown): PrimeraVez => {
  const p = (x && typeof x === 'object' ? x : {}) as Partial<PrimeraVez>
  return { asistente: p.asistente === true, tour: p.tour === true }
}

/** Colores para elegir en el asistente (el primero es el de la app). */
export const COLORES_PERFIL = ['#e23a4c', '#f08a24', '#e8b631', '#2fa86b', '#2f9fd0', '#5b6cf0', '#9b5cf0', '#e0569b']
