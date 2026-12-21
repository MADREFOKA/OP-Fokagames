import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { buscar, crearIndice } from '../src/shared/buscador'
import type { Datos } from '../src/shared/datos'
import { fichas, type VistaFichas } from '../src/shared/juegos/fichas'
import type { MensajeServidor, VistaControl, VistaPublica } from '../src/shared/protocolo'
import { arrancar } from '../src/main/nucleo/app'
import { validarDatos } from '../src/main/nucleo/datos'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos

describe('buscador', () => {
  const indice = crearIndice(DATOS)
  it('encuentra por nombre, sin acentos ni mayúsculas', () => {
    expect(buscar(indice, 'zoro')[0].nombre).toBe('Roronoa Zoro')
    expect(buscar(indice, 'NAMI')[0].nombre).toBe('Nami')
  })
  it('encuentra por alias y epíteto', () => {
    expect(buscar(indice, 'sombrero de paja')[0].nombre).toBe('Monkey D. Luffy')
    expect(buscar(indice, 'rey del infierno')[0].nombre).toBe('Roronoa Zoro')
  })
  it('filtra por tipo', () => {
    expect(buscar(indice, 'sunny', { tipos: ['barco'] }).map((r) => r.nombre)).toEqual(['Thousand Sunny'])
    expect(buscar(indice, 'alabasta', { tipos: ['isla'] })).toHaveLength(1)
  })
  it('vacío no devuelve nada', () => expect(buscar(indice, '  ')).toEqual([]))
})

describe('motor y fichas', () => {
  const nuevo = () => new Motor({ modulos: [fichas], datos: () => DATOS })
  it('la vista pública no enseña la ficha hasta que se muestra', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'elegirJuego', id: 'fichas' })
    m.aplicar('fichas', { t: 'elegir', ref: { tipo: 'personaje', id: 2 } })
    expect((m.vistaPublica().publica as VistaFichas).ficha).toBeNull()
    const sistema = {} as VistaControl['sistema']
    expect((m.vistaControl(sistema).control.fichas as VistaFichas).ficha?.titulo).toBe('Roronoa Zoro')
    m.aplicar('fichas', { t: 'mostrar' })
    const f = (m.vistaPublica().publica as VistaFichas).ficha!
    expect(f.titulo).toBe('Roronoa Zoro')
    expect(f.lineas.find(([k]) => k === 'Recompensa')?.[1]).toContain('1.111.000.000')
  })
  it('ignora acciones raras y juegos que no existen', () => {
    const m = nuevo()
    expect(m.aplicar('fichas', null)).toBe(false)
    expect(m.aplicar('fichas', { t: 'nada' })).toBe(false)
    expect(m.aplicar('noexiste', { t: 'mostrar' })).toBe(false)
    expect(m.aplicar(null, { t: 'elegirJuego', id: 'noexiste' })).toBe(false)
    // mostrar sin ficha elegida no cambia nada
    expect(m.aplicar('fichas', { t: 'mostrar' })).toBe(false)
  })
  it('recupera la partida guardada', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'elegirJuego', id: 'fichas' })
    m.aplicar('fichas', { t: 'rotulo', texto: 'Hola' })
    const otro = new Motor({ modulos: [fichas], datos: () => DATOS, guardado: JSON.parse(JSON.stringify(m.estado)) })
    expect(otro.estado.juego).toBe('fichas')
    expect((otro.vistaControl({} as VistaControl['sistema']).control.fichas as VistaFichas).rotulo).toBe('Hola')
  })
  it('un rótulo vacío no se enseña', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'elegirJuego', id: 'fichas' })
    m.aplicar('fichas', { t: 'verRotulo', visible: true })
    expect((m.vistaPublica().publica as VistaFichas).rotuloVisible).toBe(false)
  })
})

describe('validarDatos', () => {
  it('rechaza lo que no es un datos.json', () => {
    expect(validarDatos(null)).toBeNull()
    expect(validarDatos({ hola: 1 })).toBeNull()
  })
  it('acepta uno antiguo sin barcos', () => {
    const d = validarDatos({ personajes: [], generado: 'x' })!
    expect(d.barcos).toEqual([])
  })
})

