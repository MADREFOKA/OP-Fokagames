/**
 * Notas de versión: se ven en la app (Inicio → pulsar la versión) y son las notas de cada release de GitHub
 * (`scripts/notas.mjs`). La más nueva, primero. Al subir `version` en package.json hay que añadir su entrada.
 */
export type Nota = { version: string; fecha: string; cambios: string[] }

export const NOTAS: Nota[] = [
  {
    version: '0.8.0',
    fecha: '2026-12-31',
    cambios: [
      'Modo directo: botón arriba del panel que abre una ventana pequeña, siempre encima, con solo los controles de la partida. Elige el juego desde su menú.',
      'Sonidos comunes en todos los juegos de OBS: acierto, fallo, cambio de turno, revelación, carta que se da la vuelta y explosión. Nuevo control de volumen en Diseño de OBS.',
      'Transiciones en OBS: las cartas se dan la vuelta al destaparse, los resultados aparecen con más peso, un anillo marca a quien le toca y la bomba sacude la pantalla al explotar.',
      'Móviles: toca un personaje para verlo a pantalla completa (Adivina el personaje y Adivina Battle Royale). En Impostor, al mantener pulsada la carta se ve en grande.',
      'Los nombres largos ya no se cortan: pasan a dos líneas en el Código secreto, los tops, el draft, Kaizokuodle y la recompensa.',
      'Las opciones elegidas se siguen viendo marcadas aunque la partida esté en marcha.',
    ],
  },
  {
    version: '0.7.2',
    fecha: '2026-12-30',
    cambios: [
      'Menú: cada sección tiene su color (Concursos, Rankings, Juegos grupales, Con el chat, En pantalla) para distinguirlas mejor.',
      '«Con los móviles» pasa a llamarse «Juegos grupales». «El impostor» pasa a ser «Impostor» y «El interrogatorio», «Adivina Battle Royale».',
    ],
  },
  {
    version: '0.7.1',
    fecha: '2026-12-30',
    cambios: [
      'Código secreto: el capitán ve mucho mejor los colores. Cada carta lleva un borde grueso y un velo de su color, y las de su propio equipo se marcan más.',
      'Código secreto: la bomba se ve oscurecida, con borde negro y 💣. Puedes poner hasta 3 bombas (salen de las neutrales). Tocar una neutral solo acaba el turno; tocar una bomba hace perder.',
    ],
  },
  {
    version: '0.7.0',
    fecha: '2026-12-29',
    cambios: [
      'Nuevo juego: Código secreto. Dos equipos y 25 personajes; el capitán ve los colores en su móvil y da pistas de una palabra, y su equipo toca personajes. Cuidado con la bomba.',
      'Código secreto: en el tablero pueden salir, mezclados, personajes, barcos, islas, frutas y armas u objetos con nombre.',
      'Nuevo juego: La bomba. Sale una categoría y hay que escribir un personaje que la cumpla antes de que explote; la app comprueba las respuestas con OPBD.',
      'Nuevo juego: El interrogatorio (Adivina el personaje al revés). Cada uno elige el personaje que los demás tienen que adivinar y apunta en su móvil lo que responde cada uno a sus preguntas.',
      'Adivina el personaje: quien entra con la partida empezada puede unirse con un personaje nuevo, y se puede quitar a alguien sin empezar de cero.',
      'Adivina el personaje: cuaderno «Mis preguntas» en el móvil para apuntar cada pregunta y su respuesta. Solo lo ve cada jugador.',
    ],
  },
  {
    version: '0.6.0',
    fecha: '2026-12-26',
    cambios: [
      'Modo sin spoilers (Inicio → Sin spoilers): eliges hasta qué capítulo o el final de qué arco, y todos los juegos usan solo lo que se sabe hasta ahí. Personajes que ya han salido, y su recompensa, afiliación, fruta, haki y estado de entonces; también arcos, islas y barcos.',
      'Arriba del panel se ve «Sin spoilers · cap. X» mientras está activado.',
    ],
  },
  {
    version: '0.5.0',
    fecha: '2026-12-22',
    cambios: [
      'Nuevo juego: Draft de tripulación. Los invitados fichan personajes por turnos (en serpiente) para cada puesto de su tripulación y el chat vota la mejor.',
      'Nuevo juego: Kaizokuodle en directo. El chat escribe personajes para adivinar el secreto y cada intento sale en OBS con sus pistas de colores y flechas.',
      'Nuevo juego: Ordena la línea temporal. Personajes, arcos o islas que cada jugador ordena en el móvil por su primera aparición.',
      'Nuevo juego: ¿Cuánto vale su recompensa? Cartel de Se busca; los móviles y el chat apuestan la cifra y gana quien más se acerque (sin pasarse, si quieres).',
      'Perfil del streamer: tu nombre, logo, color y canales en el panel y en la página de los móviles.',
      'Casilla «Presentador juega» en El impostor, Adivina el personaje, Kaizokuodle, Ordena la línea temporal y ¿Cuánto vale su recompensa?: el panel deja de enseñar lo secreto, pero puedes repartir, cambiar y revelar igual.',
      'Adivina el personaje: los personajes ocultos quedan en una lista fija debajo, con su botón «Mostrar», en vez de aparecer y desaparecer.',
      'Asistente de la primera vez (canal, OBS, qué juegos te interesan y tablet) y tutorial del panel. Se pueden volver a abrir desde Inicio → App.',
    ],
  },
  {
    version: '0.4.0',
    fecha: '2026-12-22',
    cambios: [
      'Panel con diseño nuevo, más limpio y de aplicación de escritorio: colores planos, la misma letra que el overlay de OBS y el menú agrupado por tipo de juego.',
      'Arriba, pilotos de estado: OBS en rojo cuando está conectado (como el piloto de «en directo»), chat y tablets.',
      'Inicio es una sola lista de ajustes con accesos directos a cada sección.',
      'El QR, la dirección y el PIN tapados ocupan justo su recuadro, con un botón «Mostrar».',
      'El editor de «Diseño de OBS» ya no cuenta como un OBS conectado.',
    ],
  },
  {
    version: '0.3.2',
    fecha: '2026-12-22',
    cambios: ['En Inicio también salen tapados la dirección de la tablet, su QR y el PIN: se ven al pulsar encima y se tapan al volver a pulsar.'],
  },
  {
    version: '0.3.1',
    fecha: '2026-12-22',
    cambios: ['La dirección de la red local para los móviles sale tapada en los juegos: se ve al pulsar encima, para que no salga la IP en el directo.'],
  },
  {
    version: '0.3.0',
    fecha: '2026-12-21',
    cambios: [
      'Nuevo juego: Adivina el opening. Lista de openings con imagen y audio (de Medios o YouTube); suena en el PC o dentro de OBS; acierto, rendición y fallo; el chat puede adivinar escribiendo el nombre y lleva un ranking.',
      'Atajos de teclado: teclas para las acciones de cada juego que funcionan aunque estés en OBS, y enlaces para el Stream Deck.',
      'Copia de seguridad: descarga en un .zip las preguntas, medios, diseño de OBS, campeones, openings, historial y atajos, y recupérala en otro PC.',
      'Historial: cada partida terminada queda apuntada en Inicio (quién ganó y cuándo).',
      'Notas de versión: pulsa la versión en Inicio para verlas.',
    ],
  },
  {
    version: '0.2.0',
    fecha: '2026-12-21',
    cambios: [
      'Nuevo juego: El impostor, con cartas privadas y votación en el móvil.',
      'Nuevo juego: Adivina el personaje. Cada móvil ve los personajes de los demás, menos el suyo.',
      'Top 8 a ciegas y Top libre.',
      'Buscar actualización desde la app, sin descargar el instalador.',
      'Inicio pasa a ser la página de ajustes.',
    ],
  },
  {
    version: '0.1.0',
    fecha: '2026-12-21',
    cambios: [
      'Primera versión: panel, tablet, overlay de OBS, chat de Twitch y Kick, móviles, Yonkoncurso, Quizz, Pasapalabra, Davy Back Fight y diseño de OBS.',
    ],
  },
]
