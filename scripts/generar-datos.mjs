// Genera datos/datos.json leyendo OPBD con un rol de SOLO LECTURA (DATABASE_URL).
// Lo ejecuta GitHub Actions cada noche y a mano; también se puede lanzar en local: `npm run datos`.
//
// Las consultas de personajes y frutas son las mismas que usa la web Kaizokuodle (src/lib/sql/), para que
// los dos proyectos vean los mismos datos. Las de sagas, arcos, islas y barcos son nuevas.
import { mkdirSync, writeFileSync } from 'node:fs'
import pg from 'pg'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Falta DATABASE_URL (la cadena de conexión del rol de solo lectura de Neon).')
  process.exit(1)
}

// Dataset de personajes para todos los juegos (solo los que tienen dificultad).
// Los campos *_hist llevan el capítulo en que se conoce cada dato, para el modo sin spoilers.
//
// Frutas: cuenta la fruta aunque el usuario haya muerto (estado «Muerto»). Las filas «Modificación»
// solo cuentan si el personaje no tiene otra activa (Gomu Gomu → Nika: queda Nika).
const FRUTAS_VALIDAS = /* sql */ `
  FROM personaje_fruta pf JOIN fruta_diablo f ON f.id = pf.fruta_id
  WHERE pf.personaje_id = p.id
    AND (pf.estado <> 'Modificación'
         OR NOT EXISTS (SELECT 1 FROM personaje_fruta x WHERE x.personaje_id = p.id AND x.estado <> 'Modificación'))`

