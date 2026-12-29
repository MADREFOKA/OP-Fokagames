/**
 * Atajos: acciones de un toque para el teclado (también con la app en segundo plano) y para el Stream Deck
 * (acción «Sitio web» con «Acceder en segundo plano», o la de teclas).
 * Cada atajo vale para un juego; si ese juego no está abierto, no hace nada.
 */
export type Atajo = { id: string; juego: string | null; nombre: string; accion: Record<string, unknown> }

const a = (juego: string | null, id: string, nombre: string, accion: Record<string, unknown>): Atajo => ({ id: juego ? `${juego}.${id}` : id, juego, nombre, accion })

export const ATAJOS: Atajo[] = [
  a('yonkoncurso', 'mostrar', 'Mostrar pregunta', { t: 'mostrar' }),
  a('yonkoncurso', 'a', 'Marcar A', { t: 'marcar', i: 0 }),
  a('yonkoncurso', 'b', 'Marcar B', { t: 'marcar', i: 1 }),
  a('yonkoncurso', 'c', 'Marcar C', { t: 'marcar', i: 2 }),
  a('yonkoncurso', 'd', 'Marcar D', { t: 'marcar', i: 3 }),
  a('yonkoncurso', 'revelar', 'Revelar respuesta', { t: 'revelar' }),
  a('yonkoncurso', 'siguiente', 'Siguiente ronda', { t: 'siguiente' }),
  a('yonkoncurso', 'cincuenta', 'Comodín 50/50', { t: 'comodin', c: 'cincuenta' }),
  a('yonkoncurso', 'voto', 'Comodín voto del chat', { t: 'comodin', c: 'voto' }),
  a('yonkoncurso', 'llamada', 'Comodín llamada', { t: 'comodin', c: 'llamada' }),
  a('yonkoncurso', 'ruleta', 'Comodín ruleta', { t: 'comodin', c: 'ruleta' }),
  a('quizz', 'mostrar', 'Mostrar pregunta', { t: 'mostrar' }),
  a('quizz', 'respuesta', 'Enseñar respuesta', { t: 'verRespuesta', ver: true }),
  a('quizz', 'bien', 'Acierto', { t: 'resolver', acierto: true }),
  a('quizz', 'mal', 'Fallo', { t: 'resolver', acierto: false }),
  a('quizz', 'siguiente', 'Siguiente', { t: 'siguiente' }),
  a('pasapalabra', 'acierto', 'Acierto', { t: 'marcar', estado: 'acierto' }),
  a('pasapalabra', 'fallo', 'Fallo', { t: 'marcar', estado: 'fallo' }),
  a('pasapalabra', 'pasa', 'Pasapalabra', { t: 'marcar', estado: 'pasada' }),
  a('pasapalabra', 'seguir', 'Seguir (reloj)', { t: 'seguir' }),
  a('pasapalabra', 'pausar', 'Pausar reloj', { t: 'pausar' }),
  a('pasapalabra', 'deshacer', 'Deshacer', { t: 'deshacer' }),
  a('davybackfight', 'mostrar', 'Mostrar pregunta', { t: 'mostrar' }),
  a('davybackfight', 'bien', 'Acierto', { t: 'resolver', acierto: true }),
  a('davybackfight', 'mal', 'Fallo', { t: 'resolver', acierto: false }),
  a('davybackfight', 'respuesta', 'Enseñar respuesta', { t: 'verRespuesta', ver: true }),
  a('davybackfight', 'siguiente', 'Siguiente', { t: 'siguiente' }),
  a('top8', 'siguiente', 'Siguiente personaje', { t: 'siguiente' }),
  a('top8', 'anterior', 'Anterior', { t: 'anterior' }),
  a('toplibre', 'siguiente', 'Revelar siguiente', { t: 'siguiente' }),
  a('toplibre', 'fallo', 'Fallo', { t: 'fallo' }),
  a('impostor', 'votar', 'Abrir votación', { t: 'votar' }),
  a('impostor', 'recuento', 'Cerrar votación', { t: 'recuento' }),
  a('impostor', 'siguiente', 'Siguiente ronda', { t: 'siguiente' }),
  a('adivina', 'turno', 'Siguiente turno', { t: 'siguienteTurno' }),
  a('opening', 'azar', 'Opening al azar', { t: 'azar' }),
  a('opening', 'play', 'Reproducir', { t: 'play' }),
  a('opening', 'pausa', 'Pausa', { t: 'pausa' }),
  a('opening', 'acierto', 'Acierto', { t: 'acierto' }),
  a('opening', 'rendirse', 'Rendición', { t: 'rendirse' }),
  a('opening', 'fallo', 'Fallo', { t: 'fallo' }),
  a('draft', 'deshacer', 'Deshacer fichaje', { t: 'deshacer' }),
  a('draft', 'cerrar', 'Cerrar votación', { t: 'cerrarVoto' }),
  a('odle', 'nuevo', 'Otro personaje', { t: 'nuevo' }),
  a('odle', 'rendirse', 'Rendirse', { t: 'rendirse' }),
  a('linea', 'nueva', 'Siguiente ronda', { t: 'nueva' }),
  a('linea', 'revelar', 'Revelar', { t: 'revelar' }),
  a('linea', 'siguiente', 'Enseñar el siguiente', { t: 'siguienteVisto' }),
  a('recompensa', 'nuevo', 'Siguiente personaje', { t: 'nuevo' }),
  a('recompensa', 'revelar', 'Revelar', { t: 'revelar' }),
  a('interrogatorio', 'turno', 'Siguiente turno', { t: 'siguienteTurno' }),
  a('codigo', 'pasar', 'Pasar el turno', { t: 'pasar' }),
  a('bomba', 'ronda', 'Siguiente ronda', { t: 'ronda' }),
  a('bomba', 'otra', 'Otra categoría', { t: 'otraCategoria' }),
  a('bomba', 'vale', 'Dar por buena la respuesta', { t: 'vale' }),
  a('pulsador', 'abrir', 'Abrir pulsador', { t: 'abrir' }),
  a('pulsador', 'limpiar', 'Limpiar pulsador', { t: 'limpiar' }),
  a('votacion', 'iniciar', 'Empezar votación', { t: 'iniciar' }),
  a('votacion', 'parar', 'Parar votación', { t: 'parar' }),
  a('fichas', 'mostrar', 'Mostrar ficha', { t: 'mostrar' }),
  a('fichas', 'ocultar', 'Ocultar ficha', { t: 'ocultar' }),
]

