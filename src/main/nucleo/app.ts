/** Arranca el núcleo: configuración, datos, motor y servidor. Lo usan Electron y el modo sin ventana. */
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import QRCode from 'qrcode'
import type { MensajeCliente, MensajeServidor, Rol, Sistema } from '../../shared/protocolo'
import { MODULOS } from '../../shared/juegos'
import { Ajustes, escribirJson, leerJson, nuevoPin } from './config'
import { Almacen } from './datos'
import { Motor, type EstadoApp } from './motor'
import { Servidor } from './servidor'

export type OpcionesApp = {
  /** Carpeta de datos del usuario (config, caché, partida). */
  dir: string
  /** Carpeta con las pantallas compiladas (dist/web). */
  dirWeb: string
  /** datos.json que va dentro del instalador. */
  datosIncluidos: string | null
  version: string
  /** false para no descargar datos (pruebas). */
  red?: boolean
}

/** IPs de la red local, primero las de casa (192.168.x.x). */
export function ipsLocales(): string[] {
  const ips: string[] = []
  for (const lista of Object.values(networkInterfaces()))
    for (const i of lista ?? []) if (i.family === 'IPv4' && !i.internal) ips.push(i.address)
  const peso = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2)
  return ips.sort((a, b) => peso(a) - peso(b))
}

export async function arrancar(o: OpcionesApp) {
  const ajustes = new Ajustes(o.dir)
  const almacen = new Almacen(o.dir, o.datosIncluidos)
  almacen.cargarLocal()
  let datosJson = JSON.stringify(almacen.datos)

  const rutaPartida = join(o.dir, 'partida.json')
  let servidor: Servidor | undefined
  let qr = { url: '', svg: '' }

  const actualizarDatos = async () => {
    if (o.red === false) return
    await almacen.actualizar(ajustes.valor.urlDatos)
    datosJson = JSON.stringify(almacen.datos)
    motor.refrescar()
  }

  const motor = new Motor({
    modulos: MODULOS,
    datos: () => almacen.datos,
    guardado: leerJson<EstadoApp>(rutaPartida),
    sistema: (a) => {
      if (a.t === 'actualizarDatos') void actualizarDatos()
      if (a.t === 'nuevoPin') {
        ajustes.cambiar({ pin: nuevoPin() })
        void prepararQr().then(() => {
          servidor?.echarRemotos()
          motor.refrescar()
        })
      }
    },
  })

  const urlsPanel = () => ipsLocales().map((ip) => `http://${ip}:${servidor!.puerto}/panel`)

  async function prepararQr() {
    const url = `${urlsPanel()[0] ?? `http://127.0.0.1:${servidor!.puerto}/panel`}?pin=${ajustes.valor.pin}`
    qr = { url, svg: await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) }
  }

  const sistema = (): Sistema => ({
    version: o.version,
    urlsPanel: urlsPanel(),
    urlOverlay: `http://127.0.0.1:${servidor!.puerto}/overlay`,
    pin: ajustes.valor.pin,
    qrPanel: qr.svg,
    pantallas: servidor!.cuenta(),
    datos: almacen.info,
  })

  const vistaPara = (rol: Rol): MensajeServidor => ({
    t: 'vista',
    v: rol === 'control' ? motor.vistaControl(sistema()) : motor.vistaPublica(),
  })

  servidor = new Servidor({
    dirWeb: o.dirWeb,
    puerto: ajustes.valor.puerto,
    pin: () => ajustes.valor.pin,
    datosJson: () => datosJson,
    vistaPara,
    alMensaje: (_c, m: Extract<MensajeCliente, { t: 'accion' }>) => {
      motor.aplicar(typeof m.juego === 'string' ? m.juego : null, m.a)
    },
    alCambiarClientes: () => motor.refrescar(),
  })

  // Guardar la partida (con calma) y avisar a todas las pantallas en cada cambio.
  let guardar: NodeJS.Timeout | undefined
  let pendiente = false
  motor.alCambiar(() => {
    if (!pendiente) {
      pendiente = true
      queueMicrotask(() => {
        pendiente = false
        servidor!.difundir()
      })
    }
    clearTimeout(guardar)
    guardar = setTimeout(() => escribirJson(rutaPartida, motor.estado), 800)
  })

  const puerto = await servidor.escuchar(ajustes.valor.puerto)
  await prepararQr()
  void actualizarDatos()

  return {
    puerto,
    motor,
    almacen,
    ajustes,
    servidor,
    cerrar() {
      clearTimeout(guardar)
      escribirJson(rutaPartida, motor.estado)
      servidor!.cerrar()
    },
  }
}
