import { useEffect, useState } from 'react'
import { RONDAS, type Peldano } from '../../shared/juegos/escalera'

/** Tabla para cambiar las rondas: puntos, nivel de las preguntas y seguros. Solo entre partidas. */
export function EditarEscalera({ rondas, bloqueada, onGuardar }: { rondas: Peldano[]; bloqueada: boolean; onGuardar: (r: Peldano[]) => void }) {
  const [r, setR] = useState(rondas)
  useEffect(() => setR(rondas), [rondas])
  const cambiada = JSON.stringify(r) !== JSON.stringify(rondas)
  const poner = (i: number, x: Partial<Peldano>) => setR(r.map((p, k) => (k === i ? { ...p, ...x } : p)))
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="etiqueta">Rondas y puntos</span>
        {bloqueada && <span className="text-sm text-niebla">· se cambian entre partidas</span>}
        <div className="ml-auto flex gap-2">
          <button className="boton min-h-8 px-3 text-sm" disabled={bloqueada || r.length >= 30} onClick={() => setR([...r, { ronda: r.length + 1, dificultad: 5, puntos: (r[r.length - 1]?.puntos ?? 0) * 2 || 100, seguro: false }])}>
            Añadir ronda
          </button>
          <button className="boton min-h-8 px-3 text-sm" disabled={bloqueada || r.length <= 1} onClick={() => setR(r.slice(0, -1))}>
            Quitar la última
          </button>
          <button className="boton min-h-8 px-3 text-sm" disabled={bloqueada} onClick={() => setR(RONDAS)}>
            Como venía
          </button>
          <button className="boton boton-principal min-h-8 px-3 text-sm" disabled={bloqueada || !cambiada} onClick={() => onGuardar(r)}>
            Guardar
          </button>
        </div>
      </div>
      <div className="max-h-80 overflow-y-auto rounded-xl bg-white/4">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-tinta text-left text-niebla">
            <tr>
              <th className="px-3 py-1.5 font-semibold">Ronda</th>
              <th className="px-3 py-1.5 font-semibold">Puntos</th>
              <th className="px-3 py-1.5 font-semibold">Nivel de pregunta (1–5)</th>
              <th className="px-3 py-1.5 font-semibold">Seguro</th>
            </tr>
          </thead>
          <tbody>
            {r.map((p, i) => (
              <tr key={i} className="border-t border-white/5">
                <td className="px-3 py-1">{i + 1}</td>
                <td className="px-3 py-1">
                  <input type="number" min={0} className="campo min-h-8 w-32 px-2" disabled={bloqueada} value={p.puntos} onChange={(e) => poner(i, { puntos: Number(e.target.value) })} aria-label={`Puntos de la ronda ${i + 1}`} />
                </td>
                <td className="px-3 py-1">
                  <input type="number" min={1} max={5} className="campo min-h-8 w-20 px-2" disabled={bloqueada} value={p.dificultad} onChange={(e) => poner(i, { dificultad: Number(e.target.value) })} aria-label={`Nivel de la ronda ${i + 1}`} />
                </td>
                <td className="px-3 py-1">
                  <input type="checkbox" disabled={bloqueada} checked={p.seguro} onChange={(e) => poner(i, { seguro: e.target.checked })} aria-label={`La ronda ${i + 1} es seguro`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
