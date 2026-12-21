/**
 * Diseño de lo que sale en OBS: un tema común (colores, transparencia, esquinas) y, por juego, dónde va cada
 * elemento, de qué tamaño y si se enseña. Se edita en el panel (página Diseño) arrastrando sobre la vista previa.
 */

export type Tema = {
  /** Fondo de los recuadros. */
  panel: string
  /** 0 = transparente, 1 = opaco. */
  opacidad: number
  borde: string
  /** Color de realce: letras de opción, rondas, títulos pequeños. */
  acento: string
  texto: string
  suave: string
  acierto: string
  fallo: string
  /** Radio de las esquinas en px. */
  esquinas: number
  /** Desenfocar lo que hay detrás de los recuadros (efecto cristal). */
  cristal: boolean
  /** Sonidos de acierto, fallo y comodines. */
  sonidos: boolean
}

export type Caja = { x: number; y: number; escala: number; visible: boolean }
export type Ancla = 'arriba' | 'abajo' | 'centro'
export type Elemento = Caja & { id: string; nombre: string; w: number; h: number; ancla: Ancla }

export type Diseno = { tema: Tema; juegos: Record<string, Record<string, Partial<Caja>>> }

export const TEMAS: { nombre: string; tema: Tema }[] = [
  {
    nombre: 'Clásico',
    tema: { panel: '#060a16', opacidad: 0.88, borde: '#e8a020', acento: '#e8a020', texto: '#ffffff', suave: '#8aa2c8', acierto: '#22c55e', fallo: '#ef4444', esquinas: 10, cristal: true, sonidos: true },
  },
  {
    nombre: 'Rojo',
    tema: { panel: '#1a0608', opacidad: 0.9, borde: '#e8394a', acento: '#ff5a5f', texto: '#ffffff', suave: '#d9a3a8', acierto: '#22c55e', fallo: '#ffb020', esquinas: 6, cristal: true, sonidos: true },
  },
  {
    nombre: 'Claro',
    tema: { panel: '#f6f4ee', opacidad: 0.94, borde: '#1b2240', acento: '#c2410c', texto: '#111827', suave: '#52607a', acierto: '#15803d', fallo: '#b91c1c', esquinas: 6, cristal: false, sonidos: true },
  },
  {
    nombre: 'Cristal',
    tema: { panel: '#0b1029', opacidad: 0.45, borde: '#ffffff', acento: '#7dd3fc', texto: '#ffffff', suave: '#cbd5e1', acierto: '#34d399', fallo: '#f87171', esquinas: 14, cristal: true, sonidos: true },
  },
  {
    nombre: 'TV',
    tema: { panel: '#0d1117', opacidad: 0.96, borde: '#0d1117', acento: '#f7bd45', texto: '#ffffff', suave: '#9aa4b2', acierto: '#16a34a', fallo: '#dc2626', esquinas: 0, cristal: false, sonidos: true },
  },
]

export const TEMA_DEFECTO: Tema = TEMAS[0].tema

const HEX = /^#[0-9a-f]{6}$/i
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def
}

export function limpiarTema(t: unknown, base: Tema = TEMA_DEFECTO): Tema {
  const o = (t ?? {}) as Partial<Record<keyof Tema, unknown>>
  const color = (k: keyof Tema) => (typeof o[k] === 'string' && HEX.test(o[k] as string) ? (o[k] as string).toLowerCase() : (base[k] as string))
  return {
    panel: color('panel'),
    opacidad: num(o.opacidad ?? base.opacidad, 0, 1, base.opacidad),
    borde: color('borde'),
    acento: color('acento'),
    texto: color('texto'),
    suave: color('suave'),
    acierto: color('acierto'),
    fallo: color('fallo'),
    esquinas: Math.round(num(o.esquinas ?? base.esquinas, 0, 40, base.esquinas)),
    cristal: typeof o.cristal === 'boolean' ? o.cristal : base.cristal,
    sonidos: typeof o.sonidos === 'boolean' ? o.sonidos : base.sonidos,
  }
}

export function limpiarCaja(c: unknown): Partial<Caja> {
  const o = (c ?? {}) as Partial<Record<keyof Caja, unknown>>
  const r: Partial<Caja> = {}
  if (o.x !== undefined) r.x = Math.round(num(o.x, -1920, 3840, 0))
  if (o.y !== undefined) r.y = Math.round(num(o.y, -1080, 2160, 0))
  if (o.escala !== undefined) r.escala = Math.round(num(o.escala, 0.2, 3, 1) * 100) / 100
  if (typeof o.visible === 'boolean') r.visible = o.visible
  return r
}

