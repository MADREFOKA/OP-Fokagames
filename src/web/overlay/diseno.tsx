/**
 * Colocación de lo que sale en OBS. Cada elemento va dentro de una <Caja>, que lo pone donde diga el diseño
 * (posición, tamaño, visible). Con ?editar=1 (la vista previa del panel) las cajas se arrastran y se escalan, y
 * los cambios se mandan al panel, que los guarda.
 */
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TEMA_DEFECTO, type Caja as TCaja, type Elemento, type Tema } from '../../shared/diseno'

/** Juego que se está colocando desde el panel (null = OBS normal). */
export const EDITAR = new URLSearchParams(location.search).get('editar')

export type CambioCaja = { t: 'opf-caja'; id: string; caja: Partial<TCaja> } | { t: 'opf-elegir'; id: string | null }

type Ctx = {
  cajas: Record<string, Elemento>
  escala: number
  elegida: string | null
  elegir: (id: string | null) => void
}
/** Tema actual (para saber si hay sonidos, etc.). */
export const TemaCtx = createContext<Tema>(TEMA_DEFECTO)

const DisenoCtx = createContext<Ctx>({ cajas: {}, escala: 1, elegida: null, elegir: () => {} })

const mandar = (m: CambioCaja) => {
  if (window.parent !== window) window.parent.postMessage(m, location.origin)
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Variables de color del tema para todo lo que cuelga del lienzo. */
export function variablesTema(t: Tema): CSSProperties {
  const [r, g, b] = rgb(t.panel)
  const [br, bg, bb] = rgb(t.borde)
  // Con fondo claro y poca transparencia la sombra del texto ensucia: se quita.
  const claro = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6 && t.opacidad > 0.6
  return {
    ['--c-sombra-texto' as string]: claro ? 'none' : '0 2px 8px rgb(0 0 0 / 0.75)',
    ['--c-panel' as string]: `rgb(${r} ${g} ${b} / ${t.opacidad})`,
    ['--c-panel-2' as string]: `rgb(${r} ${g} ${b} / ${Math.max(0, t.opacidad - 0.06)})`,
    ['--c-panel-solido' as string]: t.panel,
    ['--c-borde' as string]: t.borde,
    ['--c-borde-suave' as string]: `rgb(${br} ${bg} ${bb} / 0.4)`,
    ['--c-acento' as string]: t.acento,
    ['--c-texto' as string]: t.texto,
    ['--c-suave' as string]: t.suave,
    ['--c-acierto' as string]: t.acierto,
    ['--c-fallo' as string]: t.fallo,
    ['--c-radio' as string]: `${t.esquinas}px`,
  }
}

export function ProveedorDiseno({ cajas, escala, tema, children }: { cajas: Record<string, Elemento>; escala: number; tema: Tema; children: ReactNode }) {
  const [elegida, setElegida] = useState<string | null>(null)
  // El panel también puede elegir una caja desde su lista.
  useEffect(() => {
    if (!EDITAR) return
    const oir = (ev: MessageEvent) => {
      if (ev.origin !== location.origin) return
      const m = ev.data as CambioCaja
      if (m?.t === 'opf-elegir') setElegida(m.id)
    }
    addEventListener('message', oir)
    return () => removeEventListener('message', oir)
  }, [])
  const elegir = (id: string | null) => {
    setElegida(id)
    mandar({ t: 'opf-elegir', id })
  }
  return (
    <TemaCtx.Provider value={tema}>
      <DisenoCtx.Provider value={{ cajas, escala, elegida, elegir }}>{children}</DisenoCtx.Provider>
    </TemaCtx.Provider>
  )
}

const AJUSTE = 10
const ajustar = (v: number) => Math.round(v / AJUSTE) * AJUSTE

/**
 * Un elemento colocable. Si no tiene nada que enseñar (children vacío), en OBS no ocupa nada; en el editor
 * se ve un hueco con su nombre para poder moverlo igual.
 */
export function Caja({ id, children, className = '' }: { id: string; children?: ReactNode; className?: string }) {
  const { cajas, escala, elegida, elegir } = useContext(DisenoCtx)
  const base = cajas[id]
  const [local, setLocal] = useState<Partial<TCaja> | null>(null)
  const [guias, setGuias] = useState<{ v: boolean; h: boolean }>({ v: false, h: false })
  const arrastre = useRef<{ modo: 'mover' | 'escalar'; x0: number; y0: number; caja: TCaja } | null>(null)
  useEffect(() => setLocal(null), [base?.x, base?.y, base?.escala])
  if (!base) return null
  const c = { ...base, ...local }
  const vacio = children === null || children === undefined || children === false
  if (!EDITAR && (!c.visible || vacio)) return null

  const desplazar = c.ancla === 'abajo' ? 'translateY(-100%)' : c.ancla === 'centro' ? 'translateY(-50%)' : ''
  const origen = c.ancla === 'abajo' ? 'bottom left' : c.ancla === 'centro' ? 'left center' : 'top left'
  const estilo: CSSProperties = {
    position: 'absolute',
    left: c.x,
    top: c.y,
    width: c.w,
    transform: `${desplazar} scale(${c.escala})`,
    transformOrigin: origen,
    zIndex: elegida === id ? 50 : undefined,
  }

  const empezar = (modo: 'mover' | 'escalar') => (ev: React.PointerEvent) => {
    if (!EDITAR) return
    ev.preventDefault()
    ev.stopPropagation()
    ;(ev.target as HTMLElement).setPointerCapture(ev.pointerId)
    arrastre.current = { modo, x0: ev.clientX, y0: ev.clientY, caja: { x: c.x, y: c.y, escala: c.escala, visible: c.visible } }
    elegir(id)
  }
  const mover = (ev: React.PointerEvent) => {
    const a = arrastre.current
    if (!a) return
    const dx = (ev.clientX - a.x0) / escala
    const dy = (ev.clientY - a.y0) / escala
    if (a.modo === 'mover') {
      let x = ajustar(a.caja.x + dx)
      const y = ajustar(a.caja.y + dy)
      // Guía para centrar en horizontal.
      const centro = x + (c.w * a.caja.escala) / 2
      const v = Math.abs(centro - 960) < 14
      if (v) x = Math.round(960 - (c.w * a.caja.escala) / 2)
      setGuias({ v, h: false })
      setLocal({ x, y })
    } else {
      const escalaN = Math.min(3, Math.max(0.2, Math.round(((c.w * a.caja.escala + dx) / c.w) * 100) / 100))
      setLocal({ escala: escalaN })
    }
  }
  const soltar = () => {
    if (!arrastre.current) return
    arrastre.current = null
    setGuias({ v: false, h: false })
    if (local) mandar({ t: 'opf-caja', id, caja: local })
  }

  if (!EDITAR) return (
    <div style={estilo} className={className}>
      {children}
    </div>
  )
  return (
    <>
      {guias.v && <div className="ov-guia" style={{ left: 959, top: 0, width: 2, height: 1080 }} />}
      <div
        style={estilo}
        className={`ov-caja ${elegida === id ? 'elegida' : ''} ${c.visible ? '' : 'oculta'} ${className}`}
        onPointerDown={empezar('mover')}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        {elegida === id && <span className="ov-nombre-caja">{c.nombre}{c.visible ? '' : ' (oculto)'}</span>}
        {vacio ? (
          <div className="ov-hueco" style={{ height: c.h }}>
            {c.nombre}
          </div>
        ) : (
          children
        )}
        {elegida === id && <span className="ov-asa" onPointerDown={empezar('escalar')} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} aria-label="Cambiar tamaño" />}
      </div>
    </>
  )
}

/** Fuente de un medio: archivo de la carpeta Medios, de los que trae la app, o una URL. */
export const fuente = (s: string) => (/^https?:\/\//i.test(s) ? s : s.startsWith('app:') ? `${s.slice(4)}` : `/medios/${encodeURIComponent(s)}`)
export const esVideo = (s: string) => /\.(webm|mp4|mov)(\?|$)/i.test(s)
export const esSonido = (s: string) => /\.(wav|mp3|ogg|m4a)(\?|$)/i.test(s)

/** Toca un sonido (si el tema tiene los sonidos activados). En el editor no suena nada. */
export function sonar(src: string | undefined, tema: Tema) {
  if (!src || !tema.sonidos || EDITAR) return
  const a = new Audio(fuente(src))
  a.volume = Math.max(0, Math.min(1, (tema.volumen ?? 80) / 100))
  void a.play().catch(() => {})
}
