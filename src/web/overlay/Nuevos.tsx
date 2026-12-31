/** Overlays de Draft de tripulación, Kaizokuodle en directo, Ordena la línea temporal y ¿Cuánto vale su recompensa? */
import { useEffect, useState } from 'react'
import type { VistaDraftPublica } from '../../shared/juegos/draft'
import { COLUMNAS_ODLE, type Pista, type VistaOdlePublica } from '../../shared/juegos/odle'
import type { VistaLineaPublica } from '../../shared/juegos/linea'
import type { VistaRecompensaPublica } from '../../shared/juegos/recompensa'
import { Imagen } from '../comun/Imagen'
import { ahoraNucleo } from '../comun/conexion'
import { Caja } from './diseno'

const berries = (n: number) => `${n.toLocaleString('es-ES')} ฿`

function Ranking({ titulo, l }: { titulo: string; l: { nombre: string; n: number }[] }) {
  if (!l.length) return null
  return (
    <div className="ov-panel ov-entra space-y-1.5 px-5 py-4">
      <p className="ov-etiqueta mb-1">{titulo}</p>
      {l.map((r, i) => (
        <p key={r.nombre + i} className="flex items-baseline gap-3 font-[Barlow_Condensed] text-[24px] font-bold">
          <span className="ov-acento w-6">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{r.nombre}</span>
          <span>{r.n}</span>
        </p>
      ))}
    </div>
  )
}

/* ───────────── Draft ───────────── */

