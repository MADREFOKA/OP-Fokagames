import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { MensajeChat } from '../src/shared/chat'
import type { Datos } from '../src/shared/datos'
import type { Efecto } from '../src/shared/juego'
import { RONDAS, seguroAntesDe, titulo } from '../src/shared/juegos/escalera'
import { quizz, type VistaQuizzControl, type VistaQuizzPublica } from '../src/shared/juegos/quizz'
import { yonkoncurso, type VistaYonkoControl, type VistaYonkoPublica } from '../src/shared/juegos/yonkoncurso'
import { elegirPregunta, leerBanco, leerCsv, type Banco, type PreguntaQuizz, type PreguntaYonko } from '../src/shared/preguntas'
import type { VistaControl } from '../src/shared/protocolo'
import { arrancar } from '../src/main/nucleo/app'
import { BancoPreguntas, nombreSeguro } from '../src/main/nucleo/banco'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, 'datos-prueba.json'), 'utf8')) as Datos
const sistema = {} as VistaControl['sistema']

/** CSV de Yonkoncurso con `n` preguntas por nivel; la correcta siempre es la B. */
function csvYonko(n = 3) {
  const filas = ['pregunta,respuesta_a,respuesta_b,respuesta_c,respuesta_d,correcta,dificultad,categoria,info_texto,info_imagen,info_video']
  for (let d = 1; d <= 5; d++) for (let i = 0; i < n; i++) filas.push(`"¿Pregunta ${d}-${i}, con coma?",Mala A,Buena,Mala C,Mala D,B,${d},One Piece,"Texto ""citado""",,`)
  return filas.join('\r\n')
}
const csvQuizz = (n = 3) => ['pregunta,respuesta,dificultad,categoria', ...[1, 2, 3, 4, 5].flatMap((d) => Array.from({ length: n }, (_, i) => `Quizz ${d}-${i},Resp ${d}-${i},${d},OP`))].join('\n')

function banco(n = 3): Banco {
  const y = leerBanco(csvYonko(n))
  const q = leerBanco(csvQuizz(n))
  return { yonkoncurso: y.preguntas as PreguntaYonko[], quizz: q.preguntas as PreguntaQuizz[], roscos: [], usadas: new Set() }
}

describe('CSV de preguntas', () => {
  it('lee comillas, comas dentro, comillas dobles, saltos de línea, BOM y punto y coma', () => {
    expect(leerCsv('\uFEFFa,b\r\n"x, y","di ""hola""\notra"\n\n')).toEqual([['a', 'b'], ['x, y', 'di "hola"\notra']])
    expect(leerCsv('a;b;c\n1;2,5;3')).toEqual([['a', 'b', 'c'], ['1', '2,5', '3']])
  })
  it('reconoce el Yonkoncurso del Fokagames antiguo', () => {
    const l = leerBanco(csvYonko(1) + '\nSin opciones,,,,,B,1,,,,\nMala letra,a,b,c,d,X,1,,,,')
    expect(l.tipo).toBe('yonkoncurso')
    expect(l.preguntas).toHaveLength(5)
    expect(l.errores).toHaveLength(2)
    const p = l.preguntas[0] as PreguntaYonko
    expect(p).toMatchObject({ pregunta: '¿Pregunta 1-0, con coma?', correcta: 1, dificultad: 1, categoria: 'One Piece' })
    expect(p.info.texto).toBe('Texto "citado"')
  })
  it('reconoce Quizz y Pasapalabra (con la Ñ)', () => {
    expect(leerBanco(csvQuizz(1)).tipo).toBe('quizz')
    const r = leerBanco('Letra,Pregunta,Respuesta\nA,Empieza por A: el capitán,Luffy\nñ,Contiene la Ñ: …,Montaña')
    expect(r.tipo).toBe('pasapalabra')
    expect(r.preguntas.map((p) => (p as { letra: string }).letra)).toEqual(['A', 'Ñ'])
  })
  it('el id no cambia si se reordena el CSV', () => {
    const a = leerBanco(csvYonko(2)).preguntas.map((p) => p.id).sort()
    const lineas = csvYonko(2).split('\r\n')
    const b = leerBanco([lineas[0], ...lineas.slice(1).reverse()].join('\n')).preguntas.map((p) => p.id).sort()
    expect(b).toEqual(a)
  })
  it('elige primero las no usadas y, si no quedan, avisa de que repite', () => {
    const lista = banco(2).yonkoncurso.filter((p) => p.dificultad === 3)
    const usadas = new Set([lista[0].id])
    expect(elegirPregunta(lista, 3, usadas, [], () => 0)).toEqual({ p: lista[1], repetida: false })
    expect(elegirPregunta(lista, 3, new Set(lista.map((p) => p.id)), [], () => 0)?.repetida).toBe(true)
    // Las de esta partida nunca se repiten; sin nivel 1, busca el más cercano.
    expect(elegirPregunta(lista, 3, new Set(), lista.map((p) => p.id), () => 0)).toBeNull()
    expect(elegirPregunta(lista, 1, new Set(), [], () => 0)?.p.dificultad).toBe(3)
  })
})

