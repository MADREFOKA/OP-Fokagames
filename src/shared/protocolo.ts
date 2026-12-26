/**
 * Mensajes entre el núcleo de la app y sus pantallas (panel del PC, tablet, overlay de OBS y móviles).
 *
 * El núcleo es la única fuente de verdad: guarda el estado de todos los juegos, aplica las acciones que le
 * mandan y devuelve a cada pantalla su vista. Hay dos vistas:
 * - control: la del panel y la tablet; puede llevar respuestas.
 * - publica: la del overlay de OBS; nunca lleva nada secreto.
 */
import type { AccionChat, InfoChat } from './chat'
import type { InfoDatos } from './datos'
import type { InfoBanco, TipoBanco } from './preguntas'
import type { Caja, Diseno, Elemento, Tema } from './diseno'
import type { Perfil, PrimeraVez } from './perfil'
import type { Spoilers } from './spoilers'
import type { EstadoSala } from './sala'

export type Rol = 'control' | 'publica'

export type MensajeCliente =
  | { t: 'hola'; rol: Rol; pin?: string; /** la vista previa del panel: no cuenta como OBS */ previa?: boolean }
  | { t: 'hola'; rol: 'jugador'; id: string; nombre: string }
  | { t: 'hola'; rol: 'puente' }
  | { t: 'accion'; juego: string | null; a: unknown }

export type MensajeServidor =
  | { t: 'vista'; v: VistaControl | VistaPublica }
  | { t: 'rechazado'; motivo: 'pin' | 'rol' }
  | { t: 'error'; texto: string }

/** Acciones del sistema (juego = null). */
export type AccionSistema =
  | { t: 'elegirJuego'; id: string | null }
  | { t: 'actualizarDatos' }
  | { t: 'reiniciarJuego'; id: string }
  | { t: 'nuevoPin' }
  | { t: 'salaAbrir'; abierta: boolean }
  | { t: 'salaNueva' }
  | { t: 'disenoTema'; tema: Partial<Tema>; base?: boolean }
  | { t: 'perfil'; perfil: Partial<Perfil>; colorObs?: boolean }
  | { t: 'primeraVez'; hecho: Partial<PrimeraVez> }
  | { t: 'spoilers'; spoilers: Partial<Spoilers> }
  | { t: 'disenoCaja'; juego: string; id: string; caja: Partial<Caja> }
  | { t: 'disenoReiniciar'; juego?: string; id?: string }
  | { t: 'probarMedio'; src: string }
  | { t: 'salaEchar'; id: string }
  | { t: 'preguntasRecargar' }
  | { t: 'preguntasOlvidar'; tipo?: TipoBanco }
  | { t: 'abrirCarpeta'; cual: 'preguntas' | 'medios' | 'usuario' }
  | { t: 'appBuscar' }
  | { t: 'historialBorrar'; id?: number }
  | { t: 'atajoTecla'; id: string; tecla: string | null }
  | { t: 'atajoProbar'; id: string }
  | { t: 'appInstalar' }
  | { t: 'appAuto'; auto: boolean }
  | AccionChat

export type InfoJuego = { id: string; nombre: string; descripcion: string; disponible: boolean }

/** Una partida terminada. */
export type EntradaHistorial = { id: number; juego: string; nombreJuego: string; titulo: string; detalle?: string; cuando: number }

/** Actualizaciones de la app (solo en la instalada; en desarrollo, «no-disponible»). */
export type InfoActualizacion = {
  estado: 'no-disponible' | 'parado' | 'buscando' | 'al-dia' | 'descargando' | 'lista' | 'error'
  /** Versión nueva encontrada. */
  version?: string
  /** 0–100 al descargar. */
  progreso?: number
  error?: string
  /** Buscar sola al abrir la app. */
  auto: boolean
  /** Última vez que buscó (ms). */
  buscado?: number
}

export type Sistema = {
  version: string
  /** URLs para abrir el panel en la tablet (una por red), la primera es la recomendada. */
  urlsPanel: string[]
  urlOverlay: string
  pin: string
  /** QR (SVG) con la primera URL del panel y el PIN. */
  qrPanel: string
  /** Para los móviles de los jugadores. */
  jugar: { url: string; urlLan: string | null; qr: string; puente: 'apagado' | 'abriendo' | 'abierto' | 'error'; error?: string }
  pantallas: { control: number; publica: number }
  datos: InfoDatos
  chat: InfoChat
  preguntas: InfoBanco
  /** Archivos de la carpeta Medios (animaciones y sonidos), servidos en /medios/. */
  medios: { carpeta: string; archivos: string[] }
  /** Si este panel puede abrir carpetas del PC (solo la app de escritorio). */
  abrirCarpetas: boolean
  /** Carpetas del presentador. */
  carpetas: { usuario: string; preguntas: string; medios: string }
  actualizacion: InfoActualizacion
  /** Las últimas partidas (la más nueva al final). */
  historial: EntradaHistorial[]
  /** Arcos (de los datos completos) para elegir el capítulo del modo sin spoilers. */
  arcosSpoiler: { nombre: string; capFin: number }[]
  /** Teclas de los atajos; `fallidas`, las que otra app ya usa; `globales`, si funcionan con la app de fondo. */
  atajos: { teclas: Record<string, string>; fallidas: string[]; globales: boolean }
  /** Avisos recientes para el presentador (el más nuevo al final). */
  avisos: { id: number; texto: string; cuando: number }[]
}

export type VistaControl = {
  rol: 'control'
  /** Hora del núcleo (ms), para que las cuentas atrás vayan igual en todas las pantallas. */
  ahora: number
  juego: string | null
  juegos: InfoJuego[]
  /** Vista de control de cada juego que tiene estado. */
  control: Record<string, unknown>
  sistema: Sistema
  sala: EstadoSala
  diseno: Diseno
  perfil: Perfil
  primeraVez: PrimeraVez
  spoilers: Spoilers
}

export type VistaPublica = {
  rol: 'publica'
  ahora: number
  juego: string | null
  /** Vista pública del juego activo. */
  publica: unknown
  diseno: { tema: Tema; cajas: Record<string, Elemento> }
  prueba: { src: string; n: number } | null
}