const SQL_PERSONAJES = /* sql */ `
SELECT
  p.id,
  btrim(p.nombre) AS nombre,
  p.imagen_url AS imagen,
  p.sexo,
  p.estado,
  p.altura::float8 AS altura,
  p.edad,
  p.cumpleanos,
  p.mar_origen AS origen,
  io.nombre AS isla_origen,
  COALESCE(
    (SELECT rh.cantidad FROM recompensa_hist rh LEFT JOIN capitulo c ON c.id = rh.capitulo_id
      WHERE rh.personaje_id = p.id ORDER BY c.numero DESC NULLS LAST, rh.cantidad DESC LIMIT 1),
    NULLIF(p.recompensa, 0)
  )::float8 AS recompensa,
  NULLIF(p.recompensa, 0)::float8 AS recompensa_base,
  p.primera_aparicion_cap AS debut_cap,
  a.nombre AS debut_arco,
  s.nombre AS debut_saga,
  d.dificultad,
  COALESCE((SELECT array_agg(r.nombre ORDER BY r.nombre) FROM personaje_raza pr JOIN raza r ON r.id = pr.raza_id
            WHERE pr.personaje_id = p.id), '{}') AS razas,
  COALESCE((SELECT array_agg(f.nombre ORDER BY f.nombre) ${FRUTAS_VALIDAS}), '{}') AS frutas,
  COALESCE((SELECT array_agg(DISTINCT f.tipo) ${FRUTAS_VALIDAS}), '{}') AS fruta_tipos,
  COALESCE((SELECT array_agg(replace(h.nombre, 'Haki de ', '') ORDER BY h.id) FROM personaje_haki ph JOIN haki h ON h.id = ph.haki_id
            WHERE ph.personaje_id = p.id), '{}') AS haki,
  COALESCE((SELECT array_agg(DISTINCT btrim(af.nombre)) FROM personaje_afiliacion pa JOIN afiliacion af ON af.id = pa.afiliacion_id
            WHERE pa.personaje_id = p.id AND pa.estado IN ('Activo', 'Infiltrado')), '{}') AS afiliaciones,
  COALESCE((SELECT array_agg(DISTINCT o.nombre) FROM (
              SELECT ocupacion_id FROM personaje_ocupacion WHERE personaje_id = p.id
              UNION SELECT ocupacion_id FROM personaje_afiliacion WHERE personaje_id = p.id AND ocupacion_id IS NOT NULL
            ) x JOIN ocupacion o ON o.id = x.ocupacion_id), '{}') AS ocupaciones,

  -- Historial con capítulos (modo sin spoilers)
  COALESCE((SELECT json_agg(json_build_array(c2.numero, rh.cantidad::float8) ORDER BY c2.numero)
            FROM recompensa_hist rh JOIN capitulo c2 ON c2.id = rh.capitulo_id WHERE rh.personaje_id = p.id), '[]') AS recompensas_hist,
  COALESCE((SELECT json_agg(json_build_object('n', btrim(af.nombre), 'd', ci.numero, 'h', cs.numero, 'a', pa.estado IN ('Activo', 'Infiltrado'), 'f', pa.estado = 'Fallecido'))
            FROM personaje_afiliacion pa JOIN afiliacion af ON af.id = pa.afiliacion_id
            LEFT JOIN capitulo ci ON ci.id = pa.capitulo_ingreso_id LEFT JOIN capitulo cs ON cs.id = pa.capitulo_salida_id
            WHERE pa.personaje_id = p.id), '[]') AS afiliaciones_hist,
  COALESCE((SELECT json_agg(json_build_object('n', f.nombre, 't', f.tipo, 'd', cf.numero, 'm', pf.estado = 'Modificación'))
            FROM personaje_fruta pf JOIN fruta_diablo f ON f.id = pf.fruta_id LEFT JOIN capitulo cf ON cf.id = f.spoiler_desde_capitulo_id
            WHERE pf.personaje_id = p.id), '[]') AS frutas_hist,
  COALESCE((SELECT json_agg(json_build_array(replace(h.nombre, 'Haki de ', ''), ch.numero))
            FROM personaje_haki ph JOIN haki h ON h.id = ph.haki_id LEFT JOIN capitulo ch ON ch.id = ph.capitulo_id
            WHERE ph.personaje_id = p.id), '[]') AS haki_hist,
  (SELECT min(ce.numero) FROM personaje_evento pe JOIN evento e ON e.id = pe.evento_id
     JOIN capitulo ce ON ce.id = COALESCE(e.capitulo_id::int, e.capitulo_inicio_id::int)
   WHERE pe.personaje_id = p.id AND pe.rol = 'Víctima' AND e.tipo IN ('Muerte', 'Ejecución')) AS muerte_cap,
  COALESCE((SELECT json_agg(json_build_array(x.nombre, x.cap)) FROM (
              SELECT btrim(al.nombre) AS nombre, ca.numero AS cap FROM alias al LEFT JOIN capitulo ca ON ca.id = al.capitulo_id WHERE al.personaje_id = p.id
              UNION ALL SELECT btrim(ep.nombre), NULL FROM epiteto ep WHERE ep.personaje_id = p.id
            ) x), '[]') AS alias,

  -- Datos extra para temáticas difíciles de Torres
  COALESCE((SELECT array_agg(DISTINCT ar.tipo) FROM arma_propietario_hist ap JOIN arma ar ON ar.id = ap.arma_id
            WHERE ap.personaje_id = p.id), '{}') AS armas,
  EXISTS (SELECT 1 FROM arma_propietario_hist ap JOIN arma ar ON ar.id = ap.arma_id
          WHERE ap.personaje_id = p.id AND COALESCE(ar.es_meito::text, '') IN ('true', 't')) AS meito,
  EXISTS (SELECT 1 FROM relacion_familiar rf WHERE p.id IN (rf.personaje_a_id, rf.personaje_b_id)) AS familia,
  (SELECT count(*) FROM personaje_arco pa2 WHERE pa2.personaje_id = p.id)::int AS n_arcos,
  (SELECT count(*) FROM personaje_capitulo pc WHERE pc.personaje_id = p.id)::int AS n_capitulos
FROM juegos.dificultad_personaje d
JOIN personaje p ON p.id = d.personaje_id
LEFT JOIN isla io ON io.id = p.isla_origen_id
LEFT JOIN capitulo c ON c.numero = p.primera_aparicion_cap
LEFT JOIN arco a ON a.id = c.arco_id
LEFT JOIN saga s ON s.id = a.saga_id
ORDER BY p.id
`

