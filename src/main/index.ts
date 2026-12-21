/** Proceso principal de Electron: arranca el núcleo y abre el panel (que se carga desde el servidor local). */
import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import { arrancar } from './nucleo/app'

let ventana: BrowserWindow | null = null
let nucleo: Awaited<ReturnType<typeof arrancar>> | null = null

// Una sola copia abierta: la segunda enfoca la primera.
if (!app.requestSingleInstanceLock()) app.quit()
else
  app.on('second-instance', () => {
    if (!ventana) return
    if (ventana.isMinimized()) ventana.restore()
    ventana.focus()
  })

app.whenReady().then(async () => {
  try {
    nucleo = await arrancar({
      dir: app.getPath('userData'),
      dirWeb: join(__dirname, '../web'),
      datosIncluidos: app.isPackaged ? join(process.resourcesPath, 'datos.json') : join(__dirname, '../../datos/datos.json'),
      version: app.getVersion(),
    })
  } catch (e) {
    const { dialog } = await import('electron')
    dialog.showErrorBox('OP-Fokagames no ha podido arrancar', String((e as Error).message ?? e))
    app.quit()
    return
  }

  ventana = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: 'OP-Fokagames',
    backgroundColor: '#0B1029',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  // Los enlaces que abren otra ventana (ayuda, OBS…) van al navegador del sistema.
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  void ventana.loadURL(`http://127.0.0.1:${nucleo.puerto}/panel`)
  ventana.on('closed', () => (ventana = null))
})

app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => nucleo?.cerrar())
