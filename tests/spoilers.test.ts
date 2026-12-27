import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos, Personaje } from '../src/shared/datos'
import { datosEnCap, limpiarSpoilers, personajeEnCap } from '../src/shared/spoilers'
import { MODULOS } from '../src/shared/juegos'
import { Motor } from '../src/main/nucleo/motor'
import type { EstadoOdle } from '../src/shared/juegos/odle'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos

const luffy: Personaje = {
  ...DATOS.personajes[0],
  estado: 'Vivo',
  hist: {
    recompensaBase: 3e9,
    recompensas: [[96, 3e7], [435, 3e8], [903, 1.5e9], [1053, 3e9]],
    afiliaciones: [
      { n: 'Piratas del Sombrero de Paja', d: 1, h: null, a: true },
      { n: 'Gran Flota del Sombrero de Paja', d: 800, h: null, a: true },
    ],
    frutas: [
      { n: 'Gomu Gomu no Mi', t: 'Paramecia', d: null, m: true },
      { n: 'Hito Hito no Mi, Modelo: Nika', t: 'Zoan Mítica', d: 1044, m: false },
    ],
    haki: [['Haki de Observación', 588], ['Haki del Rey', 500], ['Haki de Armadura', null]],
    muerteCap: null,
    alias: [['Sombrero de Paja', 1], ['Joy Boy', 1044], ['Quinto Emperador', null]],
  },
}

describe('Modo sin spoilers', () => {
  it('un personaje tal y como se conoce en un capítulo', () => {
    const p = personajeEnCap(luffy, 600)
    expect(p.recompensa).toBe(3e8)
    expect(p.frutas).toEqual(['Gomu Gomu no Mi'])
    expect(p.frutaTipos).toEqual(['Paramecia'])
    expect(p.haki).toEqual(['Haki de Observación', 'Haki del Rey'])
    expect(p.afiliaciones).toEqual(['Piratas del Sombrero de Paja'])
    expect(p.alias).toEqual(['Sombrero de Paja'])
    const q = personajeEnCap(luffy, 1100)
    expect(q.frutas).toEqual(['Hito Hito no Mi, Modelo: Nika'])
    expect(q.recompensa).toBe(3e9)
    expect(personajeEnCap(luffy, 50).recompensa).toBeNull()
  })
  it('la muerte solo se sabe a partir de su capítulo', () => {
    const ace = { ...luffy, estado: 'Fallecido', hist: { ...luffy.hist, muerteCap: 574, afiliaciones: [{ n: 'Piratas de Barbablanca', d: 150, h: null, a: false, f: true }] } }
    expect(personajeEnCap(ace, 500)).toMatchObject({ estado: 'Vivo', afiliaciones: ['Piratas de Barbablanca'] })
    expect(personajeEnCap(ace, 600)).toMatchObject({ estado: 'Fallecido', afiliaciones: [] })
  })
  it('solo quedan personajes, arcos e islas que ya han salido', () => {
    const d = datosEnCap(DATOS, 5)
    expect(d.personajes.every((p) => (p.debutCap ?? 99999) <= 5)).toBe(true)
    expect(d.personajes.length).toBeLessThan(DATOS.personajes.length)
    expect(d.arcos.every((a) => (a.capInicio ?? 99999) <= 5 && (a.capFin ?? 0) <= 5)).toBe(true)
  })
  it('se limpia el ajuste', () => {
    expect(limpiarSpoilers({ activo: true, cap: '300' })).toEqual({ activo: true, cap: 300 })
    expect(limpiarSpoilers({ cap: -4 })).toEqual({ activo: false, cap: 1 })
  })
  it('los juegos usan los datos del capítulo', () => {
    const m = new Motor({ modulos: MODULOS, datos: () => DATOS })
    m.aplicar(null, { t: 'spoilers', spoilers: { activo: true, cap: 3 } })
    m.aplicar(null, { t: 'elegirJuego', id: 'odle' })
    const permitidos = DATOS.personajes.filter((p) => (p.debutCap ?? 99999) <= 3).map((p) => p.id)
    for (let i = 0; i < 10; i++) {
      m.aplicar('odle', { t: 'dificultad', d: 5 })
      m.aplicar('odle', { t: 'nuevo' })
      expect(permitidos).toContain((m.estado.juegos.odle as EstadoOdle).secreto)
    }
    expect(m.datosVisibles().personajes.length).toBe(permitidos.length)
  })
})
