import { useState } from 'react'
import type { ArchivoBanco, TipoBanco } from '../../shared/preguntas'
import type { VistaControl } from '../../shared/protocolo'
import { pinGuardado } from '../comun/conexion'
import type { Enviar } from './main'

const NOMBRE_TIPO: Record<TipoBanco, string> = { yonkoncurso: 'Yonkoncurso', quizz: 'Quizz', pasapalabra: 'Pasapalabra', dbf: 'Davy Back Fight' }

async function subir(f: File): Promise<string> {
  const pin = pinGuardado()
  const r = await fetch(`/api/preguntas?nombre=${encodeURIComponent(f.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/csv; charset=utf-8', ...(pin ? { 'X-Pin': pin } : {}) },
    body: await f.text(),
  })
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; archivo?: ArchivoBanco; error?: string }
  if (!r.ok) return `${f.name}: ${j.error ?? `error ${r.status}`}`
  if (!j.ok) return `${f.name}: no se ha guardado. ${j.archivo?.errores[0] ?? ''}`
  const a = j.archivo!
  const malas = a.errores.length ? ` (${a.errores.length} filas saltadas)` : ''
  return `${f.name}: ${a.preguntas} preguntas de ${NOMBRE_TIPO[a.tipo!]}${malas}`
}

function Dificultades({ total, libres }: { total: number[]; libres: number[] }) {
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      {total.map((n, i) => (
        <span key={i} className={`rounded-lg px-2 py-1 ${libres[i] === 0 ? 'bg-fallo/30' : 'bg-white/6'}`} title={`${libres[i]} sin usar de ${n}`}>
          Nivel {i + 1}: <strong>{libres[i]}</strong>
          <span className="text-niebla">/{n}</span>
        </span>
      ))}
    </div>
  )
}

/** Banco de preguntas: subir CSV, cuántas quedan por nivel, archivos con errores, olvidar usadas. */
export function Preguntas({ v, enviar, solo }: { v: VistaControl; enviar: Enviar; solo?: TipoBanco }) {
  const b = v.sistema.preguntas
  const [mensajes, setMensajes] = useState<string[]>([])
  const [subiendo, setSubiendo] = useState(false)
  const [abierto, setAbierto] = useState(!solo)
  const tipos = (solo === 'pasapalabra' || solo === 'dbf' ? [] : solo ? [solo] : ['yonkoncurso', 'quizz']) as ('yonkoncurso' | 'quizz')[]
  const verRoscos = !solo || solo === 'pasapalabra'
  const vacio = tipos.every((t) => b[t].total.every((n) => n === 0)) && (solo !== 'pasapalabra' || b.pasapalabra.length === 0) && (solo !== 'dbf' || b.dbf.total === 0)

  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Preguntas</h2>
        {solo && !vacio && (
          <button className="text-sm text-niebla underline" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
            {abierto ? 'Ocultar' : 'Ver y subir'}
          </button>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <label className={`boton ${subiendo ? 'opacity-50' : ''}`}>
            {subiendo ? 'Subiendo…' : 'Subir CSV'}
            <input
              type="file"
              accept=".csv,text/csv"
              multiple
              className="sr-only"
              disabled={subiendo}
              onChange={async (e) => {
                const fs = [...(e.target.files ?? [])]
                e.target.value = ''
                if (!fs.length) return
                setSubiendo(true)
                const r: string[] = []
                for (const f of fs) r.push(await subir(f).catch((x) => `${f.name}: ${(x as Error).message}`))
                setMensajes(r)
                setSubiendo(false)
                setAbierto(true)
              }}
            />
          </label>
          {v.sistema.abrirCarpetas && (
            <button className="boton" onClick={() => enviar(null, { t: 'abrirCarpeta', cual: 'preguntas' })}>
              Abrir carpeta
            </button>
          )}
          <button className="boton" onClick={() => enviar(null, { t: 'preguntasRecargar' })} title="Si has cambiado los CSV con Excel">
            Recargar
          </button>
        </div>
      </div>

      {mensajes.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-white/6 p-3 text-sm" role="status">
          {mensajes.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}

      {vacio && (
        <p className="text-niebla">
          {solo === 'dbf' ? (
            <>
              Aún no hay preguntas del Davy Back Fight. Puedes jugar igual (con preguntas tuyas en voz alta) o subir un CSV con las columnas{' '}
              <em>saga, arco, pregunta, respuesta, pista, opcion_a, opcion_b, opcion_c, opcion_d, correcta, info</em>. El arco se escribe como en OPBD; pista y
              opciones son para los comodines (pueden ir vacías).{' '}
              <a className="underline" href="plantillas/davy-back-fight.csv" download>
                Descargar plantilla
              </a>
            </>
          ) : solo === 'pasapalabra' ? 'Aún no hay roscos. Sube los CSV de Pasapalabra (Letra, Pregunta, Respuesta): cada archivo es un rosco, con su nombre.' : <>Aún no hay preguntas. Sube tus CSV (los mismos del Fokagames antiguo: <em>pregunta, respuesta_a…d, correcta, dificultad</em> para el
          Yonkoncurso; <em>pregunta, respuesta, dificultad</em> para el Quizz). Se guardan en tu carpeta {b.carpeta}, no se suben a ningún sitio.</>}
        </p>
      )}

      {abierto && !vacio && (
        <div className="space-y-3">
          {tipos.map((t) => (
            <div key={t} className="space-y-1.5">
              <div className="flex items-center gap-3">
                <span className="etiqueta">{NOMBRE_TIPO[t]}: sin usar por nivel</span>
                <button
                  className="ml-auto text-sm text-niebla underline"
                  onClick={() => confirm(`¿Volver a dar por nuevas todas las preguntas de ${NOMBRE_TIPO[t]}?`) && enviar(null, { t: 'preguntasOlvidar', tipo: t })}
                >
                  Empezar de cero
                </button>
              </div>
              <Dificultades {...b[t]} />
            </div>
          ))}
          {(!solo || solo === 'dbf') && b.dbf.total > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-niebla">
                Davy Back Fight: <strong className="text-papel">{b.dbf.libres}</strong> sin usar de {b.dbf.total}
                {b.dbf.sinArco > 0 && ` (${b.dbf.sinArco} sin arco)`}
              </span>
              {solo === 'dbf' && (
                <button className="ml-auto text-niebla underline" onClick={() => confirm('¿Volver a dar por nuevas todas las preguntas del Davy Back Fight?') && enviar(null, { t: 'preguntasOlvidar', tipo: 'dbf' })}>
                  Empezar de cero
                </button>
              )}
            </div>
          )}
          {verRoscos && b.pasapalabra.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-niebla">Roscos de Pasapalabra: {b.pasapalabra.map((r) => `${r.nombre} (${r.preguntas})`).join(', ')}</span>
              {solo === 'pasapalabra' && (
                <button className="ml-auto text-niebla underline" onClick={() => confirm('¿Volver a dar por nuevas todas las preguntas de Pasapalabra?') && enviar(null, { t: 'preguntasOlvidar', tipo: 'pasapalabra' })}>
                  Empezar de cero
                </button>
              )}
            </div>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-niebla">Archivos ({b.archivos.length})</summary>
            <ul className="mt-2 space-y-1">
              {b.archivos.map((a) => (
                <li key={a.nombre}>
                  <strong>{a.nombre}</strong> · {a.tipo ? `${NOMBRE_TIPO[a.tipo]}, ${a.preguntas} preguntas` : 'no reconocido'}
                  {a.errores.length > 0 && <span className="text-berry"> · {a.errores.slice(0, 3).join(' · ')}</span>}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  )
}
