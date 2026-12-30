import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos, Personaje } from '../src/shared/datos'
import { MODULOS } from '../src/shared/juegos'
import { Motor } from '../src/main/nucleo/motor'
import type { EstadoAdivina, VistaAdivinaJugador } from '../src/shared/juegos/adivina'
import { todosIguales, type EstadoInt, type VistaIntJugador } from '../src/shared/juegos/interrogatorio'
import type { EstadoCodigo, VistaCodigoJugador, VistaCodigoPublica } from '../src/shared/juegos/codigo'
import { categorias, type EstadoBomba, type VistaBombaJugador } from '../src/shared/juegos/bomba'

const BASE = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
// Para el tablero de 25 hacen falta más personajes: se clonan los de prueba.
const DATOS: Datos = {
  ...BASE,
  personajes: [
    ...BASE.personajes,
    ...Array.from({ length: 30 }, (_, i): Personaje => ({ ...BASE.personajes[i % BASE.personajes.length], id: 100 + i, nombre: `Pirata ${i}`, alias: [], afiliaciones: ['Piratas de Prueba'], dificultad: 1 })),
  ],
}

function sala(juego: string, n: number) {
  let ahora = 1000
  const m = new Motor({ modulos: MODULOS, datos: () => DATOS, ahora: () => ahora, azar: () => 0.3 })
  m.aplicar(null, { t: 'salaAbrir', abierta: true })
  const ids = [...Array(n).keys()].map((i) => `jugador-${1000 + i}`)
  ids.forEach((id, i) => m.entrarJugador(id, `J${i}`))
  m.aplicar(null, { t: 'elegirJuego', id: juego })
  return { m, ids, pasa: (ms: number) => (ahora += ms), e: <T,>() => m.estado.juegos[juego] as T, priv: <T,>(id: string) => m.vistaJugador(id)!.privada as T }
}

describe('Adivina el personaje: entrar, salir y cuaderno', () => {
  it('quien entra tarde se une con un personaje nuevo y se puede quitar a alguien', () => {
    const { m, ids, e, priv } = sala('adivina', 3)
    m.aplicar('adivina', { t: 'empezar' })
    m.entrarJugador('jugador-9', 'Tarde')
    expect(priv<VistaAdivinaJugador>('jugador-9').puedeUnirse).toBe(true)
    m.aplicarJugador('jugador-9', { t: 'unirme' })
    expect(e<EstadoAdivina>().jugadores).toHaveLength(4)
    const nombres = e<EstadoAdivina>().jugadores.map((j) => j.personaje.nombre)
    expect(new Set(nombres).size).toBe(4)
    // J0 oculta al 2 y al 3; se quita al 1: los ocultos se recolocan.
    m.aplicarJugador(ids[0], { t: 'ocultar', i: 2 })
    m.aplicarJugador(ids[0], { t: 'ocultar', i: 3 })
    m.aplicar('adivina', { t: 'quitar', i: 1 })
    expect(e<EstadoAdivina>().jugadores).toHaveLength(3)
    expect(e<EstadoAdivina>().jugadores[0].ocultos).toEqual([1, 2])
  })
  it('el cuaderno es privado y lo escribe el jugador', () => {
    const { m, ids, priv } = sala('adivina', 2)
    m.aplicar('adivina', { t: 'empezar' })
    m.aplicarJugador(ids[0], { t: 'nota', p: '¿Sale antes del time skip?', r: 'si' })
    m.aplicarJugador(ids[0], { t: 'nota', p: '¿Es pirata?', r: 'no' })
    m.aplicarJugador(ids[0], { t: 'cambiarNota', i: 1, r: 'nose' })
    expect(priv<VistaAdivinaJugador>(ids[0]).notas).toEqual([{ p: '¿Sale antes del time skip?', r: 'si' }, { p: '¿Es pirata?', r: 'nose' }])
    expect(priv<VistaAdivinaJugador>(ids[1]).notas).toEqual([])
    expect(JSON.stringify(m.vistaControl({} as never).control.adivina)).not.toContain('time skip')
    expect(JSON.stringify(m.vistaPublica())).not.toContain('time skip')
  })
})

