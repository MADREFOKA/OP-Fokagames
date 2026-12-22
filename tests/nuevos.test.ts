import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import { MODULOS } from '../src/shared/juegos'
import { equipoDelTurno, type EstadoDraft, type VistaDraftPublica } from '../src/shared/juegos/draft'
import { comparar, indiceNombres, type EstadoOdle, type VistaOdlePublica } from '../src/shared/juegos/odle'
import { ordenBueno, puntuar, type EstadoLinea, type VistaLineaJugador } from '../src/shared/juegos/linea'
import { ganadores, leerCantidad, type EstadoRecompensa, type VistaRecompensaPublica } from '../src/shared/juegos/recompensa'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const msg = (texto: string, usuario = 'nakama') => ({ plataforma: 'twitch' as const, usuarioId: usuario, usuario, texto, mod: false, sub: false, streamer: false, cuando: 0 })
function motor(juego: string, jugadores = 0) {
  let ahora = 1000
  const ef: unknown[] = []
  const m = new Motor({ modulos: MODULOS, datos: () => DATOS, ahora: () => ahora, efectos: (_j, e) => ef.push(...e) })
  if (jugadores) {
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    for (let i = 0; i < jugadores; i++) m.entrarJugador(`jugador-${1000 + i}`, `J${i}`)
  }
  m.aplicar(null, { t: 'elegirJuego', id: juego })
  return { m, ef, pasa: (ms: number) => (ahora += ms), e: <T,>() => m.estado.juegos[juego] as T, pub: <T,>() => m.vistaPublica().publica as T }
}

describe('Draft de tripulación', () => {
  it('turnos en serpiente', () => {
    expect([0, 1, 2, 3, 4, 5].map((t) => equipoDelTurno(t, 3, true))).toEqual([0, 1, 2, 2, 1, 0])
    expect([0, 1, 2, 3].map((t) => equipoDelTurno(t, 2, false))).toEqual([0, 1, 0, 1])
  })
  it('no repite personaje ni puesto, deshace y termina con la votación del chat', () => {
    const { m, ef, e, pub } = motor('draft')
    m.aplicar('draft', { t: 'configurar', equipos: ['Ana', 'Beto'], puestos: ['Capitán', 'Cocinero'], serpiente: true })
    m.aplicar('draft', { t: 'empezar' })
    m.aplicar('draft', { t: 'elegir', puesto: 0, fichaje: { nombre: 'Luffy', imagen: null } })
    expect(m.aplicar('draft', { t: 'elegir', puesto: 0, fichaje: { nombre: 'luffy', imagen: null } })).toBe(false)
    m.aplicar('draft', { t: 'elegir', puesto: 0, fichaje: { nombre: 'Kaido', imagen: null } })
    m.aplicar('draft', { t: 'deshacer' })
    expect(pub<VistaDraftPublica>().turnoDe).toBe(1)
    m.aplicar('draft', { t: 'elegir', puesto: 0, fichaje: { nombre: 'Kaido', imagen: null } })
    // Serpiente: vuelve a elegir Beto.
    expect(pub<VistaDraftPublica>().turnoDe).toBe(1)
    m.aplicar('draft', { t: 'elegir', puesto: 1, fichaje: { nombre: 'Sanji', imagen: null } })
    m.aplicar('draft', { t: 'elegir', puesto: 1, fichaje: { nombre: 'Nami', imagen: null } })
    expect(e<EstadoDraft>().fase).toBe('votar')
    m.aplicar('draft', { t: 'votar' })
    m.chat(msg('!2', 'a'))
    m.chat(msg('2', 'b'))
    m.chat(msg('1', 'c'))
    m.aplicar('draft', { t: 'cerrarVoto' })
    expect(e<EstadoDraft>().ganador).toBe(1)
    expect(ef).toContainEqual(expect.objectContaining({ t: 'historial', titulo: 'Gana la tripulación de Beto' }))
  })
})

describe('Kaizokuodle en directo', () => {
  it('reconoce nombres, alias y nombre suelto si no se repite', () => {
    const ix = indiceNombres(DATOS.personajes)
    expect(ix.get('luffy')).toBe(DATOS.personajes.find((p) => p.nombre === 'Monkey D. Luffy')!.id)
    expect(ix.get('roronoa zoro')).toBeDefined()
  })
  it('compara columnas con flechas', () => {
    const [luffy, zoro] = DATOS.personajes
    const c = comparar(zoro, luffy)
    expect(c.Recompensa).toMatchObject({ c: 'no', flecha: 'sube' })
    expect(comparar(luffy, luffy).Recompensa.c).toBe('si')
  })
  it('el chat adivina con espera entre intentos y no repite', () => {
    const { m, ef, pasa, e, pub } = motor('odle')
    const nami = DATOS.personajes.find((p) => p.nombre === 'Nami')!
    m.aplicar('odle', { t: 'nuevo', id: nami.id })
    expect(m.chat(msg('zoro'))).toBe(true)
    expect(m.chat(msg('kaido'))).toBe(false) // espera de 5 s
    expect(m.chat(msg('zoro', 'otro'))).toBe(false) // ya intentado
    expect(m.chat(msg('hola que tal', 'otro'))).toBe(false)
    pasa(6000)
    m.chat(msg('nami'))
    expect(e<EstadoOdle>().fase).toBe('fin')
    expect(pub<VistaOdlePublica>().solucion?.nombre).toBe('Nami')
    expect(pub<VistaOdlePublica>().intentos[0].acierto).toBe(true)
    expect(e<EstadoOdle>().puntos['twitch:nakama'].n).toBe(1)
    expect(ef).toContainEqual(expect.objectContaining({ t: 'chat' }))
  })
})

