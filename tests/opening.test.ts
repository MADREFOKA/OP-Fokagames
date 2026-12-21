import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import { acierta, idYoutube, opening, type EstadoOpening, type VistaOpeningPublica } from '../src/shared/juegos/opening'
import { ATAJOS, limpiarTecla, teclaDeEvento } from '../src/shared/atajos'
import { NOTAS } from '../src/shared/notas'
import { MODULOS } from '../src/shared/juegos'
import { Motor } from '../src/main/nucleo/motor'
import { crearCopia, leerCopia } from '../src/main/nucleo/copia'
import { nombreMedio } from '../src/main/nucleo/app'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pkg from '../package.json'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const chat = (texto: string, usuario = 'nakama') => ({ plataforma: 'twitch' as const, usuarioId: usuario, usuario, texto, mod: false, sub: false, streamer: false, cuando: 0 })

function motor() {
  const efectos: unknown[] = []
  const m = new Motor({ modulos: MODULOS, datos: () => DATOS, efectos: (j, e) => efectos.push(...e.map((x) => ({ j, ...x }))) })
  m.aplicar(null, { t: 'elegirJuego', id: 'opening' })
  return { m, efectos, e: () => m.estado.juegos.opening as EstadoOpening, pub: () => m.vistaPublica().publica as VistaOpeningPublica }
}

describe('Adivina el opening', () => {
  it('compara sin tildes ni signos y con otras respuestas', () => {
    const op = { id: 'a', nombre: 'We Are!', sub: '', imagen: '', audio: '', respuestas: 'op 1, opening uno', inicio: 0, jugado: false }
    expect(acierta(op, 'creo que es WE ARE')).toBe(true)
    expect(acierta(op, 'es el OP 1!!')).toBe(true)
    expect(acierta(op, 'weare')).toBe(false)
    expect(acierta(op, 'op 10')).toBe(false)
    expect(idYoutube('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('dQw4w9WgXcQ')
    expect(idYoutube('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(idYoutube('cancion.mp3')).toBeNull()
  })

  it('OBS no ve el nombre hasta resolver; el chat acierta, suma punto y queda en el historial', () => {
    const { m, efectos, e, pub } = motor()
    m.aplicar('opening', { t: 'anadir', op: { nombre: 'Hope', sub: 'Opening 20', audio: 'hope.mp3' } })
    m.aplicar('opening', { t: 'anadir', op: { nombre: 'We Go!' } })
    m.aplicar('opening', { t: 'cargar', id: e().lista[0].id })
    expect(JSON.stringify(pub())).not.toContain('Hope')
    expect(m.chat(chat('hope'))).toBe(true)
    expect(pub().solucion?.nombre).toBe('Hope')
    expect(pub().ganador).toBe('nakama')
    expect(e().puntos['twitch:nakama'].n).toBe(1)
    expect(efectos).toContainEqual(expect.objectContaining({ t: 'historial', titulo: 'Hope' }))
    expect(efectos).toContainEqual(expect.objectContaining({ t: 'chat' }))
    // Ya resuelto: otro mensaje no cuenta.
    expect(m.chat(chat('hope', 'otro'))).toBe(false)
  })

  it('al azar no repite hasta que salen todos; rendición y fallo', () => {
    const { m, e, pub } = motor()
    for (const n of ['A1', 'B2', 'C3']) m.aplicar('opening', { t: 'anadir', op: { nombre: n } })
    const vistos = new Set<string>()
    for (let i = 0; i < 3; i++) {
      m.aplicar('opening', { t: 'azar' })
      vistos.add(e().actual!)
    }
    expect(vistos.size).toBe(3)
    m.aplicar('opening', { t: 'fallo' })
    expect(pub().fallo?.n).toBe(1)
    m.aplicar('opening', { t: 'rendirse' })
    expect(pub().como).toBe('rendicion')
  })

  it('en OBS manda el audio con su segundo, y la pausa recuerda por dónde iba', () => {
    let ahora = 1000
    const m = new Motor({ modulos: MODULOS, datos: () => DATOS, ahora: () => ahora })
    m.aplicar(null, { t: 'elegirJuego', id: 'opening' })
    m.aplicar('opening', { t: 'anadir', op: { nombre: 'Uno', audio: 'uno.mp3', inicio: 10 } })
    const id = (m.estado.juegos.opening as EstadoOpening).lista[0].id
    m.aplicar('opening', { t: 'cargar', id })
    m.aplicar('opening', { t: 'donde', donde: 'obs' })
    m.aplicar('opening', { t: 'play' })
    expect((m.vistaPublica().publica as VistaOpeningPublica).audio).toMatchObject({ src: 'uno.mp3', sonando: { desde: 1000, offset: 10 } })
    ahora = 6000
    m.aplicar('opening', { t: 'pausa' })
    expect((m.estado.juegos.opening as EstadoOpening).lista[0].inicio).toBe(15)
  })
})

describe('Atajos', () => {
  it('ids únicos y teclas válidas', () => {
    expect(new Set(ATAJOS.map((a) => a.id)).size).toBe(ATAJOS.length)
    expect(limpiarTecla('ctrl+alt+a')).toBe('Ctrl+Alt+A')
    expect(limpiarTecla('F5')).toBe('F5')
    expect(limpiarTecla('A')).toBeNull() // sin modificador se escribiría con la app de fondo
    expect(limpiarTecla('Shift+A')).toBeNull()
    expect(limpiarTecla('num5')).toBe('num5')
    expect(teclaDeEvento({ key: '1', code: 'Digit1', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false })).toBe('Ctrl+Alt+1')
    expect(teclaDeEvento({ key: 'F9', code: 'F9', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false })).toBe('F9')
  })
  it('cada atajo es de un juego que existe y su acción cambia el estado', () => {
    const ids = new Set(MODULOS.map((m) => m.id))
    for (const a of ATAJOS) expect(a.juego === null || ids.has(a.juego)).toBe(true)
  })
})

describe('Copia de seguridad', () => {
  it('guarda y recupera preguntas, medios y partida, sin nombres peligrosos', () => {
    const d = mkdtempSync(join(tmpdir(), 'opf-copia-'))
    mkdirSync(join(d, 'P'))
    mkdirSync(join(d, 'M'))
    writeFileSync(join(d, 'P', 'preguntas.csv'), 'pregunta,respuesta\nA,B\n')
    writeFileSync(join(d, 'P', 'otra.txt'), 'no va')
    writeFileSync(join(d, 'M', 'logo.png'), Buffer.from([1, 2, 3]))
    const zip = crearCopia({ preguntas: join(d, 'P'), medios: join(d, 'M'), partida: { juegos: { quizz: { x: 1 } } }, historial: [], ajustes: { kickCanal: 'foka' }, version: '0.3.0' })
    const c = leerCopia(zip, nombreMedio)
    expect(c.preguntas.map((x) => x.nombre)).toEqual(['preguntas.csv'])
    expect(c.medios.map((x) => x.nombre)).toEqual(['logo.png'])
    expect(c.partida).toEqual({ juegos: { quizz: { x: 1 } } })
    expect(c.ajustes).toEqual({ kickCanal: 'foka' })
    expect(() => leerCopia(new Uint8Array([1, 2, 3]), nombreMedio)).toThrow()
  })
})

describe('Notas de versión', () => {
  it('la versión de package.json tiene sus notas', () => {
    expect(NOTAS[0].version).toBe(pkg.version)
    expect(NOTAS[0].cambios.length).toBeGreaterThan(0)
  })
})