describe('El interrogatorio', () => {
  it('cada uno elige el suyo y los demás lo ven tapado', () => {
    const { m, ids, priv } = sala('interrogatorio', 3)
    m.aplicar('interrogatorio', { t: 'empezar' })
    m.aplicarJugador(ids[0], { t: 'buscar', q: 'zoro' })
    const r = priv<VistaIntJugador>(ids[0]).busqueda
    expect(r[0].nombre).toBe('Roronoa Zoro')
    m.aplicarJugador(ids[0], { t: 'elegir', nombre: r[0].nombre, imagen: r[0].imagen })
    m.aplicarJugador(ids[1], { t: 'elegir', nombre: 'Un personaje inventado' })
    m.aplicarJugador(ids[2], { t: 'azar' })
    expect(priv<VistaIntJugador>(ids[0]).miPersonaje?.nombre).toBe('Roronoa Zoro')
    expect(priv<VistaIntJugador>(ids[1]).jugadores[0].personaje).toBeNull()
    expect(priv<VistaIntJugador>(ids[1]).jugadores[0].elegido).toBe(true)
  })
  it('el cuaderno apunta lo que responde cada uno a mano, y acertar da punto y pregunta extra', () => {
    const { m, ids, e, priv } = sala('interrogatorio', 3)
    m.aplicar('interrogatorio', { t: 'empezar' })
    ids.forEach((id, i) => m.aplicarJugador(id, { t: 'elegir', nombre: `P${i}` }))
    m.aplicarJugador(ids[0], { t: 'nota', p: '¿Tiene fruta?' })
    m.aplicarJugador(ids[0], { t: 'respuesta', i: 0, quien: ids[1], r: 'si' })
    m.aplicarJugador(ids[0], { t: 'respuesta', i: 0, quien: ids[2], r: 'si' })
    // No puede apuntarse a sí mismo.
    expect(m.aplicarJugador(ids[0], { t: 'respuesta', i: 0, quien: ids[0], r: 'si' })).toBe(false)
    const n = priv<VistaIntJugador>(ids[0]).notas[0]
    expect(todosIguales(n, [ids[1], ids[2]])).toBe(true)
    // El dueño marca quién se lo ha acertado.
    m.aplicarJugador(ids[1], { t: 'meHanAcertado', por: ids[0] })
    expect(e<EstadoInt>().jugadores[0].puntos).toBe(1)
    expect(e<EstadoInt>().extra).toBe(true)
    expect(priv<VistaIntJugador>(ids[2]).jugadores[1].personaje?.nombre).toBe('P1')
    m.aplicarJugador(ids[2], { t: 'meHanAcertado', por: ids[0] })
    expect(e<EstadoInt>().fase).toBe('fin')
  })
})

describe('Código secreto', () => {
  it('reparte 9/8/7/1, solo el capitán ve los colores y el turno pasa al fallar', () => {
    const { m, ids, e, priv } = sala('codigo', 4)
    m.aplicarJugador(ids[0], { t: 'equipo', equipo: 'rojo' })
    m.aplicarJugador(ids[1], { t: 'equipo', equipo: 'rojo' })
    m.aplicarJugador(ids[2], { t: 'equipo', equipo: 'azul' })
    m.aplicarJugador(ids[3], { t: 'equipo', equipo: 'azul' })
    m.aplicarJugador(ids[0], { t: 'serCapitan' })
    m.aplicarJugador(ids[2], { t: 'serCapitan' })
    m.aplicar('codigo', { t: 'empezar' })
    const s = e<EstadoCodigo>()
    const cuenta = (c: string) => s.cartas.filter((x) => x.color === c).length
    expect([cuenta(s.empieza), cuenta(s.empieza === 'rojo' ? 'azul' : 'rojo'), cuenta('neutral'), cuenta('bomba')]).toEqual([9, 8, 7, 1])
    expect(priv<VistaCodigoJugador>(ids[0]).cartas.every((c) => c.color)).toBe(true)
    expect(priv<VistaCodigoJugador>(ids[1]).cartas.every((c) => c.color === null)).toBe(true)
    expect((m.vistaPublica().publica as VistaCodigoPublica).cartas.every((c) => c.color === null)).toBe(true)
    const cap = s.turno === 'rojo' ? ids[0] : ids[2]
    const tocador = s.turno === 'rojo' ? ids[1] : ids[3]
    m.aplicarJugador(cap, { t: 'pista', palabra: 'Mar', numero: 2 })
    const neutral = s.cartas.findIndex((c) => c.color === 'neutral')
    m.aplicarJugador(tocador, { t: 'tocar', i: neutral })
    expect(e<EstadoCodigo>().turno).not.toBe(s.turno)
  })
  it('se pueden poner hasta 3 bombas, que salen de las neutrales', () => {
    const { m, e } = sala('codigo', 0)
    m.aplicar('codigo', { t: 'bombas', n: 3 })
    m.aplicar('codigo', { t: 'empezar' })
    const c = e<EstadoCodigo>().cartas
    expect(c.filter((x) => x.color === 'bomba')).toHaveLength(3)
    expect(c.filter((x) => x.color === 'neutral')).toHaveLength(5)
  })
  it('tocar la bomba hace perder', () => {
    const { m, e } = sala('codigo', 0)
    m.aplicar('codigo', { t: 'empezar' })
    m.aplicar('codigo', { t: 'pista', palabra: 'Fuego', numero: 1 })
    m.aplicar('codigo', { t: 'tocar', i: e<EstadoCodigo>().cartas.findIndex((c) => c.color === 'bomba') })
    expect(e<EstadoCodigo>().fase).toBe('fin')
    expect(e<EstadoCodigo>().ganador).not.toBe(e<EstadoCodigo>().turno)
    expect(e<EstadoCodigo>().porBomba).toBe(true)
  })
})