describe('Ordena la línea temporal', () => {
  it('puntúa por posiciones y da bonus por todo bien', () => {
    const items = [30, 10, 20].map((cap, i) => ({ id: `${i}`, nombre: `${i}`, imagen: null, cap, tipo: 'personaje' as const }))
    expect(ordenBueno(items)).toEqual([1, 2, 0])
    expect(puntuar(items, [1, 2, 0])).toEqual({ bien: 3, puntos: 6 })
    expect(puntuar(items, [1, 0, 2]).bien).toBe(1)
  })
  it('el móvil no ve los capítulos hasta revelar', () => {
    const { m, e } = motor('linea', 2)
    m.aplicar('linea', { t: 'config', cuantos: 4 })
    m.aplicar('linea', { t: 'nueva' })
    const v = m.vistaJugador('jugador-1000')!.privada as VistaLineaJugador
    expect(JSON.stringify(v)).not.toContain('cap')
    const bueno = ordenBueno(e<EstadoLinea>().items)
    m.aplicarJugador('jugador-1000', { t: 'orden', orden: bueno })
    expect(m.aplicarJugador('jugador-1001', { t: 'orden', orden: [0, 0, 1, 2] })).toBe(false)
    m.aplicar('linea', { t: 'revelar' })
    expect(e<EstadoLinea>().puntos['jugador-1000'].n).toBe(e<EstadoLinea>().items.length + 3)
  })
})

describe('¿Cuánto vale su recompensa?', () => {
  it('lee cifras escritas de muchas formas', () => {
    expect(leerCantidad('1500000000')).toBe(1.5e9)
    expect(leerCantidad('1.500.000.000')).toBe(1.5e9)
    expect(leerCantidad('1500 millones')).toBe(1.5e9)
    expect(leerCantidad('1,5 mil millones')).toBe(1.5e9)
    expect(leerCantidad('3000M')).toBe(3e9)
    expect(leerCantidad('1.5b')).toBe(1.5e9)
    expect(leerCantidad('366 mil')).toBe(366000)
    expect(leerCantidad('hola 300')).toBeNull()
  })
  it('gana el más cercano sin pasarse', () => {
    const ap = { a: { nombre: 'A', cantidad: 90, de: 'chat' as const }, b: { nombre: 'B', cantidad: 101, de: 'chat' as const } }
    expect(ganadores(ap, 100, true)).toEqual(['a'])
    expect(ganadores(ap, 100, false)).toEqual(['b'])
  })
  it('móvil y chat apuestan; OBS no ve la cifra hasta revelar', () => {
    const { m, e, pub } = motor('recompensa', 1)
    const luffy = DATOS.personajes[0]
    m.aplicar('recompensa', { t: 'nuevo', id: luffy.id })
    m.aplicarJugador('jugador-1000', { t: 'apostar', cantidad: '2900 millones' })
    m.chat(msg('3100M'))
    expect(pub<VistaRecompensaPublica>().real).toBeNull()
    expect(pub<VistaRecompensaPublica>().apuestas).toBe(2)
    m.aplicar('recompensa', { t: 'revelar' })
    expect(pub<VistaRecompensaPublica>().real).toBe(3e9)
    expect(e<EstadoRecompensa>().puntos['m:jugador-1000'].n).toBe(1)
  })
})

describe('Presentador juega', () => {
  const ctl = (m: Motor, j: string) => m.vistaControl({} as never).control[j] as Record<string, unknown>
  it('Adivina el personaje: el panel no ve personajes y OBS deja de enseñarlos', () => {
    const { m } = motor('adivina', 3)
    m.aplicar('adivina', { t: 'presentadorJuega', si: true })
    m.aplicar('adivina', { t: 'empezar' })
    const c = ctl(m, 'adivina') as { jugadores: { personaje: { nombre: string } }[]; verPersonajes: boolean }
    expect(c.jugadores.every((j) => j.personaje.nombre === '???')).toBe(true)
    expect(c.verPersonajes).toBe(false)
    // Se puede cambiar el de alguien a ciegas.
    expect(m.aplicar('adivina', { t: 'otro', i: 0 })).toBe(true)
  })
  it('Línea, recompensa y Kaizokuodle: lo secreto no llega al panel', () => {
    const l = motor('linea', 1)
    l.m.aplicar('linea', { t: 'presentadorJuega', si: true })
    l.m.aplicar('linea', { t: 'nueva' })
    expect((ctl(l.m, 'linea').bueno as number[]).length).toBe(0)
    expect(JSON.stringify(ctl(l.m, 'linea').items)).not.toMatch(/"cap":[1-9]/)
    const r = motor('recompensa', 1)
    r.m.aplicar('recompensa', { t: 'presentadorJuega', si: true })
    r.m.aplicar('recompensa', { t: 'nuevo', id: 1 })
    r.m.chat(msg('3000M'))
    const cr = ctl(r.m, 'recompensa') as { personajeInfo: { recompensa: number | null }; apuestas: Record<string, { cantidad: number }> }
    expect(cr.personajeInfo.recompensa).toBeNull()
    expect(Object.values(cr.apuestas)[0].cantidad).toBe(0)
    r.m.aplicar('recompensa', { t: 'revelar' })
    expect((ctl(r.m, 'recompensa') as typeof cr).personajeInfo.recompensa).toBe(3e9)
    const o = motor('odle')
    o.m.aplicar('odle', { t: 'presentadorJuega', si: true })
    o.m.aplicar('odle', { t: 'nuevo' })
    expect(ctl(o.m, 'odle').secretoInfo).toBeNull()
  })
})