export function OverlayDraft({ v }: { v: VistaDraftPublica }) {
  if (v.fase === 'preparar') return null
  const maxVotos = Math.max(1, ...(v.votos ?? [0]))
  return (
    <>
      <Caja id="equipos">
        <div className="flex h-full items-end justify-center gap-3">
          {v.equipos.map((q, i) => (
            <div
              key={i}
              className="ov-panel flex min-w-0 flex-1 flex-col gap-1.5 px-3 py-3"
              style={v.turnoDe === i ? { borderColor: 'var(--c-acento)' } : v.ganador === i ? { borderColor: 'var(--c-acierto)', boxShadow: '0 0 24px var(--c-acierto)' } : undefined}
            >
              <p className={`ov-titulo truncate text-center text-[30px] ${v.turnoDe === i ? 'ov-acento' : ''}`}>
                {q.nombre}
                {v.ganador === i && ' 🏆'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {v.puestos.map((p, j) => {
                  const f = q.fichajes[j]
                  return (
                    <div key={j} className="flex min-w-0 items-center gap-1.5 rounded bg-black/25 p-1">
                      {f ? <Imagen src={f.imagen} alt="" className="size-9 shrink-0 rounded text-lg" /> : <span className="size-9 shrink-0 rounded bg-white/5" />}
                      <span className="min-w-0 leading-tight">
                        <span className="ov-suave block truncate text-[13px]">{p}</span>
                        <span className="line-clamp-2 break-words leading-tight font-[Barlow_Condensed] text-[18px] font-bold">{f?.nombre ?? '—'}</span>
                      </span>
                    </div>
                  )
                })}
              </div>
              {v.votos && (
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full transition-all duration-500" style={{ width: `${(v.votos[i] / maxVotos) * 100}%`, background: 'var(--c-acento)' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </Caja>
      <Caja id="fichaje">
        {v.fase === 'draft' && v.ultimo ? (
          <div key={v.ultimo.n} className="ov-panel ov-entra flex items-center gap-5 px-6 py-5">
            <Imagen src={v.ultimo.fichaje.imagen} alt="" className="size-40 shrink-0 rounded-lg text-6xl" />
            <div className="min-w-0">
              <p className="ov-etiqueta">{v.equipos[v.ultimo.equipo]?.nombre} ficha</p>
              <p className="ov-titulo text-[54px] leading-none">{v.ultimo.fichaje.nombre}</p>
              <p className="ov-acento mt-2 font-[Barlow_Condensed] text-[28px] font-bold">{v.puestos[v.ultimo.puesto]}</p>
            </div>
          </div>
        ) : null}
      </Caja>
      <Caja id="votos">
        {v.votoAbierto ? (
          <div className="ov-panel ov-entra px-8 py-5 text-center">
            <p className="ov-titulo text-[46px]">¿Qué tripulación es mejor?</p>
            <p className="ov-suave mt-1 text-[22px]">Vota en el chat: {v.equipos.map((q, i) => `!${i + 1} ${q.nombre}`).join('   ')}</p>
          </div>
        ) : null}
      </Caja>
    </>
  )
}

/* ───────────── Kaizokuodle ───────────── */

const COLOR: Record<Pista['c'], string> = { si: 'var(--c-acierto)', parte: '#d9a32b', no: 'var(--c-fallo)' }

export function OverlayOdle({ v }: { v: VistaOdlePublica }) {
  if (v.fase === 'parado') return null
  return (
    <>
      <Caja id="pistas">
        <div className="ov-panel ov-entra flex items-center justify-center gap-5 px-6 py-4">
          {v.solucion ? (
            <>
              <Imagen src={v.solucion.imagen} alt="" className="size-20 shrink-0 rounded-lg text-4xl" />
              <div>
                <p className="ov-titulo text-[46px] leading-none">{v.solucion.nombre}</p>
                <p className="mt-1 font-[Barlow_Condensed] text-[22px] font-bold" style={{ color: v.ganador ? 'var(--c-acierto)' : 'var(--c-fallo)' }}>
                  {v.ganador ? `¡Lo adivina ${v.ganador} en ${v.total} intentos!` : 'Nadie lo ha adivinado'}
                </p>
              </div>
            </>
          ) : (
            <div className="text-center">
              <p className="ov-titulo text-[40px]">¿Quién es? {v.chat && <span className="ov-suave text-[24px]">Escribe un personaje en el chat</span>}</p>
              {v.pistas.length > 0 && (
                <p className="ov-acento mt-1 font-[Barlow_Condensed] text-[22px] font-bold">
                  {v.pistas.map((p) => `${p.col}: ${p.v}`).join('   ·   ')}
                </p>
              )}
            </div>
          )}
        </div>
      </Caja>
      <Caja id="tabla">
        {v.intentos.length ? (
          <div className="flex h-full flex-col justify-end gap-1.5">
            <div className="grid grid-cols-[230px_repeat(9,1fr)] gap-1.5 px-1 font-[Barlow_Condensed] text-[16px] font-bold uppercase tracking-wide">
              <span />
              {COLUMNAS_ODLE.map((c) => (
                <span key={c} className="ov-sombra-texto text-center">
                  {c}
                </span>
              ))}
            </div>
            {v.intentos.map((x, i) => (
              <div key={x.nombre} className={`grid grid-cols-[230px_repeat(9,1fr)] gap-1.5 ${i === 0 ? 'ov-entra' : ''}`}>
                <div className="ov-panel flex min-w-0 items-center gap-2 p-1.5" style={x.acierto ? { borderColor: 'var(--c-acierto)' } : undefined}>
                  <Imagen src={x.imagen} alt="" className="size-10 shrink-0 rounded text-lg" />
                  <span className="min-w-0 leading-tight">
                    <span className="line-clamp-2 break-words leading-tight font-[Barlow_Condensed] text-[20px] font-bold">{x.nombre}</span>
                    <span className="ov-suave block truncate text-[13px]">{x.quien}</span>
                  </span>
                </div>
                {COLUMNAS_ODLE.map((c) => {
                  const p = x.pistas[c]
                  return (
                    <div key={c} className="grid place-items-center rounded px-1 text-center font-[Barlow_Condensed] text-[16px] leading-tight font-bold text-white" style={{ background: COLOR[p.c] }}>
                      <span className="line-clamp-2">
                        {p.v}
                        {p.flecha === 'sube' ? ' ▲' : p.flecha === 'baja' ? ' ▼' : ''}
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        ) : null}
      </Caja>
    </>
  )
}

/* ───────────── Línea temporal ───────────── */

export function OverlayLinea({ v }: { v: VistaLineaPublica }) {
  if (v.fase === 'parado') return null
  const revelado = v.fase === 'revelado'
  // Antes de revelar: como salen. Al revelar: los ya vistos en su sitio y el resto esperando.
  const orden = revelado ? [...v.bueno.map((b) => b.i), ...v.items.map((_, i) => i).filter((i) => !v.bueno.some((b) => b.i === i))] : v.items.map((_, i) => i)
  return (
    <>
      <Caja id="linea">
        <div className="flex h-full flex-col justify-end gap-3">
          <p className="ov-sombra-texto text-center font-[Barlow_Condensed] text-[26px] font-bold">
            {revelado ? 'De antes a después' : `Ordena por su primera aparición · ${v.enviados}/${v.jugadores} enviados`}
          </p>
          <div className="relative mx-auto flex w-fit items-stretch gap-3">
            {revelado && <span className="absolute inset-x-4 top-1/2 h-1 rounded-full" style={{ background: 'var(--c-acento)' }} aria-hidden />}
            {orden.map((i, pos) => {
              const x = v.items[i]
              const b = v.bueno.find((y) => y.i === i)
              return (
                <div key={i} className={`ov-panel relative flex w-[200px] flex-col items-center gap-1.5 p-2 ${b ? 'ov-girar' : revelado ? 'opacity-40' : ''}`} style={b ? { borderColor: 'var(--c-acento)', animationDelay: `${pos * 110}ms` } : undefined}>
                  <Imagen src={x.imagen} alt="" className="aspect-[4/3] w-full rounded text-5xl" />
                  <p className="ov-titulo line-clamp-2 text-center text-[24px] leading-tight">{x.nombre}</p>
                  {b ? <p className="ov-acento font-[Barlow_Condensed] text-[22px] font-bold">{pos + 1}º · Cap. {b.cap}</p> : <p className="ov-suave text-[16px]">{revelado ? '?' : ''}</p>}
                </div>
              )
            })}
          </div>
        </div>
      </Caja>
      <Caja id="ranking">{v.ranking ? <Ranking titulo="Puntos" l={v.ranking} /> : null}</Caja>
    </>
  )
}

/* ───────────── Recompensa ───────────── */

/** La cifra sube de 0 a la real en 2,5 s al revelar. */
function useCuenta(real: number | null) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!real) return setN(0)
    const t0 = ahoraNucleo()
    let raf = 0
    const paso = () => {
      const k = Math.min(1, (ahoraNucleo() - t0) / 2500)
      setN(Math.round(real * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [real])
  return n
}

export function OverlayRecompensa({ v }: { v: VistaRecompensaPublica }) {
  const n = useCuenta(v.real)
  if (v.fase === 'parado' || !v.personaje) return null
  return (
    <>
      <Caja id="cartel">
        {/* Cartel de «Se busca», en papel viejo, como los del manga. */}
        <div key={v.ronda} className="ov-entra flex flex-col items-center gap-2 rounded-sm p-5 text-[#3a2516] shadow-[0_10px_40px_rgba(0,0,0,.5)]" style={{ background: 'linear-gradient(#efe0bf, #e2cc9c)', fontFamily: '"Barlow Condensed", serif' }}>
          <p className="text-[64px] leading-none font-bold tracking-[0.08em]">SE BUSCA</p>
          <Imagen src={v.personaje.imagen} alt="" className="aspect-[4/3] w-full border-4 border-[#3a2516] object-cover text-7xl" />
          <p className="mt-1 text-[22px] font-semibold tracking-[0.3em]">VIVO O MUERTO</p>
          <p className="w-full line-clamp-2 break-words text-balance text-center text-[44px] leading-[0.95] font-bold">{v.personaje.nombre}</p>
          <p className="min-h-[52px] text-[46px] leading-none font-bold">{v.real ? berries(n) : '???'}</p>
        </div>
      </Caja>
      <Caja id="apuestas">
        <div className="flex h-full flex-col justify-end">
          {v.fase === 'apostando' ? (
            <div className="ov-panel ov-entra px-8 py-5 text-center">
              <p className="ov-titulo text-[44px]">¿Cuánto vale su recompensa?</p>
              <p className="ov-suave mt-1 text-[22px]">
                {v.chat ? 'Escribe la cifra en el chat (p. ej. 1500 millones)' : 'Apuesta desde el móvil'} · {v.sinPasarse ? 'gana quien más se acerque sin pasarse' : 'gana quien más se acerque'} · {v.apuestas} apuestas
              </p>
            </div>
          ) : (
            <div className="ov-panel ov-entra space-y-1.5 px-6 py-4">
              <p className="ov-etiqueta">{v.cerca.length ? 'Más cerca' : v.apuestas ? 'Todos se han pasado' : 'Nadie ha apostado'}</p>
              {v.cerca.map((x, i) => (
                <p key={x.nombre + i} className="flex items-baseline gap-3 font-[Barlow_Condensed] text-[26px] font-bold" style={x.gana ? { color: 'var(--c-acierto)' } : undefined}>
                  <span className="min-w-0 flex-1 truncate">
                    {x.gana && '🏆 '}
                    {x.nombre}
                  </span>
                  <span>{berries(x.cantidad)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </Caja>
    </>
  )
}
