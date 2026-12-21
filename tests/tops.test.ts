import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Datos } from '../src/shared/datos'
import { MAX_TOP, top8, topLibre, type EstadoTop8, type EstadoTopLibre, type VistaTop8Publica, type VistaTopLibrePublica } from '../src/shared/juegos/tops'
import type { VistaControl } from '../src/shared/protocolo'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']
const p = (nombre: string) => ({ nombre, imagen: `https://x/${nombre}.png` })

function preparar(id: 'top8' | 'toplibre') {
  const m = new Motor({ modulos: [top8, topLibre], datos: () => DATOS })
  m.aplicar(null, { t: 'elegirJuego', id })
  return {
    a: (x: object) => m.aplicar(id, x),
    c: () => m.vistaControl(sistema).control[id],
    pub: () => m.vistaPublica().publica,
  }
}

describe('Top 8 a ciegas', () => {
  it('van saliendo de uno en uno; OBS solo ve los que han salido', () => {
    const t = preparar('top8')
    t.a({ t: 'lista', lista: ['Luffy', 'Zoro', 'Nami'].map(p) })
    t.a({ t: 'titulo', titulo: 'Ordena de más fuerte a menos' })
    expect((t.pub() as VistaTop8Publica).actual).toBeNull()
    expect(JSON.stringify(t.pub())).not.toContain('Zoro')
    t.a({ t: 'siguiente' })
    t.a({ t: 'siguiente' })
    const v = t.pub() as VistaTop8Publica
    expect(v.actual).toMatchObject({ nombre: 'Zoro', n: 2 })
    expect(v.salidos?.map((x) => x.nombre)).toEqual(['Luffy', 'Zoro'])
    expect(JSON.stringify(v)).not.toContain('Nami')
    t.a({ t: 'siguiente' })
    expect(t.a({ t: 'siguiente' })).toBe(false)
    t.a({ t: 'anterior' })
    expect((t.c() as EstadoTop8).salidos).toBe(2)
  })

  it('lo que ya ha salido no se mueve ni se quita; lo demás sí', () => {
    const t = preparar('top8')
    t.a({ t: 'lista', lista: ['A', 'B', 'C', 'D'].map(p) })
    t.a({ t: 'siguiente' })
    expect(t.a({ t: 'quitar', i: 0 })).toBe(false)
    expect(t.a({ t: 'mover', i: 1, a: 0 })).toBe(false)
    t.a({ t: 'mover', i: 3, a: 1 })
    t.a({ t: 'quitar', i: 2 })
    expect((t.c() as EstadoTop8).lista.map((x) => x.nombre)).toEqual(['A', 'D', 'C'])
  })

  it('ocultar el grande o la tira, y nombres raros no rompen', () => {
    const t = preparar('top8')
    t.a({ t: 'lista', lista: [p('<b>Luffy</b>'), { nombre: '' }, p('Zoro')] })
    expect((t.c() as EstadoTop8).lista.map((x) => x.nombre)).toEqual(['bLuffy/b', 'Zoro'])
    t.a({ t: 'siguiente' })
    t.a({ t: 'verActual', ver: false })
    t.a({ t: 'verSalidos', ver: false })
    expect(t.pub()).toMatchObject({ actual: null, salidos: null })
    for (let i = 0; i < 30; i++) t.a({ t: 'anadir', item: p(`X${i}`) })
    expect((t.c() as EstadoTop8).lista).toHaveLength(MAX_TOP)
  })
})

describe('Top libre', () => {
  it('se revela del último al primero y lo oculto no se ve en OBS', () => {
    const t = preparar('toplibre')
    t.a({ t: 'puestos', n: 3 })
    ;['Overtaken', 'We Are!', 'Hope'].forEach((n, i) => t.a({ t: 'poner', i, item: { nombre: n, imagen: null } }))
    let v = t.pub() as VistaTopLibrePublica
    expect(v.puestos?.map((x) => x.nombre)).toEqual([null, null, null])
    expect(JSON.stringify(v)).not.toContain('Hope')
    t.a({ t: 'siguiente' })
    v = t.pub() as VistaTopLibrePublica
    expect(v.puestos?.map((x) => x.nombre)).toEqual([null, null, 'Hope'])
    t.a({ t: 'revelar', i: 0, ver: true })
    t.a({ t: 'siguiente' })
    expect((t.pub() as VistaTopLibrePublica).puestos?.map((x) => x.nombre)).toEqual(['Overtaken', 'We Are!', 'Hope'])
    t.a({ t: 'todos', ver: false })
    expect((t.c() as EstadoTopLibre).puestos.every((x) => !x.visible)).toBe(true)
  })

  it('cambiar de puestos conserva los que ya estaban; fallo suena', () => {
    const t = preparar('toplibre')
    t.a({ t: 'poner', i: 0, item: { nombre: 'Uno', imagen: null } })
    t.a({ t: 'puestos', n: 12 })
    t.a({ t: 'puestos', n: 2 })
    expect((t.c() as EstadoTopLibre).puestos.map((x) => x.nombre)).toEqual(['Uno', ''])
    expect((t.pub() as VistaTopLibrePublica).fallo).toBeNull()
    t.a({ t: 'fallo' })
    expect((t.pub() as VistaTopLibrePublica).fallo).toEqual({ n: 1, sonido: 'app:sonidos/mal.ogg' })
  })
})
