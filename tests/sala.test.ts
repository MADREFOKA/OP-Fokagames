import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import type { Datos } from '../src/shared/datos'
import { pulsador, type VistaPulsadorControl, type VistaPulsadorJugador } from '../src/shared/juegos/pulsador'
import { MAX_JUGADORES, leerPeer, limpiarCodigo, limpiarNombre, nombreLibre, type MensajeAJugador } from '../src/shared/sala'
import type { VistaControl } from '../src/shared/protocolo'
import { arrancar } from '../src/main/nucleo/app'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

describe('utilidades de la sala', () => {
  it('limpia nombres y códigos', () => {
    expect(limpiarNombre('  <b>Zoro</b>   el   perdido ')).toBe('bZoro/b el perdido')
    expect(limpiarNombre('x'.repeat(50))).toHaveLength(20)
    expect(limpiarCodigo(' ab-c d ')).toBe('ABCD')
  })
  it('no repite nombres', () => {
    const j = (id: string, nombre: string) => ({ id, nombre, conectado: true })
    expect(nombreLibre([j('a', 'Nami'), j('b', 'Nami 2')], 'Nami', 'c')).toBe('Nami 3')
    expect(nombreLibre([j('a', 'Nami')], 'nami', 'c')).toBe('nami 2')
    // El propio jugador no choca consigo mismo al volver
    expect(nombreLibre([j('a', 'Nami')], 'Nami', 'a')).toBe('Nami')
  })
  it('lee el servidor PeerJS propio', () => {
    expect(leerPeer('')).toBeNull()
    expect(leerPeer('peer.ejemplo.com')).toEqual({ host: 'peer.ejemplo.com', port: 443, path: '/', secure: true })
    expect(leerPeer('http://127.0.0.1:9000/')).toEqual({ host: '127.0.0.1', port: 9000, path: '/', secure: false })
  })
})

describe('sala en el motor', () => {
  const nuevo = () => new Motor({ modulos: [pulsador], datos: () => DATOS })
  it('cerrada no deja entrar; abierta sí, hasta el máximo', () => {
    const m = nuevo()
    expect(m.entrarJugador('jugador-0001', 'Ana')).toBe('cerrada')
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    expect(m.estado.sala.codigo).toMatch(/^[A-Z2-9]{4}$/)
    for (let i = 0; i < MAX_JUGADORES; i++) expect(m.entrarJugador(`jugador-${1000 + i}`, 'Ana')).toBe('ok')
    expect(m.entrarJugador('jugador-otro1', 'Bea')).toBe('llena')
    expect(new Set(m.estado.sala.jugadores.map((j) => j.nombre)).size).toBe(MAX_JUGADORES)
  })
  it('el mismo móvil recupera su sitio aunque se vaya, y al echarlo sale', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    m.entrarJugador('jugador-0001', 'Ana')
    m.salirJugador('jugador-0001')
    expect(m.estado.sala.jugadores[0].conectado).toBe(false)
    m.entrarJugador('jugador-0001', 'Ana')
    expect(m.estado.sala.jugadores).toHaveLength(1)
    expect(m.estado.sala.jugadores[0]).toMatchObject({ nombre: 'Ana', conectado: true })
    m.aplicar(null, { t: 'salaEchar', id: 'jugador-0001' })
    expect(m.esJugador('jugador-0001')).toBe(false)
  })
  it('sala nueva cambia el código y vacía la lista', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    const antes = m.estado.sala.codigo
    m.entrarJugador('jugador-0001', 'Ana')
    m.aplicar(null, { t: 'salaNueva' })
    expect(m.estado.sala.codigo).not.toBe(antes)
    expect(m.estado.sala.jugadores).toHaveLength(0)
  })
  it('al recuperar la partida los jugadores salen como desconectados', () => {
    const m = nuevo()
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    m.entrarJugador('jugador-0001', 'Ana')
    const otro = new Motor({ modulos: [pulsador], datos: () => DATOS, guardado: JSON.parse(JSON.stringify(m.estado)) })
    expect(otro.estado.sala.codigo).toBe(m.estado.sala.codigo)
    expect(otro.estado.sala.jugadores[0]).toMatchObject({ nombre: 'Ana', conectado: false })
  })
})

