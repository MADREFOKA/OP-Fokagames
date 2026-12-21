/**
 * Actualizaciones de la app desde GitHub Releases (las publica el workflow «Instalador de Windows» con cada
 * etiqueta vX.Y.Z). Descarga el instalador nuevo en segundo plano y lo instala al pulsar «Reiniciar y actualizar»
 * o al cerrar la app.
 */
import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { Actualizador } from './nucleo/app'
import type { InfoActualizacion } from '../shared/protocolo'

type Info = Omit<InfoActualizacion, 'auto'>

export function crearActualizador(): Actualizador {
  // En desarrollo (sin instalar) no hay nada que actualizar.
  if (!app.isPackaged) return { buscar() {}, instalar() {}, info: () => ({ estado: 'no-disponible' }), alCambiar() {} }

  let info: Info = { estado: 'parado' }
  let aviso = () => {}
  let ultimoProgreso = 0
  const poner = (x: Info) => {
    info = { ...x, buscado: x.buscado ?? info.buscado }
    aviso()
  }

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => poner({ estado: 'buscando', buscado: Date.now() }))
  autoUpdater.on('update-not-available', () => poner({ estado: 'al-dia' }))
  autoUpdater.on('update-available', (u) => poner({ estado: 'descargando', version: u.version, progreso: 0 }))
  autoUpdater.on('download-progress', (p) => {
    // Sin inundar el panel: cada 2 %.
    if (Math.abs(p.percent - ultimoProgreso) < 2) return
    ultimoProgreso = p.percent
    poner({ ...info, estado: 'descargando', progreso: Math.round(p.percent) })
  })
  autoUpdater.on('update-downloaded', (u) => poner({ estado: 'lista', version: u.version }))
  autoUpdater.on('error', (e) => poner({ estado: 'error', error: textoError(e) }))

  return {
    buscar() {
      if (info.estado === 'buscando' || info.estado === 'descargando' || info.estado === 'lista') return
      ultimoProgreso = 0
      autoUpdater.checkForUpdates().catch((e) => poner({ estado: 'error', error: textoError(e) }))
    },
    instalar() {
      if (info.estado !== 'lista') return
      // Instala sin preguntar y vuelve a abrir la app.
      setImmediate(() => autoUpdater.quitAndInstall(true, true))
    },
    info: () => info,
    alCambiar(fn) {
      aviso = fn
    },
  }
}

function textoError(e: unknown) {
  const m = String((e as Error)?.message ?? e)
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|net::ERR/i.test(m)) return 'Sin conexión con GitHub. Prueba más tarde.'
  if (/404|latest\.yml/i.test(m)) return 'Todavía no hay ninguna versión publicada.'
  return m.split('\n')[0].slice(0, 200)
}
