import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import { cajasDe, ELEMENTOS, limpiarDiseno, TEMA_DEFECTO, TEMAS } from '../src/shared/diseno'
import { MODULOS } from '../src/shared/juegos'
import type { VistaControl } from '../src/shared/protocolo'
import { arrancar, nombreMedio } from '../src/main/nucleo/app'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

describe('diseño de OBS', () => {
  it('cada juego con overlay tiene sus elementos colocables', () => {
    for (const m of MODULOS) expect(ELEMENTOS[m.id], m.id).toBeDefined()
  })

  it('guarda colores, posición, tamaño y visibilidad; y se restablece', () => {
    const m = new Motor({ modulos: MODULOS, datos: () => DATOS })
    m.aplicar(null, { t: 'elegirJuego', id: 'yonkoncurso' })
    m.aplicar(null, { t: 'disenoTema', tema: { acento: '#FF0000', opacidad: 0.5, panel: 'rojo' } })
    m.aplicar(null, { t: 'disenoCaja', juego: 'yonkoncurso', id: 'pregunta', caja: { x: 100, y: 900, escala: 1.25 } })
    m.aplicar(null, { t: 'disenoCaja', juego: 'yonkoncurso', id: 'comodines', caja: { visible: false } })
    expect(m.aplicar(null, { t: 'disenoCaja', juego: 'yonkoncurso', id: 'nada', caja: { x: 1 } })).toBe(false)
    const p = m.vistaPublica()
    expect(p.diseno.tema).toMatchObject({ acento: '#ff0000', opacidad: 0.5, panel: TEMA_DEFECTO.panel })
    expect(p.diseno.cajas.pregunta).toMatchObject({ x: 100, y: 900, escala: 1.25, visible: true, w: 1060 })
    expect(p.diseno.cajas.comodines.visible).toBe(false)
    // Se recuerda al volver a abrir la app.
    const otro = new Motor({ modulos: MODULOS, datos: () => DATOS, guardado: JSON.parse(JSON.stringify(m.estado)) })
    expect(otro.vistaControl(sistema).diseno.juegos.yonkoncurso.pregunta).toEqual({ x: 100, y: 900, escala: 1.25 })
    m.aplicar(null, { t: 'disenoReiniciar', juego: 'yonkoncurso', id: 'pregunta' })
    expect(m.vistaPublica().diseno.cajas.pregunta.x).toBe(ELEMENTOS.yonkoncurso[0].x)
    expect(m.vistaPublica().diseno.cajas.comodines.visible).toBe(false)
    m.aplicar(null, { t: 'disenoTema', tema: TEMAS[2].tema, base: true })
    expect(m.vistaPublica().diseno.tema).toEqual({ ...TEMAS[2].tema, volumen: 80 })
  })

  it('valores raros no rompen nada', () => {
    const d = limpiarDiseno({ tema: { opacidad: 9, esquinas: -3 }, juegos: { nada: {}, quizz: { pregunta: { x: 'a', escala: 99 }, raro: { x: 1 } } } })
    expect(d.tema).toMatchObject({ opacidad: 1, esquinas: 0 })
    expect(d.juegos).toEqual({ quizz: { pregunta: { x: 0, escala: 3 } } })
    expect(cajasDe(d, 'quizz').pregunta.escala).toBe(3)
  })

  it('probar un medio desde el panel llega a OBS', () => {
    const m = new Motor({ modulos: MODULOS, datos: () => DATOS })
    m.aplicar(null, { t: 'probarMedio', src: 'app:sonidos/bien.ogg' })
    expect(m.vistaPublica().prueba).toEqual({ src: 'app:sonidos/bien.ogg', n: 1 })
  })
})

describe('subir medios', () => {
  let app: Awaited<ReturnType<typeof arrancar>>
  let base: string
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'opf-'))
    app = await arrancar({ dir, dirWeb: resolve(__dirname, '../dist/web'), datosIncluidos: resolve(__dirname, 'datos-prueba.json'), version: 'test', red: false })
    base = `http://127.0.0.1:${app.puerto}`
  })
  afterAll(() => app.cerrar())

  it('solo tipos de imagen, vídeo o sonido y sin salir de la carpeta', () => {
    expect(nombreMedio('..\\\\..\\\\bien.wav')).toBe('bien.wav')
    expect(nombreMedio('virus.exe')).toBeNull()
    expect(nombreMedio('.oculto.png')).toBeNull()
  })

  it('se sube, aparece en la lista y se sirve; los de la app también', async () => {
    const r = await fetch(`${base}/api/medios?nombre=${encodeURIComponent('mi sonido.wav')}`, { method: 'POST', body: new Uint8Array([82, 73, 70, 70]) })
    expect(await r.json()).toEqual({ ok: true, nombre: 'mi sonido.wav' })
    expect(existsSync(join(dir, 'Medios', 'mi sonido.wav'))).toBe(true)
    expect(app.motor.vistaControl(app.sistema()).sistema.medios.archivos).toContain('mi sonido.wav')
    expect((await fetch(`${base}/medios/mi%20sonido.wav`)).status).toBe(200)
    expect((await fetch(`${base}/api/medios?nombre=a.exe`, { method: 'POST', body: 'x' }).then((x) => x.json())).ok).toBe(false)
    expect((await fetch(`${base}/sonidos/bien.ogg`)).status).toBe(200)
    expect((await fetch(`${base}/comodines/voto.jpg`)).headers.get('content-type')).toContain('jpeg')
  })
})
