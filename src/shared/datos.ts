/**
 * Datos de OPBD que usan los juegos. Los genera `scripts/generar-datos.mjs` (GitHub Actions, rol de solo
 * lectura) y la app los descarga como `datos.json`. Los tipos de personajes y frutas son los mismos que los de
 * la web Kaizokuodle, para poder reutilizar su lógica.
 */

/** Datos de cada personaje con el capítulo en que se conoce cada cosa (para el modo sin spoilers). */
export type Historial = {
  recompensaBase: number | null
  recompensas: [cap: number, cantidad: number][]
  /** a: activo; f: miembro hasta su muerte (estado «Fallecido») */
  afiliaciones: { n: string; d: number | null; h: number | null; a: boolean; f?: boolean }[]
  frutas: { n: string; t: string; d: number | null; m: boolean }[]
  haki: [nombre: string, cap: number | null][]
  muerteCap: number | null
  alias: [nombre: string, cap: number | null][]
}

export type Personaje = {
  id: number
  nombre: string
  imagen: string | null
  sexo: string | null
  estado: string | null
  altura: number | null
  edad: number | null
  cumpleanos: string | null
  origen: string | null
  islaOrigen: string | null
  recompensa: number | null
  debutCap: number | null
  debutArco: string | null
  debutSaga: string | null
  /** 1 = muy conocido … 5 = muy difícil */
  dificultad: number
  razas: string[]
  frutas: string[]
  frutaTipos: string[]
  haki: string[]
  afiliaciones: string[]
  ocupaciones: string[]
  /** Alias y epítetos (para buscar). */
  alias: string[]
  armas: string[]
  meito: boolean
  familia: boolean
  nArcos: number
  nCapitulos: number
  hist: Historial
}

export type Fruta = { id: number; nombre: string; tipo: string; usuarios: number[]; desde: number | null }

export type EntradaRosco = { letra: string; contiene: boolean; definicion: string; respuesta: string }
export type Rosco = { id: number; nombre: string; entradas: EntradaRosco[] }

export type Saga = { id: number; nombre: string; orden: number }
export type Arco = {
  id: number
  sagaId: number
  nombre: string
  orden: number
  capInicio: number | null
  capFin: number | null
  imagen: string | null
}
export type Isla = { id: number; nombre: string; mar: string | null; debutCap: number | null; imagen: string | null }
export type Barco = {
  id: number
  nombre: string
  tipo: string | null
  afiliacion: string | null
  capitanId: number | null
  capitan: string | null
  debutCap: number | null
  imagen: string | null
  jollyRoger: string | null
}

/** Armas y objetos con nombre (de la tabla `arma` de OPBD). */
export type Arma = { id: number; nombre: string; tipo: string | null; imagen: string | null; meito: boolean }

export type Datos = {
  /** Fecha ISO en que se generó. */
  generado: string
  personajes: Personaje[]
  frutas: Fruta[]
  roscos: Rosco[]
  sagas: Saga[]
  arcos: Arco[]
  islas: Isla[]
  barcos: Barco[]
  /** Puede faltar en datos antiguos. */
  armas?: Arma[]
}

export const datosVacios = (): Datos => ({
  generado: '', personajes: [], frutas: [], roscos: [], sagas: [], arcos: [], islas: [], barcos: [], armas: [],
})

/** Resumen para enseñar en el panel. */
export type InfoDatos = {
  origen: 'internet' | 'cache' | 'incluidos' | 'ninguno'
  generado: string
  personajes: number
  barcos: number
  islas: number
  arcos: number
  error?: string
}