describe('banco en disco', () => {
  it('importa, recuerda las usadas y no deja escribir fuera de la carpeta', () => {
    const dir = mkdtempSync(join(tmpdir(), 'opf-banco-'))
    const b = new BancoPreguntas(join(dir, 'Preguntas'))
    b.cargar()
    expect(b.importar('../../malo.csv', 'esto,no\nes,nada').ok).toBe(false)
    expect(nombreSeguro('..\\..\\Windows\\a<b>.csv')).toBe('ab.csv')
    const r = b.importar('Mis preguntas.csv', csvYonko(2))
    expect(r.ok).toBe(true)
    expect(existsSync(join(dir, 'Preguntas', 'Mis preguntas.csv'))).toBe(true)
    expect(existsSync(join(dir, 'malo.csv'))).toBe(false)
    b.importar('quizz.csv', csvQuizz(1))
    expect(b.info.yonkoncurso.total).toEqual([2, 2, 2, 2, 2])
    expect(b.info.quizz.total).toEqual([1, 1, 1, 1, 1])
    const id = b.banco.yonkoncurso[0].id
    b.marcarUsadas([id])
    const otro = new BancoPreguntas(join(dir, 'Preguntas'))
    otro.cargar()
    expect(otro.banco.usadas.has(id)).toBe(true)
    expect(otro.info.yonkoncurso.libres[0]).toBe(1)
    otro.olvidarUsadas('yonkoncurso')
    expect(otro.info.yonkoncurso.libres[0]).toBe(2)
    // Un CSV editado a mano con Excel (punto y coma) también vale al recargar.
    writeFileSync(join(dir, 'Preguntas', 'excel.csv'), 'pregunta;respuesta;dificultad\nUna;Otra;2')
    otro.cargar()
    expect(otro.info.quizz.total).toEqual([1, 2, 1, 1, 1])
  })
})

function preparar(juego: 'yonkoncurso' | 'quizz', n = 3) {
  let reloj = 1_000_000
  const efectos: Efecto[] = []
  const b = banco(n)
  const usadas = b.usadas as Set<string>
  const m = new Motor({
    modulos: [yonkoncurso, quizz],
    datos: () => DATOS,
    preguntas: () => b,
    ahora: () => reloj,
    azar: () => 0.3,
    efectos: (_j, ef) => {
      efectos.push(...ef)
      for (const e of ef) if (e.t === 'usadas') for (const id of e.ids) usadas.add(id)
    },
  })
  m.aplicar(null, { t: 'elegirJuego', id: juego })
  return {
    m,
    efectos,
    a: (x: object) => m.aplicar(juego, x),
    avanzar: (ms: number) => (reloj += ms),
    control: () => m.vistaControl(sistema).control[juego],
    publica: () => m.vistaPublica().publica,
  }
}

const msg = (usuario: string, texto: string, extra: Partial<MensajeChat> = {}): MensajeChat => ({
  id: `${usuario}-${texto}-${Math.random()}`, plataforma: 'twitch', usuarioId: `id-${usuario}`, usuario, texto, mod: false, sub: false,
  streamer: false, cuando: 0, ...extra,
})

