import { useMemo, useState } from 'react'
import { buscar, type TipoFicha } from '../../shared/buscador'
import type { VistaControl } from '../../shared/protocolo'
import type { VistaFichas } from '../../shared/juegos/fichas'
import { Imagen } from '../comun/Imagen'
import { useDatos } from '../comun/useDatos'
import type { Enviar } from './main'

const TIPOS: { id: TipoFicha | null; nombre: string }[] = [
  { id: null, nombre: 'Todo' },
  { id: 'personaje', nombre: 'Personajes' },
  { id: 'barco', nombre: 'Barcos' },
  { id: 'isla', nombre: 'Islas' },
  { id: 'arco', nombre: 'Arcos' },
]

export function PanelFichas({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.fichas as VistaFichas | undefined
  const { indice } = useDatos(`${v.sistema.datos.generado}|${v.spoilers.activo ? v.spoilers.cap : 0}`)
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState<TipoFicha | null>(null)
  const [rotulo, setRotulo] = useState(e?.rotulo ?? '')
  const resultados = useMemo(() => buscar(indice, q, { tipos: tipo ? [tipo] : undefined, max: 30 }), [indice, q, tipo])
  const accion = (a: unknown) => enviar('fichas', a)
  if (!e) return null
  const ficha = e.ficha

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
      <section className="panel min-w-0 space-y-3 p-4">
        <label className="block space-y-1">
          <span className="etiqueta">Buscar en OPBD</span>
          <input className="campo" type="search" placeholder="Zoro, Thousand Sunny, Wano…" value={q} onChange={(x) => setQ(x.target.value)} autoFocus />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo">
          {TIPOS.map((t) => (
            <button key={t.nombre} aria-pressed={tipo === t.id} onClick={() => setTipo(t.id)} className={`boton min-h-8 px-3 text-sm ${tipo === t.id ? 'ring-1 ring-berry' : ''}`}>
              {t.nombre}
            </button>
          ))}
        </div>
        {!indice.length && <p className="text-niebla">No hay datos de OPBD cargados (míralo en Inicio).</p>}
        {q && indice.length > 0 && !resultados.length && <p className="text-niebla">Nada con «{q}».</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {resultados.map((r) => (
            <li key={`${r.tipo}-${r.id}`}>
              <button onClick={() => accion({ t: 'elegir', ref: { tipo: r.tipo, id: r.id } })} className="flex w-full items-center gap-3 rounded-xl bg-white/5 p-2 text-left hover:bg-white/10">
                <Imagen src={r.imagen} alt={r.nombre} className="size-12 shrink-0 rounded-lg text-xl" />
                <span className="min-w-0">
                  <span className="line-clamp-2 break-words leading-tight font-semibold">{r.nombre}</span>
                  <span className="block truncate text-sm text-niebla">
                    {r.tipo}
                    {r.detalle ? ` · ${r.detalle}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-4">
        <section className="panel space-y-3 p-4">
          <h2 className="etiqueta">Ficha elegida</h2>
          {ficha ? (
            <>
              <div className="flex gap-3">
                <Imagen src={ficha.imagen} alt={ficha.titulo} className="size-24 shrink-0 rounded-xl text-4xl" />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold">{ficha.titulo}</p>
                  <dl className="text-sm">
                    {ficha.lineas.map(([k, val]) => (
                      <div key={k}>
                        <dt className="inline text-niebla">{k}: </dt>
                        <dd className="inline">{val}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
              {e.visible ? (
                <button className="boton w-full" onClick={() => accion({ t: 'ocultar' })}>
                  Quitar de OBS
                </button>
              ) : (
                <button className="boton boton-principal w-full" onClick={() => accion({ t: 'mostrar' })}>
                  Enseñar en OBS
                </button>
              )}
            </>
          ) : (
            <p className="text-niebla">Elige un resultado de la búsqueda.</p>
          )}
        </section>

        <section className="panel space-y-3 p-4">
          <label className="block space-y-1">
            <span className="etiqueta">Rótulo</span>
            <input
              className="campo"
              maxLength={120}
              placeholder="Tema de hoy: el final de Wano"
              value={rotulo}
              onChange={(x) => setRotulo(x.target.value)}
              onBlur={() => accion({ t: 'rotulo', texto: rotulo })}
            />
          </label>
          <div className="flex gap-2">
            <button
              className="boton boton-principal flex-1"
              disabled={!rotulo.trim()}
              onClick={() => {
                accion({ t: 'rotulo', texto: rotulo })
                accion({ t: 'verRotulo', visible: true })
              }}
            >
              {e.rotuloVisible ? 'Actualizar' : 'Enseñar'}
            </button>
            <button className="boton flex-1" disabled={!e.rotuloVisible} onClick={() => accion({ t: 'verRotulo', visible: false })}>
              Quitar
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
