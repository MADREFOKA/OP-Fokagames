import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import { impostor, recuento, type VistaImpostorControl, type VistaImpostorJugador, type VistaImpostorPublica } from '../src/shared/juegos/impostor'
import { adivina, type VistaAdivinaJugador, type VistaAdivinaPublica } from '../src/shared/juegos/adivina'
import type { VistaControl } from '../src/shared/protocolo'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

function sala(juego: 'impostor' | 'adivina', n: number) {
  const m = new Motor({ modulos: [impostor, adivina], datos: () => DATOS })
  m.aplicar(null, { t: 'salaAbrir', abierta: true })
  const ids = [...Array(n).keys()].map((i) => `jugador-${1000 + i}`)
  ids.forEach((id, i) => m.entrarJugador(id, `J${i}`))
  m.aplicar(null, { t: 'elegirJuego', id: juego })
  return { m, ids }
}

describe('El impostor', () => {
  const priv = (m: Motor, id: string) => m.vistaJugador(id)!.privada as VistaImpostorJugador
  const pub = (m: Motor) => m.vistaPublica().publica as VistaImpostorPublica
  const ctl = (m: Motor) => m.vistaControl(sistema).control.impostor as VistaImpostorControl

  it('necesita 3 jugadores y reparte una carta a cada uno', () => {
    const { m, ids } = sala('impostor', 2)
    m.aplicar('impostor', { t: 'empezar' })
    expect(ctl(m).fase).toBe('lobby')
    m.entrarJugador('jugador-9999', 'Otro')
    m.aplicar('impostor', { t: 'empezar' })
    expect(ctl(m).fase).toBe('ronda')
    const cartas = [...ids, 'jugador-9999'].map((id) => priv(m, id).carta!)
    expect(cartas.filter((c) => c.impostor)).toHaveLength(1)
    // Con pista: el impostor no tiene personaje; los demás, el mismo.
    const inocentes = cartas.filter((c) => !c.impostor)
    expect(new Set(inocentes.map((c) => c.personaje!.nombre)).size).toBe(1)
    expect(cartas.find((c) => c.impostor)!.pista).toBeTruthy()
  })

  it('OBS y el panel no ven las cartas ni a quién vota cada uno', () => {
    const { m, ids } = sala('impostor', 4)
    m.aplicar('impostor', { t: 'empezar' })
    const p = JSON.stringify(pub(m))
    expect(p).not.toMatch(/pista|personaje|impostores/)
    expect(ctl(m).cartas).toEqual([])
    m.aplicar('impostor', { t: 'votar' })
    m.aplicarJugador(ids[0], { t: 'voto', a: 1 })
    expect(pub(m).jugadores[0].votado).toBe(true)
    expect(JSON.stringify(pub(m))).not.toContain('"a":1')
    // Con «ver cartas» el presentador sí las ve.
    m.aplicar('impostor', { t: 'verCartas', ver: true })
    expect(ctl(m).cartas).toHaveLength(4)
  })

  it('votos: no a sí mismo, el último voto cierra, empate no echa a nadie', () => {
    const { m, ids } = sala('impostor', 4)
    m.aplicar('impostor', { t: 'empezar' })
    m.aplicar('impostor', { t: 'votar' })
    expect(m.aplicarJugador(ids[0], { t: 'voto', a: 0 })).toBe(false)
    m.aplicarJugador(ids[0], { t: 'voto', a: 1 })
    m.aplicarJugador(ids[1], { t: 'voto', a: 0 })
    m.aplicarJugador(ids[2], { t: 'voto', a: 1 })
    m.aplicarJugador(ids[3], { t: 'voto', a: 0 })
    expect(ctl(m).fase).toBe('resultado')
    expect(ctl(m).ultimo).toMatchObject({ expulsado: null, empatados: [0, 1] })
    expect(recuento([2, 2, 1])).toEqual({ expulsado: 2 })
  })

  it('echar al impostor da la victoria a los inocentes y enseña la solución', () => {
    const { m, ids } = sala('impostor', 4)
    m.aplicar('impostor', { t: 'empezar' })
    const imp = ids.findIndex((id) => priv(m, id).carta!.impostor)
    m.aplicar('impostor', { t: 'votar' })
    ids.forEach((id, i) => m.aplicarJugador(id, { t: 'voto', a: i === imp ? (imp + 1) % 4 : imp }))
    expect(pub(m).ganan).toBe('inocentes')
    expect(pub(m).jugadores[imp].impostor).toBe(true)
    expect(pub(m).secreto?.nombre).toBeTruthy()
    expect(priv(m, ids[0]).solucion?.impostores).toEqual([imp])
    m.aplicar('impostor', { t: 'otra' })
    expect(ctl(m).partida).toBe(2)
  })

  it('los impostores ganan si igualan a los inocentes', () => {
    const { m, ids } = sala('impostor', 3)
    m.aplicar('impostor', { t: 'empezar' })
    const imp = ids.findIndex((id) => priv(m, id).carta!.impostor)
    const inocente = [0, 1, 2].find((i) => i !== imp)!
    m.aplicar('impostor', { t: 'votar' })
    ids.forEach((id, i) => m.aplicarJugador(id, { t: 'voto', a: i === inocente ? imp : inocente }))
    expect(ctl(m).ganan).toBe('impostores')
  })

  it('2 impostores solo con 6 o más; con parecido recibe otro personaje', () => {
    const { m, ids } = sala('impostor', 6)
    m.aplicar('impostor', { t: 'config', config: { impostores: 2, tipo: 'parecido' } })
    m.aplicar('impostor', { t: 'empezar' })
    const cartas = ids.map((id) => priv(m, id).carta!)
    expect(cartas.filter((c) => c.impostor)).toHaveLength(2)
    const secreto = cartas.find((c) => !c.impostor)!.personaje!.nombre
    for (const c of cartas.filter((x) => x.impostor)) expect(c.personaje!.nombre).not.toBe(secreto)
  })
})

