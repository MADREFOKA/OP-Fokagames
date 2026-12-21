import { atajo, limpiarTecla } from '../../shared/atajos'
/** Configuración de la app, en un JSON dentro de la carpeta de datos del usuario. */
import { randomInt } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export type Config = {
  /** Puerto del servidor local (panel, tablet, OBS). */
  puerto: number
  /** PIN para entrar al panel desde otro dispositivo de la red. */
  pin: string
  /** De dónde se descargan los datos de OPBD. */
  urlDatos: string
  /** Client ID de la app de Twitch (es público; cada uno puede poner el suyo). */
  twitchClientId: string
  /** Canal de Kick para conectarse solo al abrir. */
  kickCanal: string
  kickChatroomId: number
  /** Página pública para los móviles (GitHub Pages). */
  urlJugar: string
  /** Servidor PeerJS propio (vacío = el público de PeerJS). Formato host:puerto[/ruta]. */
  peer: string
  /** Buscar actualizaciones de la app al abrirla. */
  actualizarSola: boolean
  /** Teclas de los atajos (id del atajo → tecla, p. ej. «F5» o «Ctrl+Alt+1»). */
  atajos: Record<string, string>
}

/** Solo atajos que existen y teclas válidas, sin repetir tecla. */
export function limpiarAtajos(x: unknown): Record<string, string> {
  const r: Record<string, string> = {}
  if (!x || typeof x !== 'object') return r
  const usadas = new Set<string>()
  for (const [id, t] of Object.entries(x as Record<string, unknown>)) {
    const k = limpiarTecla(t)
    if (!k || !atajo(id) || usadas.has(k)) continue
    usadas.add(k)
    r[id] = k
  }
  return r
}

export const URL_DATOS = 'https://madrefoka.github.io/OP-Fokagames/datos.json'
export const TWITCH_CLIENT_ID = 'hoozyp7pd2ywaqa7ewvclyucw6r3un'
export const URL_JUGAR = 'https://madrefoka.github.io/OP-Fokagames/directo/jugar.html'

export const nuevoPin = () => String(randomInt(0, 1_000_000)).padStart(6, '0')

const porDefecto = (): Config => ({ puerto: 4800, pin: nuevoPin(), urlDatos: URL_DATOS, twitchClientId: TWITCH_CLIENT_ID, kickCanal: '', kickChatroomId: 0, urlJugar: URL_JUGAR, peer: '', actualizarSola: true, atajos: {} })

/** Escribe primero en un temporal y luego lo renombra: si se va la luz no queda un archivo a medias. */
export function escribirJson(ruta: string, valor: unknown) {
  mkdirSync(dirname(ruta), { recursive: true })
  const tmp = `${ruta}.tmp`
  writeFileSync(tmp, JSON.stringify(valor, null, 2))
  renameSync(tmp, ruta)
}

export function leerJson<T>(ruta: string): T | null {
  try {
    return existsSync(ruta) ? (JSON.parse(readFileSync(ruta, 'utf8')) as T) : null
  } catch (e) {
    console.warn(`[config] no se pudo leer ${ruta}:`, (e as Error).message)
    return null
  }
}

function validar(leida: Partial<Config>): Config {
  const base = porDefecto()
  return {
    puerto: Number.isInteger(leida.puerto) && leida.puerto! > 1023 && leida.puerto! < 65536 ? leida.puerto! : base.puerto,
    pin: typeof leida.pin === 'string' && /^\d{6}$/.test(leida.pin) ? leida.pin : base.pin,
    urlDatos: typeof leida.urlDatos === 'string' && /^https?:\/\//.test(leida.urlDatos) ? leida.urlDatos : base.urlDatos,
    twitchClientId: typeof leida.twitchClientId === 'string' && /^[a-z0-9]{20,40}$/.test(leida.twitchClientId) ? leida.twitchClientId : base.twitchClientId,
    kickCanal: typeof leida.kickCanal === 'string' ? leida.kickCanal.slice(0, 40) : '',
    kickChatroomId: Number.isInteger(leida.kickChatroomId) && leida.kickChatroomId! > 0 ? leida.kickChatroomId! : 0,
    urlJugar: typeof leida.urlJugar === 'string' && /^https?:\/\//.test(leida.urlJugar) ? leida.urlJugar : base.urlJugar,
    peer: typeof leida.peer === 'string' ? leida.peer.trim() : '',
    actualizarSola: leida.actualizarSola !== false,
    atajos: limpiarAtajos(leida.atajos),
  }
}

export class Ajustes {
  private ruta: string
  valor: Config

  constructor(dir: string) {
    this.ruta = join(dir, 'config.json')
    this.valor = validar(leerJson<Partial<Config>>(this.ruta) ?? {})
    this.guardar()
  }

  /** Ajustes que vienen de fuera (una copia de seguridad): se comprueban como al leerlos del disco. */
  restaurar(parcial: Partial<Config>) {
    this.valor = validar({ ...this.valor, ...parcial })
    this.guardar()
  }

  cambiar(parcial: Partial<Config>) {
    this.valor = { ...this.valor, ...parcial }
    this.guardar()
  }

  private guardar() {
    escribirJson(this.ruta, this.valor)
  }
}

export { leerPeer } from '../../shared/sala'
