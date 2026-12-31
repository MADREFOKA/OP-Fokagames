/**
 * Diseño de lo que sale en OBS: colores del tema (para todos los juegos) y, por juego, dónde va cada cosa, de
 * qué tamaño y si se enseña. Se arrastra directamente sobre la vista previa, como en OBS.
 */
import { useEffect, useRef, useState } from 'react'
import { cajasDe, ELEMENTOS, TEMAS, type Caja, type Tema } from '../../shared/diseno'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'

const COLORES: [keyof Tema, string][] = [
  ['panel', 'Fondo de los recuadros'],
  ['borde', 'Filo'],
  ['acento', 'Realce'],
  ['texto', 'Texto'],
  ['suave', 'Texto secundario'],
  ['acierto', 'Acierto'],
  ['fallo', 'Fallo'],
]

function Tema({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const t = v.diseno.tema
  const poner = (x: Partial<Tema>) => enviar(null, { t: 'disenoTema', tema: x })
  return (
    <section className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl font-bold">Colores (todos los juegos)</h2>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {TEMAS.map((x) => (
            <button key={x.nombre} className="boton min-h-8 px-3 text-sm" onClick={() => enviar(null, { t: 'disenoTema', tema: x.tema, base: true })}>
              <span className="size-3 rounded-full border border-white/30" style={{ background: x.tema.panel }} aria-hidden />
              <span className="size-3 rounded-full" style={{ background: x.tema.acento }} aria-hidden />
              {x.nombre}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {COLORES.map(([k, nombre]) => (
          <label key={k} className="flex items-center gap-3">
            <input type="color" value={t[k] as string} onChange={(e) => poner({ [k]: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-white/15 bg-transparent" />
            <span className="text-sm">{nombre}</span>
          </label>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Transparencia del fondo: {Math.round((1 - t.opacidad) * 100)}%</span>
          <input type="range" min={0} max={100} value={Math.round(t.opacidad * 100)} onChange={(e) => poner({ opacidad: Number(e.target.value) / 100 })} className="w-full" />
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Esquinas: {t.esquinas} px</span>
          <input type="range" min={0} max={30} value={t.esquinas} onChange={(e) => poner({ esquinas: Number(e.target.value) })} className="w-full" />
        </label>
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={t.cristal} onChange={(e) => poner({ cristal: e.target.checked })} />
          Desenfocar lo de detrás (cristal)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={t.sonidos} onChange={(e) => poner({ sonidos: e.target.checked })} />
          Sonidos en OBS
        </label>
        <label className="flex items-center gap-3">
          Volumen
          <input type="range" min={0} max={100} step={5} value={t.volumen ?? 80} disabled={!t.sonidos} onChange={(e) => poner({ volumen: Number(e.target.value) })} className="w-40" />
          <span className="w-10 text-right tabular-nums text-niebla">{t.volumen ?? 80}%</span>
          <button type="button" className="boton" disabled={!t.sonidos} onClick={() => { const a = new Audio('/sonidos/revelar.ogg'); a.volume = (t.volumen ?? 80) / 100; void a.play().catch(() => {}) }}>
            Probar
          </button>
        </label>
      </div>
    </section>
  )
}

/** Lienzo 1920×1080 con el overlay real en modo edición: se arrastran y escalan las cajas. */
function Lienzo({ juego, elegida, setElegida, diseno, enviar }: { juego: string; elegida: string | null; setElegida: (id: string | null) => void; diseno: VistaControl['diseno']; enviar: Enviar }) {
  const caja = useRef<HTMLDivElement>(null)
  const marco = useRef<HTMLIFrameElement>(null)
  const [escala, setEscala] = useState(0.4)
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(() => setEscala(el.clientWidth / 1920))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Lo que se cambia en el lienzo se guarda.
  useEffect(() => {
    const oir = (ev: MessageEvent) => {
      if (ev.origin !== location.origin || ev.source !== marco.current?.contentWindow) return
      const m = ev.data as { t: string; id: string | null; caja?: Partial<Caja> }
      if (m?.t === 'opf-caja' && m.id) enviar(null, { t: 'disenoCaja', juego, id: m.id, caja: m.caja })
      else if (m?.t === 'opf-elegir') setElegida(m.id)
    }
    addEventListener('message', oir)
    return () => removeEventListener('message', oir)
  }, [juego, enviar, setElegida])
  // El lienzo recibe el diseño completo (puede ser de un juego que no está en marcha) y qué caja está elegida.
  useEffect(() => {
    marco.current?.contentWindow?.postMessage({ t: 'opf-diseno', juego, tema: diseno.tema, cajas: cajasDe(diseno, juego) }, location.origin)
  }, [diseno, juego])
  useEffect(() => {
    marco.current?.contentWindow?.postMessage({ t: 'opf-elegir', id: elegida }, location.origin)
  }, [elegida])
  return (
    <div
      ref={caja}
      className="relative aspect-video overflow-hidden rounded-lg ring-1 ring-white/10"
      style={{ background: 'repeating-conic-gradient(#151c29 0 25%, #1b2332 0 50%) 0 0 / 24px 24px' }}
    >
      <iframe
        ref={marco}
        title="Lienzo de OBS para colocar"
        src={`/overlay?editar=${encodeURIComponent(juego)}`}
        onLoad={() => marco.current?.contentWindow?.postMessage({ t: 'opf-diseno', juego, tema: diseno.tema, cajas: cajasDe(diseno, juego) }, location.origin)}
        className="absolute left-0 top-0 origin-top-left border-0"
        style={{ width: 1920, height: 1080, transform: `scale(${escala})` }}
      />
    </div>
  )
}

function Numero({ valor, onCambio, paso = 10, etiqueta }: { valor: number; onCambio: (n: number) => void; paso?: number; etiqueta: string }) {
  const [t, setT] = useState(String(valor))
  useEffect(() => setT(String(valor)), [valor])
  return (
    <input
      type="number"
      step={paso}
      className="campo min-h-8 w-20 px-2 text-sm"
      value={t}
      aria-label={etiqueta}
      onChange={(e) => setT(e.target.value)}
      onBlur={() => Number.isFinite(Number(t)) && Number(t) !== valor && onCambio(Number(t))}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

export function PanelDiseno({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const conElementos = v.juegos.filter((j) => j.disponible && ELEMENTOS[j.id])
  const [juego, setJuego] = useState(() => (v.juego && ELEMENTOS[v.juego] ? v.juego : conElementos[0]?.id ?? 'yonkoncurso'))
  const [elegida, setElegida] = useState<string | null>(null)
  const cajas = cajasDe(v.diseno, juego)
  const poner = (id: string, c: Partial<Caja>) => enviar(null, { t: 'disenoCaja', juego, id, caja: c })
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-bold">Colocación en OBS</h2>
          <select className="campo w-auto" value={juego} onChange={(e) => (setJuego(e.target.value), setElegida(null))} aria-label="Juego">
            {conElementos.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nombre}
                {j.id === v.juego ? ' (en marcha)' : ''}
              </option>
            ))}
          </select>
          <button className="ml-auto text-sm text-niebla underline" onClick={() => confirm('¿Volver a colocar todo este juego como venía?') && enviar(null, { t: 'disenoReiniciar', juego })}>
            Restablecer este juego
          </button>
        </div>
        <p className="text-sm text-niebla">
          Arrastra cada recuadro; con la esquina azul cambias el tamaño. {juego !== v.juego && 'Este juego no está en marcha: se ven huecos con el nombre de cada cosa.'}
        </p>
        <Lienzo juego={juego} elegida={elegida} setElegida={setElegida} diseno={v.diseno} enviar={enviar} />
        <ul className="divide-y divide-white/5">
          {Object.values(cajas).map((c) => (
            <li key={c.id} className={`flex flex-wrap items-center gap-3 py-2 ${elegida === c.id ? 'bg-white/5' : ''}`}>
              <label className="flex min-w-56 items-center gap-2">
                <input type="checkbox" checked={c.visible} onChange={(e) => poner(c.id, { visible: e.target.checked })} />
                <button className={`text-left ${c.visible ? '' : 'text-niebla line-through'}`} onClick={() => setElegida(c.id)}>
                  {c.nombre}
                </button>
              </label>
              <span className="flex items-center gap-1 text-sm text-niebla">
                X <Numero valor={c.x} etiqueta={`Posición X de ${c.nombre}`} onCambio={(x) => poner(c.id, { x })} />
              </span>
              <span className="flex items-center gap-1 text-sm text-niebla">
                Y <Numero valor={c.y} etiqueta={`Posición Y de ${c.nombre}`} onCambio={(y) => poner(c.id, { y })} />
              </span>
              <span className="flex items-center gap-1 text-sm text-niebla">
                Tamaño <Numero valor={Math.round(c.escala * 100)} paso={5} etiqueta={`Tamaño de ${c.nombre} en %`} onCambio={(n) => poner(c.id, { escala: n / 100 })} />%
              </span>
              <button className="ml-auto text-sm text-niebla underline" onClick={() => enviar(null, { t: 'disenoReiniciar', juego, id: c.id })}>
                Como venía
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Tema v={v} enviar={enviar} />
    </div>
  )
}
