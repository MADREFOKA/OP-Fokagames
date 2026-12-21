/**
 * Copia de seguridad en un .zip: preguntas (CSV y usadas), medios, partida (juegos, diseño de OBS, campeones,
 * lista de openings…), historial y ajustes sin secretos (ni PIN ni sesiones del chat).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'

export const VERSION_COPIA = 1
/** Ajustes que viajan en la copia (el PIN y el puerto son de cada PC). */
export const AJUSTES_COPIA = ['urlJugar', 'peer', 'kickCanal', 'kickChatroomId', 'actualizarSola', 'atajos'] as const

export type ContenidoCopia = {
  preguntas: string
  medios: string
  partida: unknown
  historial: unknown
  ajustes: Record<string, unknown>
  version: string
}

const archivos = (dir: string, filtro: (n: string) => boolean) =>
  existsSync(dir) ? readdirSync(dir).filter((n) => filtro(n) && statSync(join(dir, n)).isFile()) : []

export function crearCopia(c: ContenidoCopia): Uint8Array {
  const z: Zippable = {}
  for (const n of archivos(c.preguntas, (n) => /\.csv$/i.test(n) || n === 'usadas.json')) z[`Preguntas/${n}`] = readFileSync(join(c.preguntas, n))
  // Los medios ya vienen comprimidos (imágenes, audio, vídeo): se guardan tal cual, más rápido.
  for (const n of archivos(c.medios, (n) => !n.startsWith('.'))) z[`Medios/${n}`] = [readFileSync(join(c.medios, n)), { level: 0 }]
  z['partida.json'] = strToU8(JSON.stringify(c.partida))
  z['historial.json'] = strToU8(JSON.stringify(c.historial))
  z['ajustes.json'] = strToU8(JSON.stringify(c.ajustes))
  z['copia.json'] = strToU8(JSON.stringify({ app: 'OP-Fokagames', copia: VERSION_COPIA, version: c.version, creada: new Date().toISOString() }))
  return zipSync(z, { level: 6 })
}

export type CopiaLeida = {
  preguntas: { nombre: string; datos: Uint8Array }[]
  medios: { nombre: string; datos: Uint8Array }[]
  partida: unknown
  historial: unknown
  ajustes: Record<string, unknown>
}

/** Lee el zip; falla si no es una copia de OP-Fokagames. Los nombres vienen limpios (sin carpetas). */
export function leerCopia(zip: Uint8Array, nombreMedio: (n: string) => string | null): CopiaLeida {
  let z: Record<string, Uint8Array>
  try {
    z = unzipSync(zip)
  } catch {
    throw new Error('El archivo no es un .zip válido.')
  }
  const json = (n: string) => {
    if (!z[n]) return null
    try {
      return JSON.parse(strFromU8(z[n]))
    } catch {
      return null
    }
  }
  const info = json('copia.json')
  if (info?.app !== 'OP-Fokagames') throw new Error('Este .zip no es una copia de OP-Fokagames.')
  const r: CopiaLeida = { preguntas: [], medios: [], partida: json('partida.json'), historial: json('historial.json'), ajustes: {} }
  for (const [ruta, datos] of Object.entries(z)) {
    const [carpeta, nombre, ...mas] = ruta.split('/')
    if (mas.length || !nombre) continue
    const limpio = basename(nombre)
    if (carpeta === 'Preguntas' && (/^[^/\\]+\.csv$/i.test(limpio) || limpio === 'usadas.json')) r.preguntas.push({ nombre: limpio, datos })
    else if (carpeta === 'Medios') {
      const n = nombreMedio(limpio)
      if (n) r.medios.push({ nombre: n, datos })
    }
  }
  const aj = json('ajustes.json')
  if (aj && typeof aj === 'object') for (const k of AJUSTES_COPIA) if (k in aj) r.ajustes[k] = aj[k]
  return r
}

export function escribirArchivos(dir: string, l: { nombre: string; datos: Uint8Array }[]) {
  mkdirSync(dir, { recursive: true })
  for (const x of l) writeFileSync(join(dir, x.nombre), x.datos)
}
