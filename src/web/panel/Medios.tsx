/** Elegir una imagen, animación o sonido: el que trae la app, uno de la carpeta Medios o uno nuevo que se sube. */
import { useState } from 'react'
import { pinGuardado } from '../comun/conexion'
import type { Enviar } from './main'

export type TipoMedio = 'imagen' | 'anim' | 'sonido' | 'audio'

const EXT: Record<TipoMedio, RegExp> = {
  imagen: /\.(png|jpe?g|gif|webp|avif|svg)$/i,
  anim: /\.(png|jpe?g|gif|webp|avif|svg|webm|mp4)$/i,
  sonido: /\.(wav|mp3|ogg|m4a)$/i,
  audio: /\.(wav|mp3|ogg|m4a|webm|mp4)$/i,
}
const ACEPTA: Record<TipoMedio, string> = { imagen: 'image/*', anim: 'image/*,video/webm,video/mp4', sonido: 'audio/*', audio: 'audio/*,video/mp4,video/webm' }

/** Ruta para ver o escuchar un medio desde el panel. */
export const urlMedio = (s: string) => (/^https?:\/\//i.test(s) ? s : s.startsWith('app:') ? `/${s.slice(4)}` : `/medios/${encodeURIComponent(s)}`)

async function subir(f: File): Promise<{ ok: boolean; nombre?: string; error?: string }> {
  const pin = pinGuardado()
  const r = await fetch(`/api/medios?nombre=${encodeURIComponent(f.name)}`, { method: 'POST', headers: pin ? { 'X-Pin': pin } : {}, body: f })
  return (await r.json().catch(() => ({ ok: false, error: `error ${r.status}` }))) as { ok: boolean; nombre?: string; error?: string }
}

export function ElegirMedio({
  tipo,
  valor,
  defecto,
  medios,
  onCambio,
  enviar,
  etiqueta,
}: {
  tipo: TipoMedio
  valor: string
  /** Lo que se usa si no se elige nada (app:… o vacío = nada). */
  defecto: string
  medios: string[]
  onCambio: (v: string) => void
  enviar: Enviar
  etiqueta: string
}) {
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const lista = medios.filter((m) => EXT[tipo].test(m))
  const actual = valor || defecto
  const esUrl = /^https?:\/\//i.test(valor)
  return (
    <div className="flex items-center gap-1.5">
      {tipo === 'imagen' && actual && <img src={urlMedio(actual)} alt="" className="size-10 rounded border border-white/15 object-cover" />}
      <select
        className="campo min-h-9 w-44 min-w-0 py-0 text-sm"
        aria-label={etiqueta}
        value={esUrl ? '__url' : valor}
        onChange={(e) => {
          if (e.target.value === '__url') {
            const u = prompt('Pega la dirección (https://…)')
            if (u && /^https?:\/\//i.test(u.trim())) onCambio(u.trim())
          } else onCambio(e.target.value)
        }}
      >
        <option value="">{defecto ? 'El de la app' : 'Ninguno'}</option>
        {lista.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
        {esUrl && <option value="__url">{valor.slice(0, 40)}…</option>}
        <option value="__url">Pegar una dirección web…</option>
      </select>
      <label className={`boton min-h-9 px-3 text-sm ${subiendo ? 'opacity-50' : ''}`}>
        {subiendo ? 'Subiendo…' : 'Subir'}
        <input
          type="file"
          accept={ACEPTA[tipo]}
          className="sr-only"
          disabled={subiendo}
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            setSubiendo(true)
            setError('')
            const r: { ok: boolean; nombre?: string; error?: string } = await subir(f).catch((x) => ({ ok: false, error: (x as Error).message }))
            setSubiendo(false)
            if (r.ok && r.nombre) onCambio(r.nombre)
            else setError(r.error ?? 'No se ha podido subir')
          }}
        />
      </label>
      {actual && (
        <button className="boton min-h-9 px-3 text-sm" onClick={() => enviar(null, { t: 'probarMedio', src: actual })} title="Se ve o suena en OBS">
          Probar
        </button>
      )}
      {error && <span className="text-sm text-berry" role="alert">{error}</span>}
    </div>
  )
}