export const DISENO_VACIO: Diseno = { tema: TEMA_DEFECTO, juegos: {} }

export function limpiarDiseno(d: unknown): Diseno {
  const o = (d ?? {}) as Partial<Diseno>
  const juegos: Diseno['juegos'] = {}
  for (const [j, cajas] of Object.entries(o.juegos ?? {})) {
    if (!ELEMENTOS[j] || !cajas || typeof cajas !== 'object') continue
    juegos[j] = {}
    for (const [id, c] of Object.entries(cajas)) if (ELEMENTOS[j].some((e) => e.id === id)) juegos[j][id] = limpiarCaja(c)
  }
  return { tema: limpiarTema(o.tema), juegos }
}

/** Posición final de cada elemento: la guardada encima de la de por defecto. */
export function cajasDe(d: Diseno, juego: string): Record<string, Elemento> {
  const r: Record<string, Elemento> = {}
  for (const e of ELEMENTOS[juego] ?? []) r[e.id] = { ...e, ...(d.juegos[juego]?.[e.id] ?? {}) }
  return r
}

const el = (id: string, nombre: string, x: number, y: number, w: number, h: number, ancla: Ancla = 'arriba', visible = true): Elemento => ({ id, nombre, x, y, w, h, ancla, escala: 1, visible })
/** Centrado en horizontal. */
const cx = (w: number) => Math.round((1920 - w) / 2)

/** Elementos que se pueden colocar en cada juego. `w` es el ancho real; `h`, el alto aproximado (para el editor). */
export const ELEMENTOS: Record<string, Elemento[]> = {
  fichas: [el('ficha', 'Ficha', 64, 1016, 760, 300, 'abajo'), el('rotulo', 'Rótulo', 920, 1016, 936, 90, 'abajo')],
  votacion: [el('votacion', 'Votación', 1136, 64, 720, 460), el('sorteo', 'Sorteo', cx(900), 1016, 900, 160, 'abajo')],
  pulsador: [el('pulsador', 'Pulsador', cx(860), 1016, 860, 200, 'abajo')],
  yonkoncurso: [
    el('pregunta', 'Pregunta y respuestas', cx(1060), 1048, 1060, 330, 'abajo'),
    el('comodines', 'Comodines', 1388, 40, 512, 100),
    el('voto', 'Voto del chat', 1686, 540, 210, 260, 'centro'),
    el('llamada', 'Llamada', 24, 540, 180, 200, 'centro'),
    el('sacrificio', 'Sacrificio', cx(370), 420, 370, 230, 'centro'),
    el('ruleta', 'Ruleta', cx(360), 260, 360, 240, 'centro'),
    el('explicacion', 'Explicación de la respuesta', 40, 60, 560, 420),
    el('final', 'Resultado final', cx(900), 540, 900, 360, 'centro'),
    el('campeones', 'Campeones', cx(900), 540, 900, 600, 'centro'),
    el('escalera', 'Escalera de puntos', 1580, 160, 300, 640, 'arriba', false),
  ],
  quizz: [
    el('pregunta', 'Pregunta', cx(1060), 1048, 1060, 260, 'abajo'),
    el('explicacion', 'Explicación de la respuesta', 40, 60, 560, 420),
    el('final', 'Resultado final', cx(900), 540, 900, 360, 'centro'),
    el('campeones', 'Campeones', cx(900), 540, 900, 600, 'centro'),
    el('escalera', 'Escalera de puntos', 1580, 160, 300, 640, 'arriba', false),
  ],
  pasapalabra: [
    el('rosco', 'Rosco', 40, 1040, 530, 530, 'abajo'),
    el('pregunta', 'Pregunta', 640, 1040, 1240, 200, 'abajo'),
    el('turno', 'Cambio de turno', 640, 1040, 1240, 200, 'abajo'),
    el('jugadores', 'Concursantes', 40, 40, 1100, 80),
    el('resultado', 'Resultado', cx(1000), 540, 1000, 420, 'centro'),
  ],
  davybackfight: [
    el('marcador', 'Marcador', cx(1300), 32, 1300, 110),
    el('arcos', 'Elección de arcos', cx(1760), 1040, 1760, 260, 'abajo'),
    el('pregunta', 'Pregunta', cx(1500), 1040, 1500, 330, 'abajo'),
    el('resumen', 'Resumen de la saga', cx(1000), 1040, 1000, 220, 'abajo'),
    el('ganador', 'Ganador', cx(1100), 540, 1100, 360, 'centro'),
    el('aviso', 'Aviso de comodín o tarjeta', cx(1200), 300, 1200, 140, 'centro'),
  ],
}
