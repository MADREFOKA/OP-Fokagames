import { useEffect, useMemo, useState } from 'react'
import { buscar } from '../../shared/buscador'
import type { Personaje } from '../../shared/datos'
import { MAX_TOP, type EstadoTop8, type EstadoTopLibre, type ItemTop } from '../../shared/juegos/tops'
import type { VistaControl } from '../../shared/protocolo'
import { Imagen } from '../comun/Imagen'
import { useDatos } from '../comun/useDatos'
import type { Enviar } from './main'
import { ElegirMedio, urlMedio } from './Medios'

/** Buscador de personajes de los datos (con escribir a mano si no está). */
export function Buscador({ v, alElegir, placeholder = 'Buscar personaje…', soloDatos = false }: { v: VistaControl; alElegir: (x: ItemTop & { id?: number }) => void; placeholder?: string; soloDatos?: boolean }) {
  const { indice } = useDatos(`${v.sistema.datos.generado}|${v.spoilers.activo ? v.spoilers.cap : 0}`)
  const [q, setQ] = useState('')
  const r = useMemo(() => buscar(indice, q, { tipos: ['personaje'], max: 8 }), [indice, q])
  const elegir = (x: ItemTop & { id?: number }) => {
    alElegir(x)
    setQ('')
  }
  return (
    <div className="relative">
      <input
        className="campo"
        type="search"
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          if (r[0]) elegir({ nombre: r[0].nombre, imagen: r[0].imagen, id: r[0].id })
          else if (q.trim() && !soloDatos) elegir({ nombre: q.trim(), imagen: null })
        }}
        aria-label={placeholder}
      />
      {q && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-white/10 bg-tinta p-1 shadow-xl">
          {r.map((x) => (
            <li key={x.id}>
              <button className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left hover:bg-white/10" onClick={() => elegir({ nombre: x.nombre, imagen: x.imagen, id: x.id })}>
                <Imagen src={x.imagen} alt="" className="size-9 shrink-0 rounded text-sm" />
                <span className="line-clamp-2 break-words leading-tight">{x.nombre}</span>
              </button>
            </li>
          ))}
          {!soloDatos && (
            <li>
              <button className="w-full rounded-lg p-1.5 text-left text-sm text-niebla hover:bg-white/10" onClick={() => elegir({ nombre: q.trim(), imagen: null })}>
                Usar «{q.trim()}» tal cual
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

/** Título que se guarda al dejar de escribir. */
function Titulo({ valor, onGuardar, placeholder }: { valor: string; onGuardar: (t: string) => void; placeholder: string }) {
  const [t, setT] = useState(valor)
  useEffect(() => setT(valor), [valor])
  return (
    <input className="campo" placeholder={placeholder} value={t} maxLength={80} onChange={(e) => setT(e.target.value)} onBlur={() => t !== valor && onGuardar(t)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} aria-label="Título" />
  )
}

/** Personajes al azar de los datos, con un tope de dificultad para no sacar secundarios imposibles. */
function AlAzar({ v, n, alElegir }: { v: VistaControl; n: number; alElegir: (l: ItemTop[]) => void }) {
  const { datos } = useDatos(`${v.sistema.datos.generado}|${v.spoilers.activo ? v.spoilers.cap : 0}`)
  const [max, setMax] = useState(2)
  const [cuantos, setCuantos] = useState(n || 8)
  const sacar = () => {
    const pool = (datos?.personajes ?? []).filter((p: Personaje) => p.dificultad <= max && p.imagen)
    const l = [...pool].sort(() => Math.random() - 0.5).slice(0, cuantos)
    alElegir(l.map((p) => ({ nombre: p.nombre, imagen: p.imagen })))
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="space-y-1">
        <span className="etiqueta">Cuántos</span>
        <input type="number" className="campo w-20" min={2} max={MAX_TOP} value={cuantos} onChange={(e) => setCuantos(Math.min(MAX_TOP, Math.max(2, Number(e.target.value) || 8)))} />
      </label>
      <label className="space-y-1">
        <span className="etiqueta">Lo conocidos que son</span>
        <select className="campo w-auto" value={max} onChange={(e) => setMax(Number(e.target.value))}>
          <option value={1}>Solo los muy conocidos</option>
          <option value={2}>Conocidos</option>
          <option value={3}>También secundarios</option>
          <option value={5}>Cualquiera</option>
        </select>
      </label>
      <button className="boton" disabled={!datos} onClick={() => confirm('¿Cambiar la lista por personajes al azar?') && sacar()}>
        Sacar al azar
      </button>
    </div>
  )
}

export function PanelTop8({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.top8 as EstadoTop8 | undefined
  const a = (x: unknown) => enviar('top8', x)
  if (!e) return null
  const empezado = e.salidos > 0
  const ultimo = e.lista[e.salidos - 1]
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div className="space-y-1">
          <span className="etiqueta">Título del top</span>
          <Titulo valor={e.titulo} onGuardar={(titulo) => a({ t: 'titulo', titulo })} placeholder="Ej.: Ordena de más a menos fuerte" />
        </div>
        <p className="text-sm text-niebla">Van saliendo de uno en uno, en el orden de esta lista; ellos los colocan en su pizarra sin saber cuál viene después.</p>
        <ol className="space-y-1.5">
          {e.lista.map((x, i) => (
            <li key={`${i}-${x.nombre}`} className={`flex items-center gap-3 rounded-xl p-2 ${i < e.salidos ? 'bg-berry/10' : 'bg-white/4'}`}>
              <span className="w-6 text-right font-display font-bold text-niebla">{i + 1}</span>
              <Imagen src={x.imagen} alt="" className="size-11 shrink-0 rounded text-lg" />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {x.nombre}
                {i < e.salidos && <span className="ml-2 text-sm font-normal text-berry">ya ha salido</span>}
              </span>
              {i >= e.salidos && (
                <span className="flex gap-1">
                  <button className="boton min-h-8 px-2 text-sm" disabled={i === e.salidos} onClick={() => a({ t: 'mover', i, a: i - 1 })} aria-label={`Subir ${x.nombre}`}>
                    ↑
                  </button>
                  <button className="boton min-h-8 px-2 text-sm" disabled={i === e.lista.length - 1} onClick={() => a({ t: 'mover', i, a: i + 1 })} aria-label={`Bajar ${x.nombre}`}>
                    ↓
                  </button>
                  <button className="boton min-h-8 px-2 text-sm" onClick={() => a({ t: 'quitar', i })} aria-label={`Quitar a ${x.nombre}`}>
                    ✕
                  </button>
                </span>
              )}
            </li>
          ))}
        </ol>
        {e.lista.length < MAX_TOP && <Buscador v={v} alElegir={(item) => a({ t: 'anadir', item })} placeholder="Añadir personaje…" />}
        {!empezado && <AlAzar v={v} n={e.lista.length || 8} alElegir={(lista) => a({ t: 'lista', lista })} />}
        {e.lista.length > 0 && !empezado && (
          <button className="text-sm text-niebla underline" onClick={() => confirm('¿Vaciar la lista?') && a({ t: 'lista', lista: [] })}>
            Vaciar la lista
          </button>
        )}
      </section>

      <aside className="panel h-fit space-y-4 p-5">
        <p className="text-lg">
          Han salido <strong>{e.salidos}</strong> de {e.lista.length}
        </p>
        {ultimo && (
          <div className="flex items-center gap-3">
            <Imagen src={ultimo.imagen} alt="" className="size-16 shrink-0 rounded-lg text-2xl" />
            <span className="font-display text-lg font-bold">{ultimo.nombre}</span>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="boton boton-principal flex-1 text-lg" disabled={e.salidos >= e.lista.length} onClick={() => a({ t: 'siguiente' })}>
            {e.salidos ? 'Siguiente' : 'Sacar el primero'}
          </button>
          <button className="boton" disabled={!e.salidos} onClick={() => a({ t: 'anterior' })}>
            Atrás
          </button>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={e.verActual} onChange={(x) => a({ t: 'verActual', ver: x.target.checked })} />
          Enseñar en grande el último
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={e.verSalidos} onChange={(x) => a({ t: 'verSalidos', ver: x.target.checked })} />
          Enseñar los que ya han salido
        </label>
        {empezado && (
          <button className="text-sm text-niebla underline" onClick={() => confirm('¿Empezar otra vez desde el primero?') && a({ t: 'reiniciar' })}>
            Empezar otra vez
          </button>
        )}
      </aside>
    </div>
  )
}

export function PanelTopLibre({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.toplibre as EstadoTopLibre | undefined
  const a = (x: unknown) => enviar('toplibre', x)
  const [n, setN] = useState(String(e?.puestos.length ?? 8))
  useEffect(() => setN(String(e?.puestos.length ?? 8)), [e?.puestos.length])
  // Atajos: espacio revela el siguiente, F fallo.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement || ev.ctrlKey || ev.metaKey || ev.altKey) return
      if (ev.key === ' ') {
        ev.preventDefault()
        enviar('toplibre', { t: 'siguiente' })
      } else if (ev.key.toLowerCase() === 'f') enviar('toplibre', { t: 'fallo' })
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [enviar])
  if (!e) return null
  const vistos = e.puestos.filter((p) => p.visible).length
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 space-y-1">
            <span className="etiqueta">Título del ranking</span>
            <Titulo valor={e.titulo} onGuardar={(titulo) => a({ t: 'titulo', titulo })} placeholder="Ej.: Top 10 mejores openings" />
          </label>
          <label className="space-y-1">
            <span className="etiqueta">Puestos</span>
            <input type="number" min={1} max={MAX_TOP} className="campo w-24" value={n} onChange={(x) => setN(x.target.value)} onBlur={() => a({ t: 'puestos', n: Number(n) })} />
          </label>
        </div>
        <ol className="space-y-2">
          {e.puestos.map((p, i) => (
            <li key={i} className={`space-y-2 rounded-xl p-2.5 ${p.visible ? 'bg-berry/10 ring-1 ring-berry/40' : 'bg-white/4'}`}>
              <div className="flex items-center gap-3">
                <span className="w-9 text-center font-display text-2xl font-bold text-berry">{i + 1}</span>
                {p.imagen ? <img src={urlMedio(p.imagen)} alt="" referrerPolicy="no-referrer" className="h-11 w-16 shrink-0 rounded object-cover" /> : <span className="h-11 w-16 shrink-0 rounded border border-dashed border-white/15" />}
                <div className="min-w-0 flex-1">
                  {p.nombre ? (
                    <span className="line-clamp-2 break-words leading-tight font-semibold">{p.nombre}</span>
                  ) : (
                    <Buscador v={v} alElegir={(item) => a({ t: 'poner', i, item })} placeholder={`Puesto ${i + 1}: personaje o texto…`} />
                  )}
                </div>
                {p.nombre && (
                  <button className="boton min-h-8 px-2 text-sm" onClick={() => a({ t: 'poner', i, item: null })} aria-label={`Vaciar el puesto ${i + 1}`}>
                    ✕
                  </button>
                )}
                <button className={`boton min-h-8 px-3 text-sm ${p.visible ? 'ring-1 ring-berry' : ''}`} onClick={() => a({ t: 'revelar', i, ver: !p.visible })}>
                  {p.visible ? 'Ocultar' : 'Revelar'}
                </button>
              </div>
              {p.nombre && (
                <div className="pl-12">
                  <ElegirMedio
                    tipo="imagen"
                    etiqueta={`Imagen del puesto ${i + 1}`}
                    valor={p.imagen ?? ''}
                    defecto=""
                    medios={v.sistema.medios.archivos}
                    enviar={enviar}
                    onCambio={(img) => a({ t: 'poner', i, item: { nombre: p.nombre, imagen: img || null } })}
                  />
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      <aside className="panel h-fit space-y-4 p-5">
        <p className="text-lg">
          Revelados <strong>{vistos}</strong> de {e.puestos.length}
        </p>
        <button className="boton boton-principal w-full text-lg" disabled={vistos === e.puestos.length} onClick={() => a({ t: 'siguiente' })}>
          Revelar el siguiente <kbd className="text-xs opacity-70">Espacio</kbd>
        </button>
        <button className="boton w-full bg-fallo/50 text-lg" onClick={() => a({ t: 'fallo' })}>
          Fallo <kbd className="text-xs opacity-70">F</kbd>
        </button>
        <div className="flex gap-2">
          <button className="boton flex-1" onClick={() => a({ t: 'todos', ver: true })}>
            Revelar todos
          </button>
          <button className="boton flex-1" onClick={() => a({ t: 'todos', ver: false })}>
            Ocultar todos
          </button>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={e.visible} onChange={(x) => a({ t: 'ver', ver: x.target.checked })} />
          Enseñar el ranking en OBS
        </label>
        <button className="text-sm text-niebla underline" onClick={() => confirm('¿Vaciar todos los puestos?') && a({ t: 'limpiar' })}>
          Vaciar todo
        </button>
      </aside>
    </div>
  )
}