export const atajo = (id: string) => ATAJOS.find((x) => x.id === id)

/**
 * Tecla en formato de Electron (accelerator): «F1», «Ctrl+Shift+A», «Alt+1». Solo letras, números, F1–F24 y
 * algunas teclas, con Ctrl / Alt / Shift.
 */
export function limpiarTecla(t: unknown): string | null {
  if (typeof t !== 'string') return null
  const partes = t.split('+').map((x) => x.trim()).filter(Boolean)
  if (!partes.length || partes.length > 4) return null
  const mods = partes.slice(0, -1).map((m) => ({ ctrl: 'Ctrl', control: 'Ctrl', alt: 'Alt', shift: 'Shift' })[m.toLowerCase()])
  if (mods.some((m) => !m) || new Set(mods).size !== mods.length) return null
  let k = partes.at(-1)!
  if (/^[a-z0-9]$/i.test(k)) k = k.toUpperCase()
  else if (/^f([1-9]|1\d|2[0-4])$/i.test(k)) k = k.toUpperCase()
  else if (!['Space', 'Enter', 'Backspace', 'Up', 'Down', 'Left', 'Right', 'PageUp', 'PageDown', 'Home', 'End', 'Insert', 'Delete', 'num0', 'num1', 'num2', 'num3', 'num4', 'num5', 'num6', 'num7', 'num8', 'num9'].includes(k)) return null
  // Una tecla sola (sin Ctrl/Alt) solo si es F1–F24 o del teclado numérico: si no, no se podría escribir con la app de fondo.
  const conMod = mods.some((m) => m === 'Ctrl' || m === 'Alt')
  if (!conMod && !/^F\d+$|^num\d$/.test(k)) return null
  const orden = ['Ctrl', 'Alt', 'Shift'].filter((m) => mods.includes(m))
  return [...orden, k].join('+')
}

/** Tecla a partir de un evento de teclado del navegador (para «Pulsa la tecla»). */
export function teclaDeEvento(e: { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null
  let k: string
  if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3)
  else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5)
  else if (/^Numpad\d$/.test(e.code)) k = `num${e.code.slice(6)}`
  else if (/^F\d+$/.test(e.key)) k = e.key
  else k = ({ ' ': 'Space', Enter: 'Enter', Backspace: 'Backspace', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End', Insert: 'Insert', Delete: 'Delete' } as Record<string, string>)[e.key] ?? ''
  if (!k) return null
  return limpiarTecla([e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey ? 'Shift' : '', k].filter(Boolean).join('+'))
}