describe('Yonkoncurso', () => {
  const ganarRonda = (t: ReturnType<typeof preparar>) => {
    t.a({ t: 'mostrar' })
    t.a({ t: 'marcar', i: 1 })
    t.a({ t: 'revelar' })
    t.a({ t: 'siguiente' })
  }

  it('OBS no ve la pregunta hasta mostrarla, ni la correcta hasta revelar', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    expect((t.publica() as VistaYonkoPublica).pregunta).toBeNull()
    expect((t.control() as VistaYonkoControl).p?.letra).toBe('B')
    t.a({ t: 'mostrar' })
    const p = t.publica() as VistaYonkoPublica
    expect(p.pregunta?.opciones).toHaveLength(4)
    expect(p.correcta).toBeNull()
    expect(JSON.stringify(p)).not.toContain('"correcta":1')
    t.a({ t: 'marcar', i: 1 })
    t.a({ t: 'revelar' })
    expect((t.publica() as VistaYonkoPublica).correcta).toBe(1)
  })

  it('15 aciertos: Rey de los Piratas, al ranking, y cada pregunta se marca usada', () => {
    const t = preparar('yonkoncurso', 5)
    t.a({ t: 'empezar', concursante: 'Ana' })
    for (let r = 1; r <= 15; r++) {
      expect((t.control() as VistaYonkoControl).ronda).toBe(r)
      expect((t.control() as VistaYonkoControl).p?.dificultad).toBe(RONDAS[r - 1].dificultad)
      ganarRonda(t)
    }
    const e = t.control() as VistaYonkoControl
    expect(e.fase).toBe('fin')
    expect(e.final).toMatchObject({ puntos: 30000, titulo: 'Rey de los Piratas', motivo: 'completo' })
    expect(e.campeones[0]).toMatchObject({ nombre: 'Ana', puntos: 30000 })
    const usadas = t.efectos.flatMap((x) => (x.t === 'usadas' ? x.ids : []))
    expect(new Set(usadas).size).toBe(15)
  })

  it('un fallo acaba con lo asegurado; rendirse también', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    for (let r = 1; r <= 6; r++) ganarRonda(t)
    t.a({ t: 'mostrar' })
    t.a({ t: 'marcar', i: 0 })
    t.a({ t: 'revelar' })
    t.a({ t: 'siguiente' })
    expect((t.control() as VistaYonkoControl).final).toMatchObject({ puntos: 750, titulo: 'Grumete', motivo: 'fallo' })
    t.a({ t: 'empezar', concursante: 'Bea' })
    for (let r = 1; r <= 11; r++) ganarRonda(t)
    t.a({ t: 'rendirse' })
    expect((t.control() as VistaYonkoControl).final).toMatchObject({ puntos: seguroAntesDe(12), motivo: 'rendido' })
    expect(seguroAntesDe(12)).toBe(5000)
    expect((t.control() as VistaYonkoControl).campeones.map((c) => c.nombre)).toEqual(['Bea', 'Ana'])
  })

  it('50/50 quita dos malas; ruleta quita las que salga; nunca la buena', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    t.a({ t: 'mostrar' })
    t.a({ t: 'comodin', c: 'cincuenta' })
    let e = t.control() as VistaYonkoControl
    expect(e.eliminadas).toHaveLength(2)
    expect(e.eliminadas).not.toContain(1)
    expect(t.a({ t: 'marcar', i: e.eliminadas[0] })).toBe(false)
    t.a({ t: 'comodin', c: 'ruleta' })
    e = t.control() as VistaYonkoControl
    expect(e.activo?.t).toBe('ruleta')
    expect(e.eliminadas).not.toContain(1)
    expect(e.usados).toEqual(['cincuenta', 'ruleta'])
    // Usado no se repite; se puede devolver.
    expect(t.a({ t: 'comodin', c: 'cincuenta' })).toBe(false)
    t.a({ t: 'restaurar', c: 'cincuenta' })
    expect((t.control() as VistaYonkoControl).usados).toEqual(['ruleta'])
  })

  it('el cambio solo desde la ronda 5 y da otra pregunta del mismo nivel', () => {
    const t = preparar('yonkoncurso', 5)
    t.a({ t: 'empezar', concursante: 'Ana' })
    expect(t.a({ t: 'comodin', c: 'cambio' })).toBe(false)
    for (let r = 1; r <= 4; r++) ganarRonda(t)
    const antes = (t.control() as VistaYonkoControl).p!.id
    expect(t.a({ t: 'comodin', c: 'cambio' })).toBe(true)
    const e = t.control() as VistaYonkoControl
    expect(e.p!.id).not.toBe(antes)
    expect(e.p!.dificultad).toBe(2)
    expect(e.ronda).toBe(5)
  })

  it('voto del chat: una persona un voto, se cierra solo al acabar el tiempo', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    t.a({ t: 'mostrar' })
    t.a({ t: 'comodin', c: 'voto' })
    t.m.chat(msg('zoro', 'a'))
    t.m.chat(msg('zoro', 'b'))
    t.m.chat(msg('nami', 'B'))
    t.m.chat(msg('usopp', 'hola'))
    let x = (t.publica() as VistaYonkoPublica).activo
    expect(x).toMatchObject({ t: 'voto', abierta: true, total: 2, porOpcion: [0, 2, 0, 0] })
    t.avanzar(31_000)
    t.m.chat(msg('luffy', 'c'))
    x = (t.publica() as VistaYonkoPublica).activo
    expect(x).toMatchObject({ abierta: false, total: 2 })
  })

  it('sacrificio: si falla, timeout al elegido y se repite la ronda; si acierta, se salva', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    ganarRonda(t)
    t.a({ t: 'mostrar' })
    t.a({ t: 'comodin', c: 'sacrificio' })
    expect(t.efectos.some((e) => e.t === 'chat' && e.a.t === 'decir' && e.a.texto.includes('!sacrifico'))).toBe(true)
    t.m.chat(msg('streamer', '!sacrifico', { streamer: true }))
    t.m.chat(msg('chopper', '!SACRIFICO'))
    t.m.chat(msg('chopper', '!sacrifico'))
    expect(((t.control() as VistaYonkoControl).activo as { apuntados: number }).apuntados).toBe(1)
    t.a({ t: 'elegirSacrificado' })
    expect((t.control() as VistaYonkoControl).sacrificado).toMatchObject({ usuario: 'chopper', suerte: 'pendiente' })
    const p1 = (t.control() as VistaYonkoControl).p!.id
    t.a({ t: 'marcar', i: 3 })
    t.a({ t: 'revelar' })
    const timeout = t.efectos.find((e) => e.t === 'chat' && e.a.t === 'timeout')
    expect(timeout).toMatchObject({ a: { t: 'timeout', usuario: 'chopper', usuarioId: 'id-chopper', plataforma: 'twitch', segundos: 3600 } })
    t.a({ t: 'siguiente' })
    const e = t.control() as VistaYonkoControl
    expect(e.fase).toBe('pregunta')
    expect(e.ronda).toBe(2)
    expect(e.p!.id).not.toBe(p1)
    expect(e.sacrificado).toBeNull()
    // Ya usado: no vuelve.
    expect(t.a({ t: 'comodin', c: 'sacrificio' })).toBe(false)
  })

  it('sacrificio sin apuntados devuelve el comodín', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'empezar', concursante: 'Ana' })
    t.a({ t: 'mostrar' })
    t.a({ t: 'comodin', c: 'sacrificio' })
    t.a({ t: 'elegirSacrificado' })
    const e = t.control() as VistaYonkoControl
    expect(e.activo).toBeNull()
    expect(e.usados).toEqual([])
  })

  it('reiniciar el juego guarda el ranking y los ajustes', () => {
    const t = preparar('yonkoncurso')
    t.a({ t: 'ajustes', ajustes: { segundosVoto: 45, comando: '!yo', medios: { bien: { anim: 'bien.webm', sonido: '' } } } })
    t.a({ t: 'empezar', concursante: 'Ana' })
    t.a({ t: 'rendirse' })
    t.m.aplicar(null, { t: 'reiniciarJuego', id: 'yonkoncurso' })
    const e = t.control() as VistaYonkoControl
    expect(e.fase).toBe('preparar')
    expect(e.campeones).toHaveLength(1)
    expect(e.ajustes).toMatchObject({ segundosVoto: 45, comando: '!yo' })
    expect(e.ajustes.medios.bien?.anim).toBe('bien.webm')
  })

  it('sin preguntas no empieza con nada roto', () => {
    const t = preparar('yonkoncurso', 0)
    t.a({ t: 'empezar', concursante: 'Ana' })
    const e = t.control() as VistaYonkoControl
    expect(e.p).toBeNull()
    expect(t.a({ t: 'mostrar' })).toBe(false)
  })

  it('títulos por puntos', () => {
    expect(titulo(0)).toBe('Polizón')
    expect(titulo(749)).toBe('Polizón')
    expect(titulo(750)).toBe('Grumete')
    expect(titulo(29999)).toBe('Yonko')
  })
})

