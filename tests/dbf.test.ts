import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import type { Efecto } from '../src/shared/juego'
import { dbf, type VistaDbfControl, type VistaDbfPublica } from '../src/shared/juegos/dbf'
import { leerBanco, type Banco, type PreguntaDbf } from '../src/shared/preguntas'
import type { VistaControl } from '../src/shared/protocolo'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

const CSV = [
  'saga,arco,pregunta,respuesta,pista,opcion_a,opcion_b,opcion_c,opcion_d,correcta,dificultad,info',
  'East Blue,Romance Dawn,¿Quién da el sombrero a Luffy?,Shanks,Pelirrojo,Shanks,Buggy,Garp,Makino,,2,',
  'East Blue,Orange Town,¿Qué fruta tiene Buggy?,Bara Bara,Se separa,Gomu Gomu,Bara Bara,Mera Mera,Hie Hie,B,2,',
  'East Blue,arlong park,¿Quién tatúa a Nami?,Arlong,,,,,,,3,',
  'Alabasta,Reverse Mountain,¿Cómo se llama la ballena?,Laboon,Grita,,,,,,1,',
  'Alabasta,Alabasta,¿Quién es la princesa?,Vivi,,,,,,,1,',
  'Alabasta,Alabasta,¿Cómo se llama el pato de Vivi?,Karoo,,,,,,,1,',
].join('\n')

function preparar(csv = CSV, datos: Datos = DATOS) {
  const efectos: Efecto[] = []
  const l = leerBanco(csv)
  const b: Banco = { yonkoncurso: [], quizz: [], roscos: [], dbf: l.preguntas as PreguntaDbf[], usadas: new Set() }
  const m = new Motor({ modulos: [dbf], datos: () => datos, preguntas: () => b, azar: () => 0, efectos: (_j, ef) => efectos.push(...ef) })
  m.aplicar(null, { t: 'elegirJuego', id: 'davybackfight' })
  const a = (x: object) => m.aplicar('davybackfight', x)
  return {
    a,
    elegir: (arcoId: number) => a({ t: 'proponerArco', arcoId }) && a({ t: 'confirmarArco' }),
    efectos,
    c: () => m.vistaControl(sistema).control.davybackfight as VistaDbfControl,
    p: () => m.vistaPublica().publica as VistaDbfPublica,
    empezar: (x2Azar = false, sagas = [1, 2]) =>
      a({
        t: 'empezar',
        equipos: [{ nombre: 'Mugis', jugadores: ['Luffy', 'Zoro'] }, { nombre: 'Foxy', jugadores: ['Porche', 'Hamburg'] }],
        rondas: sagas.map((id) => ({ nombre: datos.sagas.find((x) => x.id === id)?.nombre ?? '?', arcos: datos.arcos.filter((r) => r.sagaId === id).map((r) => r.id) })),
        x2Azar,
      }),
  }
}

describe('CSV del Davy Back Fight', () => {
  it('lee pista y opciones; la buena por letra o por coincidir con la respuesta', () => {
    const l = leerBanco(CSV)
    expect(l.tipo).toBe('dbf')
    const [p1, p2, p3] = l.preguntas as PreguntaDbf[]
    expect(p1).toMatchObject({ arco: 'Romance Dawn', pista: 'Pelirrojo', correcta: 0 })
    expect(p2.correcta).toBe(1)
    expect(p3.opciones).toEqual([])
    const malo = leerBanco('arco,pregunta,respuesta,opcion_a,opcion_b,opcion_c,opcion_d\nX,¿?,Nada,a,b,c,d')
    expect((malo.preguntas[0] as PreguntaDbf).opciones).toEqual([])
    expect(malo.errores[0]).toContain('ninguna opción')
  })
})