describe('Adivina el personaje', () => {
  const priv = (m: Motor, id: string) => m.vistaJugador(id)!.privada as VistaAdivinaJugador
  const pub = (m: Motor) => m.vistaPublica().publica as VistaAdivinaPublica

  it('cada uno ve los personajes de los demás pero no el suyo', () => {
    const { m, ids } = sala('adivina', 3)
    m.aplicar('adivina', { t: 'empezar' })
    const v = priv(m, ids[0])
    expect(v.miPersonaje).toBeNull()
    expect(v.otros[0]).toMatchObject({ yo: true, personaje: null })
    expect(v.otros[1].personaje?.nombre).toBeTruthy()
    expect(v.otros[2].personaje?.nombre).toBeTruthy()
    // Personajes distintos para cada uno.
    const todos = [priv(m, ids[1]).otros[0].personaje!.nombre, v.otros[1].personaje!.nombre, v.otros[2].personaje!.nombre]
    expect(new Set(todos).size).toBe(3)
  })

  it('ocultar es solo para su pantalla y no puede ocultarse a sí mismo', () => {
    const { m, ids } = sala('adivina', 3)
    m.aplicar('adivina', { t: 'empezar' })
    expect(m.aplicarJugador(ids[0], { t: 'ocultar', i: 0 })).toBe(false)
    m.aplicarJugador(ids[0], { t: 'ocultar', i: 1 })
    expect(priv(m, ids[0]).otros[1].oculto).toBe(true)
    expect(priv(m, ids[2]).otros[1].oculto).toBe(false)
    m.aplicarJugador(ids[0], { t: 'ocultar', i: 1, si: false })
    expect(priv(m, ids[0]).otros[1].oculto).toBe(false)
  })

  it('«lo he acertado» guarda el orden, enseña el suyo y termina cuando aciertan todos', () => {
    const { m, ids } = sala('adivina', 2)
    m.aplicar('adivina', { t: 'empezar' })
    m.aplicarJugador(ids[1], { t: 'acertado' })
    expect(priv(m, ids[1]).acertado).toBe(1)
    expect(priv(m, ids[1]).miPersonaje?.nombre).toBeTruthy()
    expect(pub(m).jugadores[1].acertado).toBe(1)
    m.aplicarJugador(ids[0], { t: 'acertado' })
    expect(pub(m).fase).toBe('fin')
    expect(pub(m).jugadores[0].acertado).toBe(2)
  })

  it('OBS puede no enseñar los personajes hasta que se aciertan', () => {
    const { m, ids } = sala('adivina', 2)
    m.aplicar('adivina', { t: 'verPersonajes', ver: false })
    m.aplicar('adivina', { t: 'empezar' })
    expect(pub(m).jugadores.every((j) => j.personaje === null)).toBe(true)
    m.aplicarJugador(ids[0], { t: 'acertado' })
    expect(pub(m).jugadores[0].personaje).not.toBeNull()
  })
})
