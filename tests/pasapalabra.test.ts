import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import type { Efecto } from '../src/shared/juego'
import { clasificacion, LETRAS, MEZCLA, pasapalabra, type VistaPasaControl, type VistaPasaPublica } from '../src/shared/juegos/pasapalabra'
import { leerBanco, type Banco, type PreguntaRosco } from '../src/shared/preguntas'
import type { VistaControl } from '../src/shared/protocolo'
import { nombreRosco } from '../src/main/nucleo/banco'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

/** Un rosco con las letras dadas (por defecto, todas). */
const rosco = (quien: string, letras = LETRAS) =>
  leerBanco(['Letra,Pregunta,Respuesta', ...letras.map((l) => `${l},Con la ${l}. Pregunta de ${quien},${quien.toUpperCase()}-${l}`)].join('\n')).preguntas as PreguntaRosco[]

function preparar(roscos: Record<string, PreguntaRosco[]> = { BARBE: rosco('barbe'), FRIGO: rosco('frigo') }) {
  let reloj = 1_000_000
  const efectos: Efecto[] = []
  const b: Banco = { yonkoncurso: [], quizz: [], roscos: Object.entries(roscos).map(([nombre, preguntas]) => ({ nombre, preguntas })), usadas: new Set() }
  const m = new Motor({ modulos: [pasapalabra], datos: () => DATOS, preguntas: () => b, ahora: () => reloj, azar: () => 0, efectos: (_j, ef) => efectos.push(...ef) })
  m.aplicar(null, { t: 'elegirJuego', id: 'pasapalabra' })
  const a = (x: object) => m.aplicar('pasapalabra', x)
  return {
    a,
    efectos,
    avanzar: (ms: number) => (reloj += ms),
    control: () => m.vistaControl(sistema).control.pasapalabra as VistaPasaControl,
    publica: () => m.vistaPublica().publica as VistaPasaPublica,
    marcar: (estado: 'acierto' | 'fallo' | 'pasada', veces = 1) => {
      for (let i = 0; i < veces; i++) a({ t: 'marcar', estado })
    },
  }
}

