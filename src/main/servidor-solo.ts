/** El núcleo sin Electron, para desarrollo y pruebas: `npm run servidor`. */
import { resolve } from 'node:path'
import { arrancar } from './nucleo/app'

const raiz = resolve(__dirname, '../..')
const dir = process.env.OPF_DIR ?? resolve(raiz, '.dev')

arrancar({
  dir,
  dirWeb: resolve(raiz, 'dist/web'),
  datosIncluidos: process.env.OPF_DATOS ?? resolve(raiz, 'datos/datos.json'),
  version: 'dev',
  red: process.env.OPF_RED !== '0',
}).then((a) => {
  console.log(`Panel:   http://127.0.0.1:${a.puerto}/panel`)
  console.log(`Overlay: http://127.0.0.1:${a.puerto}/overlay`)
  console.log(`PIN:     ${a.ajustes.valor.pin}`)
  const salir = () => {
    a.cerrar()
    process.exit(0)
  }
  process.on('SIGINT', salir)
  process.on('SIGTERM', salir)
})