describe('Código secreto con barcos, islas y frutas', () => {
  it('mezcla los tipos elegidos', () => {
    const datos: Datos = {
      ...DATOS,
      barcos: Array.from({ length: 12 }, (_, i) => ({ id: i, nombre: `Barco ${i}`, tipo: null, afiliacion: null, capitanId: null, capitan: null, debutCap: 1, imagen: null, jollyRoger: null })),
      islas: Array.from({ length: 12 }, (_, i) => ({ id: i, nombre: `Isla ${i}`, mar: null, debutCap: 1, imagen: null })),
      frutas: Array.from({ length: 12 }, (_, i) => ({ id: i, nombre: `Fruta ${i}`, tipo: 'Paramecia', usuarios: [], desde: null })),
    }
    const m = new Motor({ modulos: MODULOS, datos: () => datos })
    m.aplicar(null, { t: 'elegirJuego', id: 'codigo' })
    m.aplicar('codigo', { t: 'tipos', tipos: ['personaje', 'barco', 'isla', 'fruta'] })
    m.aplicar('codigo', { t: 'empezar' })
    const c = (m.estado.juegos.codigo as EstadoCodigo).cartas
    expect(c).toHaveLength(25)
    const n = (t: string) => c.filter((x) => x.tipo === t).length
    expect([n('personaje'), n('barco'), n('isla'), n('fruta')].every((k) => k >= 6)).toBe(true)
    expect(new Set(c.map((x) => x.nombre)).size).toBe(25)
  })
})

describe('La bomba', () => {
  it('saca categorías de los datos', () => {
    const c = categorias(DATOS, false)
    expect(c.some((x) => x.texto === 'Miembros de Piratas de Prueba')).toBe(true)
  })
  it('la respuesta tiene que ser de la categoría, sin repetir; al explotar se pierde una vida', () => {
    const { m, ids, e, pasa, priv } = sala('bomba', 2)
    m.aplicar('bomba', { t: 'config', facil: false, vidas: 1 })
    m.aplicar('bomba', { t: 'empezar' })
    // Se fuerza la categoría de prueba.
    const cat = categorias(DATOS, false).find((x) => x.texto === 'Miembros de Piratas de Prueba')!
    ;(m.estado.juegos.bomba as EstadoBomba).categoria = cat
    const tiene = () => ids[e<EstadoBomba>().tiene]
    const primero = tiene()
    expect(m.aplicarJugador(primero, { t: 'responder', texto: 'kaido' })).toBe(true)
    expect(priv<VistaBombaJugador>(primero).fallo?.texto).toContain('no es de esta categoría')
    m.aplicarJugador(primero, { t: 'responder', texto: 'Pirata 3' })
    expect(tiene()).not.toBe(primero)
    m.aplicarJugador(tiene(), { t: 'responder', texto: 'pirata 3' })
    expect(priv<VistaBombaJugador>(tiene()).fallo?.texto).toContain('ya ha salido')
    // Explota.
    const quien = e<EstadoBomba>().tiene
    pasa(200_000)
    const s = MODULOS.find((x) => x.id === 'bomba')!.vencer!(e<EstadoBomba>(), { ...m['ctx'](), ahora: 1e12 } as never) as EstadoBomba
    expect(s.jugadores[quien].vidas).toBe(0)
    expect(s.fase).toBe('fin')
  })
})