describe('Pasapalabra', () => {
  it('lee el nombre del invitado del archivo', () => {
    expect(nombreRosco('Preguntas pasapalabra - BARBE.csv')).toBe('BARBE')
    expect(nombreRosco('Mi rosco.csv')).toBe('Mi rosco')
  })

  it('uno solo: el rosco entero con la Ñ, las pasadas vuelven y al final se acaba', () => {
    const t = preparar()
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'BARBE' }], segundos: 0 })
    let e = t.control()
    expect(e.concursantes[0].letras.map((l) => l.letra)).toEqual(LETRAS)
    expect(e.cambioTurno).toBe(true)
    // Hasta «Seguir» no se ve la pregunta en OBS.
    expect(t.publica().pregunta).toBeNull()
    t.a({ t: 'seguir' })
    expect(t.publica().pregunta?.letra).toBe('A')
    expect(JSON.stringify(t.publica())).not.toContain('BARBE-A')
    t.marcar('acierto')
    t.marcar('pasada')
    t.marcar('fallo')
    expect(t.control().pregunta?.letra).toBe('D')
    expect(t.publica().ultima).toMatchObject({ letra: 'C', estado: 'fallo', respuesta: 'BARBE-C' })
    t.marcar('acierto', 24) // D…Z
    e = t.control()
    expect(e.fase).toBe('jugando')
    expect(e.pregunta).toMatchObject({ letra: 'B', estado: 'pasada' })
    t.marcar('acierto')
    e = t.control()
    expect(e.fase).toBe('fin')
    expect(e.clasificacion[0]).toMatchObject({ nombre: 'Ana', aciertos: 26, fallos: 1 })
  })

  it('varios: si acierta sigue, si falla o pasa le toca al siguiente, que sigue donde lo dejó', () => {
    const t = preparar()
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'BARBE' }, { nombre: 'Bea', rosco: 'FRIGO' }], segundos: 0 })
    t.a({ t: 'seguir' })
    t.marcar('acierto')
    expect(t.control().turno).toBe(0)
    t.marcar('pasada')
    let e = t.control()
    expect(e.turno).toBe(1)
    expect(e.cambioTurno).toBe(true)
    // Mientras se espera a «Seguir» no se puede marcar.
    expect(t.a({ t: 'marcar', estado: 'acierto' })).toBe(false)
    t.a({ t: 'seguir' })
    expect(t.control().pregunta?.respuesta).toBe('FRIGO-A')
    t.marcar('fallo')
    e = t.control()
    expect(e.turno).toBe(0)
    t.a({ t: 'seguir' })
    expect(t.control().pregunta?.letra).toBe('C')
  })

  it('el reloj solo corre en el turno de cada uno; sin tiempo, pasa al siguiente', () => {
    const t = preparar()
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'BARBE' }, { nombre: 'Bea', rosco: 'FRIGO' }], segundos: 60 })
    t.avanzar(5000) // parado hasta «Seguir»
    t.a({ t: 'seguir' })
    t.avanzar(20_000)
    t.marcar('pasada')
    t.avanzar(30_000) // esperando al cambio de turno: no corre ninguno
    let e = t.control()
    expect(e.concursantes[0].restanteMs).toBe(40_000)
    expect(e.concursantes[1].restanteMs).toBe(60_000)
    t.a({ t: 'seguir' })
    t.avanzar(61_000)
    e = t.control()
    expect(e.concursantes[1].sinTiempo).toBe(true)
    t.a({ t: 'siguienteTurno' })
    e = t.control()
    expect(e.turno).toBe(0)
    expect(e.concursantes[1].terminado).toBe(true)
    // Ya solo queda Ana: falle o pase, sigue ella.
    t.a({ t: 'seguir' })
    t.marcar('fallo')
    e = t.control()
    expect(e.turno).toBe(0)
    expect(e.cambioTurno).toBe(false)
    // Corregir el reloj
    t.a({ t: 'tiempo', segundos: 10 })
    expect(Math.round(t.control().concursantes[0].restanteMs / 1000)).toBe(50)
  })

  it('deshacer vuelve a la marca anterior con el reloj parado', () => {
    const t = preparar()
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'BARBE' }, { nombre: 'Bea', rosco: 'FRIGO' }], segundos: 60 })
    t.a({ t: 'seguir' })
    t.marcar('fallo')
    expect(t.control().turno).toBe(1)
    t.a({ t: 'deshacer' })
    const e = t.control()
    expect(e.turno).toBe(0)
    expect(e.concursantes[0].letras[0].estado).toBe('pendiente')
    expect(e.concursantes[0].desde).toBeNull()
    expect(e.puedeDeshacer).toBe(false)
  })

  it('saltar a una letra y que las letras sin pregunta no estén', () => {
    const t = preparar({ CORTO: rosco('corto', ['A', 'B', 'Ñ']) })
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'CORTO' }], segundos: 0 })
    t.a({ t: 'seguir' })
    expect(t.control().concursantes[0].letras.map((l) => l.letra)).toEqual(['A', 'B', 'Ñ'])
    t.a({ t: 'irA', i: 2 })
    expect(t.control().pregunta?.letra).toBe('Ñ')
  })

  it('mezcla: no repite pregunta entre concursantes y las marca usadas', () => {
    const t = preparar({ UNO: rosco('uno', ['A', 'B']), DOS: rosco('dos', ['A', 'B']) })
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: MEZCLA }, { nombre: 'Bea', rosco: MEZCLA }], segundos: 0 })
    t.a({ t: 'seguir' })
    const usadas = t.efectos.flatMap((x) => (x.t === 'usadas' ? x.ids : []))
    expect(usadas).toHaveLength(4)
    expect(new Set(usadas).size).toBe(4)
  })

  it('gana quien más acierta y, si empatan, quien menos falla', () => {
    expect(
      clasificacion([
        { nombre: 'Ana', aciertos: 20, fallos: 5 },
        { nombre: 'Bea', aciertos: 20, fallos: 2 },
        { nombre: 'Cai', aciertos: 21, fallos: 6 },
      ]).map((c) => c.nombre),
    ).toEqual(['Cai', 'Bea', 'Ana'])
  })

  it('sin roscos no empieza', () => {
    const t = preparar({})
    expect(t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: MEZCLA }], segundos: 0 })).toBe(false)
  })
})

describe('Pasapalabra con roscos que comparten preguntas', () => {
  it('cada uno tiene su rosco entero aunque haya preguntas iguales', () => {
    const t = preparar({ BARBE: rosco('igual'), FRIGO: rosco('igual') })
    t.a({ t: 'empezar', concursantes: [{ nombre: 'Ana', rosco: 'BARBE' }, { nombre: 'Bea', rosco: 'FRIGO' }], segundos: 0 })
    const e = t.control()
    expect(e.concursantes.map((c) => c.letras.length)).toEqual([27, 27])
    t.a({ t: 'seguir' })
    t.marcar('pasada')
    expect(t.control().turno).toBe(1)
  })
})