describe('Quizz', () => {
  it('fallar no elimina: otra pregunta de la misma ronda; plantarse se lleva lo ganado', () => {
    const t = preparar('quizz')
    t.a({ t: 'empezar', concursante: 'Ana' })
    t.a({ t: 'mostrar' })
    expect((t.publica() as VistaQuizzPublica).respuesta).toBeNull()
    t.a({ t: 'resolver', acierto: true })
    t.a({ t: 'siguiente' })
    const p2 = (t.control() as VistaQuizzControl).p!.id
    t.a({ t: 'resolver', acierto: false })
    t.a({ t: 'siguiente' })
    let e = t.control() as VistaQuizzControl
    expect(e.ronda).toBe(2)
    expect(e.fallos).toBe(1)
    expect(e.p!.id).not.toBe(p2)
    t.a({ t: 'verRespuesta', ver: true })
    expect((t.publica() as VistaQuizzPublica).respuesta).toBe(e.p!.respuesta)
    t.a({ t: 'plantarse' })
    e = t.control() as VistaQuizzControl
    expect(e.final).toMatchObject({ puntos: 100, motivo: 'plantado' })
  })
  it('15 aciertos completan el Quizz', () => {
    const t = preparar('quizz')
    t.a({ t: 'empezar', concursante: 'Ana' })
    for (let r = 0; r < 15; r++) {
      t.a({ t: 'resolver', acierto: true })
      t.a({ t: 'siguiente' })
    }
    expect((t.control() as VistaQuizzControl).final).toMatchObject({ puntos: 30000, titulo: 'Rey de los Piratas', motivo: 'completo' })
  })
})

