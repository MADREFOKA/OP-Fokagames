/** Dónde se guardan los tokens de Twitch y Kick. En la app, cifrados con Windows (DPAPI) vía Electron. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { escribirJson, leerJson } from '../nucleo/config'

export type Secretos = Record<string, unknown>

export type Cofre = {
  leer(): Secretos
  guardar(s: Secretos): void
}

/** Cofre sin cifrar, solo para desarrollo y pruebas (`npm run servidor`). */
export function cofreSinCifrar(dir: string): Cofre {
  const ruta = join(dir, 'secretos-dev.json')
  return {
    leer: () => leerJson<Secretos>(ruta) ?? {},
    guardar: (s) => escribirJson(ruta, s),
  }
}

/** Cofre cifrado con las funciones de cifrado del sistema que le pase Electron (safeStorage). */
export function cofreCifrado(
  dir: string,
  cifrar: { encryptString(t: string): Buffer; decryptString(b: Buffer): string },
  escribir: (ruta: string, datos: Buffer) => void,
): Cofre {
  const ruta = join(dir, 'secretos.bin')
  return {
    leer() {
      try {
        return existsSync(ruta) ? (JSON.parse(cifrar.decryptString(readFileSync(ruta))) as Secretos) : {}
      } catch (e) {
        console.warn('[cofre] no se pudieron leer los secretos:', (e as Error).message)
        return {}
      }
    },
    guardar: (s) => escribir(ruta, cifrar.encryptString(JSON.stringify(s))),
  }
}