describe('pulsador', () => {
  const preparar = () => {
    let reloj = 1000
    const m = new Motor({ modulos: [pulsador], datos: () => DATOS, ahora: () => reloj })
    m.aplicar(null, { t: 'elegirJuego', id: 'pulsador' })
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    for (const [id, n] of [['jugador-ana1', 'Ana'], ['jugador-bea1', 'Bea'], ['jugador-cai1', 'Cai']]) m.entrarJugador(id, n)
    return { m, avanzar: (ms: number) => (reloj += ms) }
  }
  const control = (m: Motor) => m.vistaControl(sistema).control.pulsador as VistaPulsadorControl
  it('cerrado no cuenta; abierto guarda el orden una vez por jugador', () => {
    const { m, avanzar } = preparar()
    expect(m.aplicarJugador('jugador-ana1', { t: 'pulsar' })).toBe(false)
    m.aplicar('pulsador', { t: 'abrir' })
    avanzar(300)
    m.aplicarJugador('jugador-bea1', { t: 'pulsar' })
    avanzar(200)
    m.aplicarJugador('jugador-ana1', { t: 'pulsar' })
    m.aplicarJugador('jugador-bea1', { t: 'pulsar' })
    expect(control(m).orden.map((o) => [o.nombre, o.ms])).toEqual([['Bea', 300], ['Ana', 500]])
    expect((m.vistaJugador('jugador-bea1')!.privada as VistaPulsadorJugador).puesto).toBe(1)
    expect((m.vistaJugador('jugador-cai1')!.privada as VistaPulsadorJugador).puesto).toBeNull()
  })
  it('si el primero falla, queda fuera y sigue el siguiente', () => {
    const { m } = preparar()
    m.aplicar('pulsador', { t: 'abrir' })
    m.aplicarJugador('jugador-bea1', { t: 'pulsar' })
    m.aplicarJugador('jugador-ana1', { t: 'pulsar' })
    m.aplicar('pulsador', { t: 'bloquear', id: 'jugador-bea1' })
    expect(control(m).orden.map((o) => o.nombre)).toEqual(['Ana'])
    expect(m.aplicarJugador('jugador-bea1', { t: 'pulsar' })).toBe(false)
    expect((m.vistaJugador('jugador-bea1')!.privada as VistaPulsadorJugador).bloqueado).toBe(true)
  })
  it('acciones raras de un móvil no rompen nada, y uno que no está no juega', () => {
    const { m } = preparar()
    m.aplicar('pulsador', { t: 'abrir' })
    expect(m.aplicarJugador('jugador-ana1', null)).toBe(false)
    expect(m.aplicarJugador('jugador-ana1', { t: 'abrir' })).toBe(false)
    expect(m.aplicarJugador('jugador-nadie', { t: 'pulsar' })).toBe(false)
  })
})

describe('móviles por la red local', () => {
  let app: Awaited<ReturnType<typeof arrancar>>
  let url: string
  beforeAll(async () => {
    const dir = mkdtempSync(join(tmpdir(), 'opf-'))
    app = await arrancar({ dir, dirWeb: resolve(__dirname, '../dist/web'), datosIncluidos: resolve(__dirname, 'datos-prueba.json'), version: 'test', red: false })
    url = `ws://127.0.0.1:${app.puerto}/ws`
  })
  afterAll(() => app.cerrar())

  const conectar = (hola: object) => {
    const ws = new WebSocket(url)
    const llegados: MensajeAJugador[] = []
    ws.on('message', (d) => llegados.push(JSON.parse(String(d))))
    const cuando = async (f: (m: MensajeAJugador) => boolean) => {
      for (let i = 0; i < 100; i++) {
        const m = llegados.find(f)
        if (m) return m
        await new Promise((r) => setTimeout(r, 20))
      }
      throw new Error('no llegó: ' + JSON.stringify(llegados))
    }
    const cerrado = new Promise<void>((r) => ws.on('close', () => r()))
    return new Promise<{ ws: WebSocket; cuando: typeof cuando; cerrado: Promise<void> }>((ok) =>
      ws.on('open', () => {
        ws.send(JSON.stringify({ t: 'hola', ...hola }))
        ok({ ws, cuando, cerrado })
      }),
    )
  }
  const panel = (a: object, juego: string | null = null) => conectar({ rol: 'control' }).then(({ ws }) => {
    ws.send(JSON.stringify({ t: 'accion', juego, a }))
    setTimeout(() => ws.close(), 200)
  })

  it('con la sala cerrada se le dice al móvil', async () => {
    const j = await conectar({ rol: 'jugador', id: 'jugador-lan1', nombre: 'Ana' })
    await j.cuando((m) => m.t === 'rechazado' && m.motivo === 'cerrada')
    await j.cerrado
  })

  it('entra, pulsa, y al echarlo se le avisa y se corta', async () => {
    await panel({ t: 'elegirJuego', id: 'pulsador' })
    await panel({ t: 'salaAbrir', abierta: true })
    await new Promise((r) => setTimeout(r, 250))
    const j = await conectar({ rol: 'jugador', id: 'jugador-lan1', nombre: 'Ana' })
    await j.cuando((m) => m.t === 'vista' && m.v.juego === 'pulsador')
    await panel({ t: 'abrir' }, 'pulsador')
    await j.cuando((m) => m.t === 'vista' && (m.v.privada as VistaPulsadorJugador)?.abierto)
    j.ws.send(JSON.stringify({ t: 'jugar', a: { t: 'pulsar' } }))
    await j.cuando((m) => m.t === 'vista' && (m.v.privada as VistaPulsadorJugador)?.puesto === 1)
    await panel({ t: 'salaEchar', id: 'jugador-lan1' })
    await j.cuando((m) => m.t === 'rechazado' && m.motivo === 'echado')
    await j.cerrado
  })

  it('un id malo no entra', async () => {
    const malo = await conectar({ rol: 'jugador', id: 'x', nombre: 'Ana' })
    await malo.cerrado
  })

  it('un móvil que machaca el botón no tumba nada: lo que sobra se ignora', async () => {
    const j = await conectar({ rol: 'jugador', id: 'jugador-lan2', nombre: 'Bea' })
    await j.cuando((m) => m.t === 'vista')
    for (let i = 0; i < 200; i++) j.ws.send(JSON.stringify({ t: 'jugar', a: { t: 'pulsar' } }))
    // Ana pulsó en la prueba anterior: Bea es la segunda, una sola vez.
    await j.cuando((m) => m.t === 'vista' && (m.v.privada as VistaPulsadorJugador)?.puesto === 2)
    expect(j.ws.readyState).toBe(WebSocket.OPEN)
    j.ws.close()
  })
})
