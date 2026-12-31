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
  /** Volumen de los sonidos en OBS, de 0 a 100. */
  volumen?: number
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
    volumen: Math.round(num(o.volumen ?? base.volumen ?? 80, 0, 100, 80)),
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

const el = (id: string, nombre: string, x: number, y: number, w: number, h: number, ancla: Ancla = 'arriba', visible = true, escala = 1): Elemento => ({ id, nombre, x, y, w, h, ancla, escala, visible })
/** Centrado en horizontal. */
const cx = (w: number) => Math.round((1920 - w) / 2)

/** Elementos que se pueden colocar en cada juego. `w` es el ancho real; `h`, el alto aproximado (para el editor). */
export const ELEMENTOS: Record<string, Elemento[]> = {
  fichas: [el('ficha', 'Ficha', 64, 1016, 760, 300, 'abajo'), el('rotulo', 'Rótulo', 920, 1016, 936, 90, 'abajo')],
  votacion: [el('votacion', 'Votación', 1136, 64, 720, 460), el('sorteo', 'Sorteo', cx(900), 1016, 900, 160, 'abajo')],
  pulsador: [el('pulsador', 'Pulsador', cx(860), 1016, 860, 200, 'abajo')],
  // Colocación de serie: la que dejó puesta Madrefoka en el editor.
  yonkoncurso: [
    el('pregunta', 'Pregunta y respuestas', 430, 1060, 1060, 330, 'abajo'),
    el('comodines', 'Comodines', 1390, 10, 512, 100),
    el('voto', 'Voto del chat', 780, 430, 210, 260, 'centro', true, 1.8),
    el('llamada', 'Llamada', 870, 570, 180, 200, 'centro', true, 1.05),
    el('sacrificio', 'Sacrificio', 775, 430, 370, 230, 'centro'),
    el('ruleta', 'Ruleta', 780, 410, 360, 240, 'centro'),
    el('explicacion', 'Explicación de la respuesta', 680, 210, 560, 420),
    el('final', 'Resultado final', 510, 430, 900, 360, 'centro'),
    el('campeones', 'Campeones', 535, 410, 900, 600, 'centro', true, 0.95),
    el('escalera', 'Escalera de puntos', 1700, 140, 300, 640, 'arriba', false, 0.75),
  ],
  quizz: [
    el('pregunta', 'Pregunta', 430, 1048, 1060, 260, 'abajo'),
    el('explicacion', 'Explicación de la respuesta', 580, 230, 560, 420, 'arriba', true, 1.18),
    el('final', 'Resultado final', 510, 520, 900, 360, 'centro'),
    el('campeones', 'Campeones', 510, 450, 900, 600, 'centro'),
    el('escalera', 'Escalera de puntos', 1580, 160, 300, 640, 'arriba', false),
  ],
  pasapalabra: [
    el('rosco', 'Rosco', 30, 1030, 530, 530, 'abajo', true, 0.69),
    el('pregunta', 'Pregunta', 470, 1020, 1240, 200, 'abajo'),
    el('turno', 'Cambio de turno', 480, 1010, 1240, 200, 'abajo'),
    el('jugadores', 'Concursantes', 427, 30, 1100, 80, 'arriba', true, 0.97),
    el('resultado', 'Resultado', 605, 620, 1000, 420, 'centro', true, 0.71),
  ],
  davybackfight: [
    el('marcador', 'Marcador', 310, 32, 1300, 110),
    el('arcos', 'Elección de arcos', 80, 1040, 1760, 260, 'abajo'),
    el('pregunta', 'Pregunta', 210, 1050, 1500, 330, 'abajo'),
    el('resumen', 'Resumen de la saga', 460, 1010, 1000, 220, 'abajo'),
    el('ganador', 'Ganador', 410, 490, 1100, 360, 'centro'),
    el('aviso', 'Aviso de comodín o tarjeta', 360, 240, 1200, 140, 'centro'),
  ],
  top8: [
    el('titulo', 'Título', cx(1200), 30, 1200, 90),
    el('actual', 'Personaje que sale', cx(380), 430, 380, 560, 'centro'),
    el('salidos', 'Los que ya han salido', cx(1760), 1050, 1760, 230, 'abajo'),
  ],
  toplibre: [el('ranking', 'Ranking', cx(700), 540, 700, 760, 'centro')],
  impostor: [
    el('estado', 'Ronda y quién habla', cx(900), 40, 900, 120),
    el('jugadores', 'Jugadores', cx(1700), 1040, 1700, 150, 'abajo'),
    el('resultado', 'Resultado de la votación', cx(1000), 470, 1000, 300, 'centro'),
  ],
  opening: [
    el('caja', 'Opening (??? y solución)', cx(720), 1040, 720, 150, 'abajo'),
    el('ranking', 'Ranking del chat', 1560, 40, 330, 400),
  ],
  draft: [
    el('equipos', 'Tripulaciones', cx(1840), 1050, 1840, 330, 'abajo'),
    el('fichaje', 'Último fichaje', cx(700), 430, 700, 260, 'centro'),
    el('votos', 'Votación del chat', cx(900), 300, 900, 300, 'centro'),
  ],
  odle: [
    el('tabla', 'Intentos', cx(1500), 1050, 1500, 560, 'abajo'),
    el('pistas', 'Pistas y solución', cx(900), 40, 900, 140),
  ],
  linea: [
    el('linea', 'Línea temporal', cx(1700), 1040, 1700, 330, 'abajo'),
    el('ranking', 'Puntos', 1560, 40, 330, 400),
  ],
  recompensa: [
    el('cartel', 'Cartel de Se busca', 1450, 60, 420, 600),
    el('apuestas', 'Apuestas y resultado', cx(900), 1040, 900, 300, 'abajo'),
  ],
  interrogatorio: [
    el('jugadores', 'Jugadores y personajes', cx(1800), 1040, 1800, 330, 'abajo'),
    el('turno', 'Turno', cx(800), 40, 800, 110),
  ],
  codigo: [
    el('tablero', 'Tablero', cx(1100), 1050, 1100, 760, 'abajo'),
    el('marcador', 'Equipos y pista', cx(1100), 30, 1100, 140),
  ],
  bomba: [
    el('categoria', 'Categoría y bomba', cx(1100), 40, 1100, 220),
    el('respuestas', 'Respuestas', 1560, 300, 330, 520),
    el('jugadores', 'Jugadores y vidas', cx(1700), 1040, 1700, 120, 'abajo'),
  ],
  adivina: [
    el('jugadores', 'Jugadores y personajes', cx(1800), 1040, 1800, 330, 'abajo'),
    el('fin', 'Final', cx(900), 480, 900, 500, 'centro'),
  ],
}