const SQL_FRUTAS = /* sql */ `
SELECT f.id, f.nombre, f.tipo, c.numero AS desde,
  array_agg(DISTINCT pf.personaje_id) AS usuarios
FROM fruta_diablo f
JOIN personaje_fruta pf ON pf.fruta_id = f.id
JOIN juegos.dificultad_personaje d ON d.personaje_id = pf.personaje_id
LEFT JOIN capitulo c ON c.id = f.spoiler_desde_capitulo_id
WHERE f.tipo <> 'SMILE'
GROUP BY f.id, c.numero
ORDER BY f.id
`

const SQL_ROSCOS = /* sql */ `
SELECT r.id, r.nombre,
  json_agg(json_build_object('letra', e.letra, 'contiene', e.contiene, 'definicion', e.definicion, 'respuesta', e.respuesta) ORDER BY e.letra) AS entradas
FROM juegos.rosco r JOIN juegos.rosco_entrada e ON e.rosco_id = r.id
GROUP BY r.id ORDER BY r.id
`

const SQL_SAGAS = /* sql */ `SELECT id, btrim(nombre) AS nombre, orden FROM saga ORDER BY orden, id`

const SQL_ARCOS = /* sql */ `
SELECT id, saga_id, btrim(nombre) AS nombre, orden, capitulo_inicio, capitulo_fin, imagen_url
FROM arco ORDER BY saga_id, orden, id
`

// primera_aparicion_cap de isla y barco apunta a capitulo.id: se devuelve el número de capítulo.
const SQL_ISLAS = /* sql */ `
SELECT i.id, btrim(i.nombre) AS nombre, i.mar, c.numero AS debut_cap, i.imagen_url
FROM isla i LEFT JOIN capitulo c ON c.id = i.primera_aparicion_cap
ORDER BY i.id
`

const SQL_BARCOS = /* sql */ `
SELECT b.id, btrim(b.nombre) AS nombre, b.tipo, btrim(af.nombre) AS afiliacion,
  b.capitan_id, btrim(p.nombre) AS capitan, c.numero AS debut_cap, b.imagen_url, b.jolly_roger_url
FROM barco b
LEFT JOIN afiliacion af ON af.id = b.afiliacion_id
LEFT JOIN personaje p ON p.id = b.capitan_id
LEFT JOIN capitulo c ON c.id = b.primera_aparicion_cap
ORDER BY b.id
`

// Armas y objetos con nombre (Wado Ichimonji, Kabuto…). Con to_jsonb para no depender de los nombres exactos de
// las columnas; si la tabla no se puede leer, se publica sin ellas.
const SQL_ARMAS = /* sql */ `SELECT to_jsonb(a) AS x FROM arma a ORDER BY a.id`

const num = (v) => (v === null || v === undefined ? null : Number(v))
const txt = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim())

const pool = new pg.Pool({
  connectionString: url,
  max: 3,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: true },
})

/** Una consulta que puede fallar si la tabla aún no existe (esquema juegos): devuelve vacío. */
async function opcional(sql) {
  try {
    return (await pool.query(sql)).rows
  } catch (e) {
    if (e.code === '42P01' || e.code === '42501') {
      console.warn(`[datos] se omite una consulta: ${e.message}`)
      return []
    }
    throw e
  }
}