describe('Davy Back Fight', () => {
  it('elegir arco: se señala, se puede cambiar y se confirma; se puede deshacer', () => {
    const t = preparar()
    t.empezar()
    t.a({ t: 'proponerArco', arcoId: 1 })
    expect(t.p().arcos?.find((x) => x.id === 1)?.propuesta).toBe(true)
    t.a({ t: 'proponerArco', arcoId: 2 })
    t.a({ t: 'confirmarArco' })
    expect(t.c().elecciones).toEqual([{ equipo: 0, arcoId: 2 }])
    t.a({ t: 'deshacerEleccion' })
    expect(t.c()).toMatchObject({ elecciones: [], elige: 0, propuesta: 2 })
    expect(t.a({ t: 'confirmarArco' })).toBe(true)
    expect(t.c().elige).toBe(1)
  })

  it('una ronda por saga: cada equipo elige un arco y contesta su pregunta', () => {
    const t = preparar()
    t.empezar()
    let e = t.c()
    expect(e.fase).toBe('elegir')
    expect(e.sagas.map((s) => s.nombre)).toEqual(['East Blue', 'Alabasta'])
    expect(e.elige).toBe(0)
    t.elegir(3)
    expect(t.elegir(3)).toBe(false) // ya elegido
    t.elegir(2)
    e = t.c()
    expect(e.fase).toBe('responder')
    expect(e.turnos.map((x) => [x.equipo, x.arcoId])).toEqual([[0, 3], [1, 2]])
    // La pregunta es la del arco (sin distinguir mayúsculas).
    expect(e.turnos[0].p?.respuesta).toBe('Arlong')
    expect(e.turnos[0].responde).toBe('Luffy')
    // OBS no ve la pregunta hasta enseñarla, ni la respuesta hasta resolver.
    expect(t.p().turno?.pregunta).toBeNull()
    t.a({ t: 'mostrar' })
    expect(t.p().turno?.pregunta).toBe('¿Quién tatúa a Nami?')
    expect(t.p().turno?.respuesta).toBeNull()
    t.a({ t: 'resolver', acierto: true })
    expect(t.p().turno?.respuesta).toBe('Arlong')
    t.a({ t: 'siguiente' })
    t.a({ t: 'resolver', acierto: false })
    t.a({ t: 'siguiente' })
    e = t.c()
    expect(e.fase).toBe('saga-fin')
    expect(e.equipos.map((q) => q.puntos)).toEqual([1, 0])
    // Elige primero el que va perdiendo.
    t.a({ t: 'siguienteSaga' })
    e = t.c()
    expect(e.sagaIdx).toBe(1)
    expect(e.elige).toBe(1)
  })

  it('el arco x2 vale doble, y el x2 se puede cambiar antes de elegir', () => {
    const t = preparar()
    t.empezar(true)
    let e = t.c()
    expect(e.sagas[0].arcos.filter((x) => x.x2)).toHaveLength(1)
    const x2 = e.sagas[0].arcos.find((x) => x.x2)!.id
    t.a({ t: 'marcarX2', arcoId: x2 })
    t.a({ t: 'marcarX2', arcoId: 2 })
    expect(t.c().sagas[0].arcos.filter((x) => x.x2).map((x) => x.id)).toEqual([2])
    t.elegir(2)
    expect(t.a({ t: 'marcarX2', arcoId: 1 })).toBe(false) // ya se ha empezado a elegir
    // En OBS no se ve cuál es x2.
    expect(JSON.stringify(t.p().arcos)).not.toContain('x2')
    t.elegir(1)
    t.a({ t: 'resolver', acierto: true })
    e = t.c()
    expect(e.equipos[0].puntos).toBe(2)
  })

  it('comodines: pista y opciones solo si la pregunta las tiene, una vez por partida', () => {
    const t = preparar()
    t.empezar()
    t.elegir(1)
    t.elegir(3)
    t.a({ t: 'comodin', c: 'pista' })
    expect(t.p().turno?.pista).toBe('Pelirrojo')
    t.a({ t: 'comodin', c: 'opciones' })
    expect(t.p().turno?.opciones).toEqual(['Shanks', 'Buggy', 'Garp', 'Makino'])
    expect(t.p().turno?.correcta).toBeNull()
    t.a({ t: 'resolver', acierto: true })
    expect(t.p().turno?.correcta).toBe(0)
    t.a({ t: 'siguiente' })
    // Arlong Park no tiene pista ni opciones.
    expect(t.a({ t: 'comodin', c: 'pista' })).toBe(false)
    expect(t.a({ t: 'comodin', c: 'companero' })).toBe(true)
    expect(t.p().turno?.companero).toBe(true)
    expect(t.c().equipos[0].usados).toEqual(['pista', 'opciones'])
    expect(t.c().equipos[1].usados).toEqual(['companero'])
  })

  it('treta: tras el fallo del rival, roba; si acierta suma, si falla resta', () => {
    const t = preparar()
    t.empezar()
    t.elegir(1)
    t.elegir(2)
    expect(t.a({ t: 'comodin', c: 'treta' })).toBe(false) // aún no ha fallado
    t.a({ t: 'comodin', c: 'opciones' })
    t.a({ t: 'resolver', acierto: false })
    t.a({ t: 'comodin', c: 'treta' })
    expect(t.p().turno?.correcta).toBeNull()
    expect(t.p().turno?.respuesta).toBeNull() // no se enseña mientras roban
    expect(t.a({ t: 'siguiente' })).toBe(false) // hay que resolver la treta
    t.a({ t: 'resolverRobo', acierto: false })
    expect(t.c().equipos[1].puntos).toBe(-1)
    t.a({ t: 'siguiente' })
    t.a({ t: 'resolver', acierto: false })
    // Foxy ya usó la treta; Mugis puede usar la suya.
    t.a({ t: 'comodin', c: 'treta' })
    t.a({ t: 'resolverRobo', acierto: true })
    expect(t.c().equipos.map((q) => q.puntos)).toEqual([1, -1])
  })

  it('tarjetas: 4 amarillas y 2 rojas quitan un punto; con roja no juega la saga siguiente', () => {
    const t = preparar()
    t.empezar()
    for (let i = 0; i < 4; i++) t.a({ t: 'tarjeta', equipo: 0, jugador: i % 2 ? 'Zoro' : 'Luffy', tipo: 'amarilla' })
    expect(t.c().equipos[0].puntos).toBe(-1)
    t.a({ t: 'tarjeta', equipo: 1, jugador: 'Porche', tipo: 'roja' })
    expect(t.c().equipos[1].puntos).toBe(0)
    t.a({ t: 'tarjeta', equipo: 1, jugador: 'Hamburg', tipo: 'roja' })
    expect(t.c().equipos[1].puntos).toBe(-1)
    // Saga 1 sigue jugando todo el mundo; en la 2 Porche y Hamburg están fuera.
    t.elegir(1)
    t.elegir(2)
    expect(t.c().turnos[1].responde).toBe('Porche')
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    t.a({ t: 'siguienteSaga' })
    t.elegir(4)
    t.elegir(5)
    const e = t.c()
    const deFoxy = e.turnos.find((x) => x.equipo === 1)!
    expect(deFoxy.responde).toBeNull()
    expect(t.p().equipos[1].fuera).toEqual(['Porche', 'Hamburg'])
    // Rotación: en Mugis ya contestó Luffy, ahora le toca a Zoro.
    expect(e.turnos.find((x) => x.equipo === 0)!.responde).toBe('Zoro')
  })

  it('empate al final: desempate con arcos que no han salido; si no quedan, empate', () => {
    const t = preparar()
    t.empezar(false, [1])
    t.elegir(1)
    t.elegir(2)
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    t.a({ t: 'siguienteSaga' })
    let e = t.c()
    // East Blue solo tiene un arco libre (Arlong Park): no llega para dos, así que es empate.
    expect(e.fase).toBe('fin')
    expect(e.ganador).toBe('empate')

    // Con una saga de cinco arcos sí hay desempate, con los que no han salido.
    const mas = (id: number, nombre: string) => ({ id, sagaId: 1, nombre, orden: id, capInicio: null, capFin: null, imagen: null })
    const u = preparar(CSV, { ...DATOS, arcos: [...DATOS.arcos, mas(7, 'Syrup'), mas(8, 'Baratie')] })
    u.empezar(false, [1])
    const ronda = (a1: number, a2: number, r1: boolean, r2: boolean) => {
      u.elegir(a1)
      u.elegir(a2)
      u.a({ t: 'resolver', acierto: r1 })
      u.a({ t: 'siguiente' })
      u.a({ t: 'resolver', acierto: r2 })
      u.a({ t: 'siguiente' })
      u.a({ t: 'siguienteSaga' })
    }
    ronda(1, 2, true, true)
    e = u.c()
    expect(e).toMatchObject({ fase: 'elegir', desempate: true })
    expect(e.libres.sort()).toEqual([3, 7, 8])
    ronda(3, 7, true, false)
    e = u.c()
    expect(e.fase).toBe('fin')
    expect(e.ganador).toBe(e.equipos[0].puntos > e.equipos[1].puntos ? 0 : 1)
    expect(Math.abs(e.equipos[0].puntos - e.equipos[1].puntos)).toBe(1)
  })

  it('pregunta libre si el arco no tiene preguntas, y se marcan usadas al enseñarlas', () => {
    const t = preparar('arco,pregunta,respuesta\nRomance Dawn,¿Quién?,Shanks\nRomance Dawn,¿Qué?,Sombrero')
    t.empezar()
    t.elegir(1)
    t.elegir(3)
    let e = t.c()
    expect(e.turnos[1].p).toBeNull()
    const primera = e.turnos[0].p!.id
    t.a({ t: 'otraPregunta' })
    expect(t.c().turnos[0].p!.id).not.toBe(primera)
    expect(t.efectos).toEqual([])
    t.a({ t: 'mostrar' })
    expect(t.efectos.filter((x) => x.t === 'usadas')).toHaveLength(1)
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    e = t.c()
    expect(t.p().turno).toMatchObject({ libre: true, pregunta: null })
    t.a({ t: 'resolver', acierto: true })
    expect(t.c().equipos[1].puntos).toBe(1)
  })

  it('reiniciar no rompe y una saga sin arcos no cuenta', () => {
    const t = preparar()
    expect(t.empezar(false, [999])).toBe(false)
    expect(t.a({ t: 'empezar', equipos: [{ nombre: 'A', jugadores: [] }, { nombre: 'B', jugadores: [] }], rondas: [{ nombre: 'Juntas', arcos: [1, 4, 1] }], x2Azar: false })).toBe(true)
    expect(t.c().sagas).toMatchObject([{ nombre: 'Juntas', arcos: [{ id: 1 }, { id: 4 }] }])
    t.a({ t: 'terminar' })
    t.empezar()
    t.a({ t: 'terminar' })
    t.a({ t: 'nuevo' })
    expect(t.c().fase).toBe('preparar')
  })
})