describe('servidor', () => {
  let app: Awaited<ReturnType<typeof arrancar>>
  let url: string
  beforeAll(async () => {
    const dir = mkdtempSync(join(tmpdir(), 'opf-'))
    app = await arrancar({ dir, dirWeb: resolve(__dirname, '../dist/web'), datosIncluidos: resolve(__dirname, 'datos-prueba.json'), version: 'test', red: false })
    url = `ws://127.0.0.1:${app.puerto}/ws`
  })
  afterAll(() => app.cerrar())

  const abrir = (hola: object) =>
    new Promise<{ ws: WebSocket; primero: MensajeServidor; siguiente: () => Promise<MensajeServidor> }>((ok, mal) => {
      const ws = new WebSocket(url)
      const cola: MensajeServidor[] = []
      const esperando: ((m: MensajeServidor) => void)[] = []
      ws.on('message', (d) => {
        const m = JSON.parse(String(d))
        const f = esperando.shift()
        if (f) f(m)
        else cola.push(m)
      })
      const siguiente = () => new Promise<MensajeServidor>((r) => (cola.length ? r(cola.shift()!) : esperando.push(r)))
      ws.on('open', async () => {
        ws.send(JSON.stringify({ t: 'hola', ...hola }))
        ok({ ws, primero: await siguiente(), siguiente })
      })
      ws.on('error', mal)
    })

  it('el panel local entra sin PIN y ve el sistema', async () => {
    const { ws, primero } = await abrir({ rol: 'control' })
    expect(primero.t).toBe('vista')
    const v = (primero as { v: VistaControl }).v
    expect(v.sistema.datos.personajes).toBe(5)
    expect(v.sistema.qrPanel).toContain('<svg')
    ws.close()
  })

  it('una acción del panel llega al overlay', async () => {
    const panel = await abrir({ rol: 'control' })
    const obs = await abrir({ rol: 'publica' })
    panel.ws.send(JSON.stringify({ t: 'accion', juego: null, a: { t: 'elegirJuego', id: 'fichas' } }))
    let m: MensajeServidor
    do m = await obs.siguiente()
    while ((m as { v: VistaPublica }).v.juego !== 'fichas')
    panel.ws.send(JSON.stringify({ t: 'accion', juego: 'fichas', a: { t: 'elegir', ref: { tipo: 'barco', id: 2 } } }))
    panel.ws.send(JSON.stringify({ t: 'accion', juego: 'fichas', a: { t: 'mostrar' } }))
    do m = await obs.siguiente()
    while (!((m as { v: VistaPublica }).v.publica as VistaFichas)?.ficha)
    expect(((m as { v: VistaPublica }).v.publica as VistaFichas).ficha?.titulo).toBe('Thousand Sunny')
    panel.ws.close()
    obs.ws.close()
  })

  it('el overlay no puede mandar acciones', async () => {
    const obs = await abrir({ rol: 'publica' })
    const antes = app.motor.estado
    obs.ws.send(JSON.stringify({ t: 'accion', juego: null, a: { t: 'elegirJuego', id: null } }))
    await new Promise((r) => setTimeout(r, 100))
    expect(app.motor.estado).toBe(antes)
    obs.ws.close()
  })

  it('sirve las pantallas y no deja salir de la carpeta web', async () => {
    const base = `http://127.0.0.1:${app.puerto}`
    expect((await fetch(`${base}/overlay`)).status).toBe(200)
    expect((await fetch(`${base}/panel`)).headers.get('content-type')).toContain('text/html')
    expect((await fetch(`${base}/..%2F..%2Fpackage.json`)).status).toBe(404)
    const d = await (await fetch(`${base}/datos.json`)).json()
    expect(d.personajes).toHaveLength(5)
  })
})

describe('PIN de la tablet', () => {
  it('sin PIN o con PIN malo no entra; con el bueno sí; bloquea tras 5 fallos', async () => {
    const { Servidor } = await import('../src/main/nucleo/servidor')
    const s = new Servidor({
      dirWeb: resolve(__dirname, '../dist/web'), puerto: 0, pin: () => '123456', datosJson: () => '{}',
      alMensaje: () => {}, alCambiarClientes: () => {},
      vistaPara: () => ({ t: 'error', texto: 'vista' }), esLocal: () => false,
    })
    const puerto = await s.escuchar(48900)
    const probar = (hola: object) =>
      new Promise<string>((ok) => {
        const ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`)
        ws.on('open', () => ws.send(JSON.stringify({ t: 'hola', ...hola })))
        ws.on('message', (d) => { ok(JSON.parse(String(d)).t); ws.close() })
      })
    expect(await probar({ rol: 'control' })).toBe('rechazado')
    expect(await probar({ rol: 'control', pin: '000000' })).toBe('rechazado')
    expect(await probar({ rol: 'control', pin: '123456' })).toBe('error') // = entró y recibió su vista
    expect(await probar({ rol: 'publica' })).toBe('error') // el overlay no necesita PIN
    for (let i = 0; i < 5; i++) await probar({ rol: 'control', pin: '999999' })
    expect(await probar({ rol: 'control', pin: '123456' })).toBe('rechazado') // bloqueado un minuto
    s.cerrar()
  })
})