const personajes = (await pool.query(SQL_PERSONAJES)).rows.map((r) => {
  const alias = r.alias
  return {
    id: Number(r.id),
    nombre: r.nombre,
    imagen: txt(r.imagen),
    sexo: r.sexo,
    estado: r.estado,
    altura: num(r.altura) || null, // 0 = desconocida
    edad: num(r.edad),
    cumpleanos: r.cumpleanos,
    origen: r.origen,
    islaOrigen: r.isla_origen,
    recompensa: num(r.recompensa),
    debutCap: num(r.debut_cap),
    debutArco: r.debut_arco,
    debutSaga: r.debut_saga,
    dificultad: Number(r.dificultad),
    razas: r.razas,
    frutas: r.frutas,
    frutaTipos: r.fruta_tipos,
    haki: r.haki,
    afiliaciones: r.afiliaciones,
    ocupaciones: r.ocupaciones,
    alias: alias.map(([n]) => n),
    armas: r.armas,
    meito: !!r.meito,
    familia: !!r.familia,
    nArcos: Number(r.n_arcos),
    nCapitulos: Number(r.n_capitulos),
    hist: {
      recompensaBase: num(r.recompensa_base),
      recompensas: r.recompensas_hist.map(([c, v]) => [Number(c), Number(v)]),
      afiliaciones: r.afiliaciones_hist.map((a) => ({ ...a, d: num(a.d), h: num(a.h) })),
      frutas: r.frutas_hist.map((f) => ({ ...f, d: num(f.d) })),
      haki: r.haki_hist.map(([n, c]) => [n, num(c)]),
      muerteCap: num(r.muerte_cap),
      alias: alias.map(([n, c]) => [n, num(c)]),
    },
  }
})

const frutas = (await pool.query(SQL_FRUTAS)).rows.map((r) => ({
  id: Number(r.id), nombre: r.nombre.trim(), tipo: r.tipo, usuarios: r.usuarios.map(Number), desde: num(r.desde),
}))
const roscos = (await opcional(SQL_ROSCOS)).map((r) => ({ id: Number(r.id), nombre: String(r.nombre), entradas: r.entradas }))
const sagas = (await pool.query(SQL_SAGAS)).rows.map((r) => ({ id: Number(r.id), nombre: r.nombre, orden: Number(r.orden) }))
const arcos = (await pool.query(SQL_ARCOS)).rows.map((r) => ({
  id: Number(r.id), sagaId: Number(r.saga_id), nombre: r.nombre, orden: Number(r.orden),
  capInicio: num(r.capitulo_inicio), capFin: num(r.capitulo_fin), imagen: txt(r.imagen_url),
}))
const islas = (await pool.query(SQL_ISLAS)).rows.map((r) => ({
  id: Number(r.id), nombre: r.nombre, mar: r.mar, debutCap: num(r.debut_cap), imagen: txt(r.imagen_url),
}))
const barcos = (await pool.query(SQL_BARCOS)).rows.map((r) => ({
  id: Number(r.id), nombre: r.nombre, tipo: r.tipo, afiliacion: r.afiliacion, capitanId: num(r.capitan_id),
  capitan: r.capitan, debutCap: num(r.debut_cap), imagen: txt(r.imagen_url), jollyRoger: txt(r.jolly_roger_url),
}))
const armas = (await opcional(SQL_ARMAS))
  .map(({ x }) => ({
    id: Number(x.id),
    nombre: txt(x.nombre),
    tipo: txt(x.tipo),
    imagen: txt(x.imagen_url ?? x.imagen),
    meito: String(x.es_meito ?? '') === 'true',
  }))
  .filter((a) => a.nombre)
await pool.end()

const datos = { generado: new Date().toISOString(), personajes, frutas, roscos, sagas, arcos, islas, barcos, armas }
mkdirSync('datos', { recursive: true })
writeFileSync('datos/datos.json', JSON.stringify(datos))
console.log(
  `[datos] personajes ${personajes.length}, frutas ${frutas.length}, roscos ${roscos.length}, ` +
    `sagas ${sagas.length}, arcos ${arcos.length}, islas ${islas.length}, barcos ${barcos.length}, armas ${armas.length}`,
)
if (personajes.length < Number(process.env.OPF_MIN_PERSONAJES ?? 100)) {
  console.error('[datos] Hay muy pocos personajes: algo va mal, no se publica.')
  process.exit(1)
}
