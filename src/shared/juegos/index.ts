import type { ModuloJuego } from '../juego'
import type { InfoJuego } from '../protocolo'
import { fichas } from './fichas'
import { pulsador } from './pulsador'
import { dbf } from './dbf'
import { pasapalabra } from './pasapalabra'
import { quizz } from './quizz'
import { top8, topLibre } from './tops'
import { yonkoncurso } from './yonkoncurso'
import { votacion } from './votacion'
import { impostor } from './impostor'
import { adivina } from './adivina'
import { opening } from './opening'
import { draft } from './draft'
import { odle } from './odle'
import { linea } from './linea'
import { recompensa } from './recompensa'
import { codigo } from './codigo'
import { bomba } from './bomba'
import { interrogatorio } from './interrogatorio'
import { conHistorial } from './historiales'

/** Juegos ya hechos. */
export const MODULOS: ModuloJuego[] = [fichas, votacion, pulsador, yonkoncurso, quizz, pasapalabra, dbf, top8, topLibre, impostor, adivina, opening, draft, odle, linea, recompensa, codigo, bomba, interrogatorio].map(conHistorial)

/** Los que llegan en las siguientes fases (se ven en el panel como «próximamente»). */
const PROXIMOS: Omit<InfoJuego, 'disponible'>[] = [
  { id: 'yonkoncurso', nombre: 'Yonkoncurso', descripcion: '15 rondas con comodines, voto del chat y sacrificio.' },
  { id: 'quizz', nombre: 'Quizz', descripcion: 'Preguntas sin opciones: el presentador decide si vale.' },
  { id: 'pasapalabra', nombre: 'Pasapalabra', descripcion: 'El rosco, para uno o de 2 a 4 concursantes.' },
  { id: 'davybackfight', nombre: 'Davy Back Fight', descripcion: 'Dos equipos, sagas y arcos de OPBD, comodines y tarjetas.' },
  { id: 'top8', nombre: 'Top 8', descripcion: 'Personajes de uno en uno para ordenar a ciegas, y Top libre.' },
  { id: 'impostor', nombre: 'El impostor', descripcion: 'Cartas privadas en el móvil; OBS ve solo lo público.' },
  { id: 'opening', nombre: 'Adivina el opening', descripcion: 'Openings con el chat adivinando.' },
]

export const CATALOGO: InfoJuego[] = [
  ...MODULOS.map((m) => ({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, disponible: true })),
  ...PROXIMOS.filter((p) => !MODULOS.some((m) => m.id === p.id)).map((p) => ({ ...p, disponible: false })),
]