describe('subir preguntas y medios por HTTP', () => {
  let app: Awaited<ReturnType<typeof arrancar>>
  let base: string
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'opf-'))
    app = await arrancar({ dir, dirWeb: resolve(__dirname, '../dist/web'), datosIncluidos: resolve(__dirname, 'datos-prueba.json'), version: 'test', red: false })
    base = `http://127.0.0.1:${app.puerto}`
  })
  afterAll(() => app.cerrar())

  it('desde este PC sube; el banco y el panel lo ven', async () => {
    const r = await fetch(`${base}/api/preguntas?nombre=yonko.csv`, { method: 'POST', body: csvYonko(2) })
    const j = (await r.json()) as { ok: boolean; archivo: { preguntas: number } }
    expect(j.ok).toBe(true)
    expect(j.archivo.preguntas).toBe(10)
    expect(app.banco.info.yonkoncurso.total).toEqual([2, 2, 2, 2, 2])
    expect(existsSync(join(dir, 'Preguntas', 'yonko.csv'))).toBe(true)
  })

  it('desde otro aparato hace falta el PIN', async () => {
    app.servidor['o'].esLocal = () => false
    try {
      const sin = await fetch(`${base}/api/preguntas?nombre=x.csv`, { method: 'POST', body: csvQuizz(1) })
      expect(sin.status).toBe(403)
      const con = await fetch(`${base}/api/preguntas?nombre=x.csv`, { method: 'POST', body: csvQuizz(1), headers: { 'X-Pin': app.ajustes.valor.pin } })
      expect(con.status).toBe(200)
    } finally {
      app.servidor['o'].esLocal = undefined
    }
  })

  it('sirve la carpeta Medios sin dejar salir de ella', async () => {
    writeFileSync(join(dir, 'Medios', 'bien.gif'), 'GIF89a')
    const r = await fetch(`${base}/medios/bien.gif`)
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('image/gif')
    expect((await fetch(`${base}/medios/..%2Fconfig.json`)).status).toBe(404)
    expect((await fetch(`${base}/medios/%E0%A4%A`)).status).toBe(400)
  })
})
