/** Proceso principal de Electron: arranca el núcleo y abre el panel (que se carga desde el servidor local). */
import { app, BrowserWindow, globalShortcut, net, safeStorage, shell } from 'electron'
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { cofreCifrado, cofreSinCifrar } from './chat/cofre'
import { join } from 'node:path'
import { arrancar } from './nucleo/app'
import { crearActualizador } from './actualizar'

let ventana: BrowserWindow | null = null
let puente: BrowserWindow | null = null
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
      // Tokens de Twitch cifrados con Windows; si el sistema no puede cifrar, se avisa y se guardan sin cifrar.
      cofre: safeStorage.isEncryptionAvailable()
        ? cofreCifrado(app.getPath('userData'), safeStorage, (ruta, datos) => {
            mkdirSync(dirname(ruta), { recursive: true })
            writeFileSync(`${ruta}.tmp`, datos)
            renameSync(`${ruta}.tmp`, ruta)
          })
        : cofreSinCifrar(app.getPath('userData')),
      fetchWeb: (url, init) => net.fetch(String(url), init as RequestInit),
      // Preguntas y Medios en Documentos, donde el presentador los encuentra y edita.
      dirUsuario: join(app.getPath('documents'), 'OP-Fokagames'),
      abrirCarpeta: (ruta) => void shell.openPath(ruta),
      actualizador: crearActualizador(),
      // Atajos que funcionan aunque la ventana activa sea OBS (también los que manda el Stream Deck como teclas).
      teclas: (mapa, alPulsar) => {
        globalShortcut.unregisterAll()
        const fallidas: string[] = []
        for (const [id, tecla] of Object.entries(mapa)) {
          try {
            if (!globalShortcut.register(tecla, () => alPulsar(id))) fallidas.push(id)
          } catch {
            fallidas.push(id)
          }
        }
        return fallidas
      },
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
  const externos = ({ url }: { url: string }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' as const }
  }
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    // «Modo directo»: el mismo panel en una ventana pequeña, siempre encima, para tenerla en una esquina mientras juegas.
    if (url.startsWith(`http://127.0.0.1:${nucleo!.puerto}/panel?compacto`))
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 480,
          height: 820,
          minWidth: 360,
          minHeight: 420,
          title: 'OP-Fokagames · Directo',
          backgroundColor: '#0d121c',
          autoHideMenuBar: true,
          alwaysOnTop: true,
          webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
        },
      }
    return externos({ url })
  })
  ventana.webContents.on('did-create-window', (w) => w.webContents.setWindowOpenHandler(externos))
  void ventana.loadURL(`http://127.0.0.1:${nucleo.puerto}/panel`)
  ventana.on('closed', () => {
    ventana = null
    // Al cerrar el panel se cierra también la ventana de «Modo directo».
    for (const w of BrowserWindow.getAllWindows()) if (w !== puente) w.destroy()
    puente?.destroy()
  })

  // Ventana oculta que conecta los móviles a distancia (PeerJS necesita el WebRTC de Chromium).
  puente = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } })
  void puente.loadURL(`http://127.0.0.1:${nucleo.puerto}/puente`)
  puente.webContents.on('render-process-gone', () => void puente?.loadURL(`http://127.0.0.1:${nucleo!.puerto}/puente`))
})

app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => nucleo?.cerrar())
app.on('will-quit', () => globalShortcut.unregisterAll())
