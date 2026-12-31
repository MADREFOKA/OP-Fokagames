/** Paneles de Draft de tripulación, Kaizokuodle en directo, Ordena la línea temporal y ¿Cuánto vale su recompensa? */
import { useEffect, useState } from 'react'
import { MAX_EQUIPOS, PUESTOS_DRAFT, type VistaDraftControl } from '../../shared/juegos/draft'
import { COLUMNAS_ODLE, type VistaOdleControl } from '../../shared/juegos/odle'
import { TIPOS_LINEA, type VistaLineaControl, type TipoLinea } from '../../shared/juegos/linea'
import type { VistaRecompensaControl } from '../../shared/juegos/recompensa'
import type { VistaControl } from '../../shared/protocolo'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { Sala } from './Sala'
import { Buscador } from './Tops'
import { PresentadorJuega } from './PresentadorJuega'

const DIFICULTADES = [
  [1, 'Muy conocidos'],
  [2, 'Conocidos'],
  [3, 'Medios'],
  [5, 'Todos'],
] as const
const opcion = (activo: boolean) => `boton opcion ${activo ? 'boton-principal' : ''}`

function ComoSeJuega({ children }: { children: React.ReactNode }) {
  return (
    <details className="solo-completo rounded-lg border border-filo px-4 py-3 text-sm text-niebla">
      <summary className="cursor-pointer font-semibold text-papel">Cómo se juega</summary>
      <div className="mt-2 space-y-1.5">{children}</div>
    </details>
  )
}

function Dificultad({ valor, onCambio, disabled }: { valor: number; onCambio: (d: 1 | 2 | 3 | 5) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="etiqueta mr-1">Personajes</span>
      {DIFICULTADES.map(([d, t]) => (
        <button key={d} className={opcion(valor === d)} disabled={disabled} onClick={() => onCambio(d)}>
          {t}
        </button>
      ))}
    </div>
  )
}

function Puntos({ puntos, onLimpiar }: { puntos: Record<string, { nombre: string; n: number }>; onLimpiar: () => void }) {
  const l = Object.values(puntos).sort((a, b) => b.n - a.n)
  if (!l.length) return null
  return (
    <section className="panel space-y-2 p-5">
      <div className="flex items-center gap-2">
        <h3 className="font-display text-lg font-bold">Puntos</h3>
        <button className="ml-auto text-sm text-niebla underline" onClick={() => confirm('¿Borrar los puntos?') && onLimpiar()}>
          Borrar
        </button>
      </div>
      <ol className="grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
        {l.slice(0, 20).map((p, i) => (
          <li key={p.nombre + i} className="flex justify-between">
            <span>
              {i + 1}. {p.nombre}
            </span>
            <span className="text-niebla">{p.n}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ───────────── Draft ───────────── */

export function PanelDraft({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.draft as VistaDraftControl | undefined
  const a = (x: unknown) => enviar('draft', x)
  const [equipos, setEquipos] = useState('')
  const [puestos, setPuestos] = useState('')
  const [puesto, setPuesto] = useState(0)
  useEffect(() => {
    if (!e) return
    setEquipos(e.equipos.map((q) => q.nombre).join('\n'))
    setPuestos(e.puestos.join('\n'))
  }, [e?.fase === 'preparar']) // eslint-disable-line react-hooks/exhaustive-deps
  const turno = e?.turnoDe ?? null
  const q = turno !== null ? e!.equipos[turno] : null
  useEffect(() => {
    // Al cambiar de turno, se propone el primer puesto libre.
    if (q) setPuesto(Math.max(0, q.fichajes.findIndex((f) => f === null)))
  }, [e?.turno, turno]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null
  const lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Draft de tripulación</h2>
          <span className="text-sm text-niebla">{{ preparar: 'Preparando', draft: `Fichaje ${e.historia.length + 1} de ${e.equipos.length * e.puestos.length}`, votar: 'Votación', fin: 'Terminado' }[e.fase]}</span>
          {e.fase !== 'preparar' && (
            <button className="boton ml-auto" onClick={() => confirm('¿Volver a preparar? Se borran los fichajes.') && a({ t: 'preparar' })}>
              Nuevo draft
            </button>
          )}
        </div>

        {e.fase === 'preparar' && (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="etiqueta">Invitados (uno por línea, de 2 a {MAX_EQUIPOS}; el primero elige primero)</span>
                <textarea className="campo min-h-32 py-2" value={equipos} onChange={(x) => setEquipos(x.target.value)} />
              </label>
              <label className="space-y-1">
                <span className="etiqueta">Puestos de la tripulación (uno por línea)</span>
                <textarea className="campo min-h-32 py-2" value={puestos} onChange={(x) => setPuestos(x.target.value)} />
                <button type="button" className="text-sm text-niebla underline" onClick={() => setPuestos(PUESTOS_DRAFT.join('\n'))}>
                  Usar los 10 de los Sombrero de Paja
                </button>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={e.serpiente} onChange={(x) => a({ t: 'configurar', equipos: lineas(equipos), puestos: lineas(puestos), serpiente: x.target.checked })} />
                Orden en serpiente (1-2-3, 3-2-1…)
              </label>
              <button
                className="boton boton-principal ml-auto"
                disabled={lineas(equipos).length < 2 || !lineas(puestos).length}
                onClick={() => {
                  a({ t: 'configurar', equipos: lineas(equipos), puestos: lineas(puestos), serpiente: e.serpiente })
                  a({ t: 'empezar' })
                }}
              >
                Empezar el draft
              </button>
            </div>
          </>
        )}

        {e.fase === 'draft' && q && (
          <div className="space-y-3 rounded-lg bg-white/4 p-4">
            <p className="text-lg">
              Le toca a <strong className="text-berry">{q.nombre}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              {e.puestos.map((p, i) => (
                <button key={p} className={opcion(puesto === i)} disabled={q.fichajes[i] !== null} onClick={() => setPuesto(i)}>
                  {p}
                </button>
              ))}
            </div>
            <Buscador v={v} placeholder={`Fichar como ${e.puestos[puesto]}…`} alElegir={(x) => a({ t: 'elegir', puesto, fichaje: { nombre: x.nombre, imagen: x.imagen } })} />
            <button className="boton" disabled={!e.historia.length} onClick={() => a({ t: 'deshacer' })}>
              Deshacer el último fichaje
            </button>
          </div>
        )}

        {(e.fase === 'votar' || e.fase === 'fin') && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white/4 p-4">
            {!e.abierta ? (
              <>
                <button className="boton boton-principal" onClick={() => a({ t: 'votar', segundos: 60 })}>
                  Votación del chat (60 s)
                </button>
                <button className="boton" onClick={() => a({ t: 'votar', segundos: null })}>
                  Sin tiempo
                </button>
                {e.fase === 'votar' && !e.votacion && (
                  <button className="boton" onClick={() => a({ t: 'deshacer' })}>
                    Deshacer el último fichaje
                  </button>
                )}
              </>
            ) : (
              <button className="boton boton-principal" onClick={() => a({ t: 'cerrarVoto' })}>
                Cerrar votación ({e.recuento?.total ?? 0} votos)
              </button>
            )}
            <span className="etiqueta ml-auto">O elige tú:</span>
            {e.equipos.map((q, i) => (
              <button key={i} className={opcion(e.ganador === i)} onClick={() => a({ t: 'ganador', i })}>
                {q.nombre}
              </button>
            ))}
          </div>
        )}

        {e.fase !== 'preparar' && (
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(e.equipos.length, 3)}, minmax(0, 1fr))` }}>
            {e.equipos.map((q, i) => (
              <div key={i} className={`rounded-lg border p-3 ${turno === i ? 'border-sombrero' : e.ganador === i ? 'border-acierto' : 'border-filo'}`}>
                <p className="mb-2 font-display text-lg font-bold">
                  {q.nombre}
                  {e.recuento && <span className="ml-2 text-sm font-normal text-niebla">{e.recuento.porOpcion[i]} votos</span>}
                </p>
                <ul className="space-y-1">
                  {e.puestos.map((p, j) => (
                    <li key={p} className="flex items-center gap-2 text-sm">
                      {q.fichajes[j] ? <Imagen src={q.fichajes[j]!.imagen} alt="" className="size-7 shrink-0 rounded text-xs" /> : <span className="size-7 shrink-0 rounded bg-white/5" />}
                      <span className="w-20 shrink-0 truncate text-xs text-niebla">{p}</span>
                      <span className="line-clamp-2 break-words leading-tight">{q.fichajes[j]?.nombre ?? '—'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      <ComoSeJuega>
        <p>Cada invitado ficha un personaje por turno para un puesto libre de su tripulación. Nadie puede fichar a alguien ya elegido.</p>
        <p>Con «serpiente», el orden se invierte en cada vuelta para que nadie tenga ventaja. Al terminar, el chat vota con !1, !2… o eliges tú al ganador.</p>
      </ComoSeJuega>
    </div>
  )
}

/* ───────────── Kaizokuodle ───────────── */

export function PanelOdle({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.odle as VistaOdleControl | undefined
  const a = (x: unknown) => enviar('odle', x)
  const [quien, setQuien] = useState('')
  const [ver, setVer] = useState(false)
  if (!e) return null
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Kaizokuodle en directo</h2>
          <span className="text-sm text-niebla">{e.fase === 'jugando' ? `${e.intentos.length} intentos` : e.fase === 'fin' ? (e.ganador ? `Adivinado por ${e.ganador}` : 'Rendición') : 'Parado'}</span>
          <div className="ml-auto flex gap-2">
            <button className="boton boton-principal" onClick={() => a({ t: 'nuevo' })}>
              {e.fase === 'parado' ? 'Empezar con uno al azar' : 'Otro personaje'}
            </button>
            {e.fase === 'jugando' && (
              <button className="boton" onClick={() => a({ t: 'rendirse' })}>
                Rendirse
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Dificultad valor={e.dificultad} onCambio={(d) => a({ t: 'dificultad', d })} />
          <div className="ml-auto">
            <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="el secreto no sale en el panel" />
          </div>
        </div>
        {e.secretoInfo && (
          <div className="flex items-center gap-3 rounded-lg bg-white/4 p-3">
            <button className="boton" onClick={() => setVer((x) => !x)}>
              {ver ? 'Tapar el secreto' : 'Ver el secreto'}
            </button>
            {ver && (
              <>
                <Imagen src={e.secretoInfo.imagen} alt="" className="size-10 rounded text-lg" />
                <strong>{e.secretoInfo.nombre}</strong>
              </>
            )}
            <span className="ml-auto text-sm text-niebla">Solo lo ves tú, en el panel.</span>
          </div>
        )}
        {e.fase === 'jugando' && (
          <>
            <div className="space-y-2">
              <span className="etiqueta">Intento de un invitado</span>
              <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
                <input className="campo" placeholder="Quién (opcional)" value={quien} onChange={(x) => setQuien(x.target.value)} maxLength={40} />
                <Buscador v={v} soloDatos placeholder="Personaje que dice…" alElegir={(x) => x.id !== undefined && a({ t: 'intento', id: x.id, quien })} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="etiqueta mr-1">Dar una pista en OBS</span>
              {COLUMNAS_ODLE.map((c) => (
                <button key={c} className="boton min-h-8 px-2.5 text-sm" disabled={e.pistas.includes(c)} onClick={() => a({ t: 'pista', col: c })}>
                  {c}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={e.chat} onChange={(x) => a({ t: 'chat', si: x.target.checked })} />
            El chat adivina escribiendo un nombre
          </label>
          <label className="flex items-center gap-2">
            Espera entre intentos de una persona
            <input className="campo w-20" type="number" min={0} max={120} value={e.espera} onChange={(x) => a({ t: 'espera', s: Number(x.target.value) })} />s
          </label>
        </div>
      </section>
      <Puntos puntos={e.puntos} onLimpiar={() => a({ t: 'limpiarPuntos' })} />
      <ComoSeJuega>
        <p>La app elige un personaje secreto. El chat escribe nombres de personajes; cada uno nuevo sale en OBS comparado con el secreto: verde igual, amarillo en parte, rojo no, y flechas en recompensa, altura y debut.</p>
        <p>El primero que acierta se lleva un punto. Si te lo dicen los invitados, apúntalo con «Intento de un invitado».</p>
      </ComoSeJuega>
    </div>
  )
}

/* ───────────── Línea temporal ───────────── */

export function PanelLinea({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.linea as VistaLineaControl | undefined
  const a = (x: unknown) => enviar('linea', x)
  if (!e) return null
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Ordena la línea temporal</h2>
          {e.ronda > 0 && <span className="text-sm text-niebla">Ronda {e.ronda}</span>}
          <div className="ml-auto flex gap-2">
            {e.fase === 'ordenando' ? (
              <button className="boton boton-principal" onClick={() => a({ t: 'revelar' })}>
                Revelar ({e.enviados.filter((x) => x.enviado).length}/{e.enviados.length} enviados)
              </button>
            ) : (
              <button className="boton boton-principal" onClick={() => a({ t: 'nueva' })}>
                {e.ronda ? 'Siguiente ronda' : 'Primera ronda'}
              </button>
            )}
            {e.fase === 'revelado' && e.vistos < e.items.length && (
              <>
                <button className="boton" onClick={() => a({ t: 'siguienteVisto' })}>
                  Enseñar el siguiente
                </button>
                <button className="boton" onClick={() => a({ t: 'todosVistos' })}>
                  Todos
                </button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="etiqueta mr-1">Qué sale</span>
          {(Object.keys(TIPOS_LINEA) as TipoLinea[]).map((t) => (
            <button key={t} className={opcion(e.tipo === t)} onClick={() => a({ t: 'config', tipo: t })}>
              {TIPOS_LINEA[t]}
            </button>
          ))}
          <label className="ml-4 flex items-center gap-2">
            <span className="etiqueta">Cuántos</span>
            <input className="campo w-20" type="number" min={3} max={8} value={e.cuantos} onChange={(x) => a({ t: 'config', cuantos: Number(x.target.value) })} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {e.tipo !== 'arcos' && e.tipo !== 'islas' && <Dificultad valor={e.dificultad} onCambio={(d) => a({ t: 'config', dificultad: d })} />}
          <div className="ml-auto">
            <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves el orden bueno hasta revelar; juega desde tu móvil" />
          </div>
        </div>
        {e.items.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="etiqueta mb-1">{e.bueno.length ? 'Orden bueno (solo lo ves tú)' : 'Orden bueno: oculto porque juegas'}</p>
              <ol className="space-y-1 text-sm">
                {e.bueno.map((i, pos) => (
                  <li key={i} className={`flex gap-2 ${e.fase === 'revelado' && pos < e.vistos ? 'text-papel' : 'text-niebla'}`}>
                    <span className="w-5">{pos + 1}.</span>
                    <span className="flex-1">{e.items[i].nombre}</span>
                    <span>cap. {e.items[i].cap}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <p className="etiqueta mb-1">Jugadores</p>
              <ul className="space-y-1 text-sm">
                {e.enviados.map((j) => (
                  <li key={j.id} className="flex justify-between">
                    <span>{j.nombre}</span>
                    <span className={j.enviado ? 'text-acierto' : 'text-niebla'}>{j.bien !== null ? `${j.bien}/${e.items.length}` : j.enviado ? 'enviado' : 'ordenando…'}</span>
                  </li>
                ))}
                {!e.enviados.length && <li className="text-niebla">Abre la sala para que entren los móviles.</li>}
              </ul>
            </div>
          </div>
        )}
      </section>
      <Puntos puntos={e.puntos} onLimpiar={() => a({ t: 'limpiarPuntos' })} />
      <ComoSeJuega>
        <p>Cada jugador ordena en su móvil lo que sale, de lo que aparece antes en el manga a lo que aparece después, y lo envía.</p>
        <p>Al revelar, OBS enseña el orden bueno uno a uno con su capítulo. Un punto por cada uno en su sitio y 3 más si están todos bien.</p>
      </ComoSeJuega>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}

/* ───────────── Recompensa ───────────── */

export function PanelRecompensa({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.recompensa as VistaRecompensaControl | undefined
  const a = (x: unknown) => enviar('recompensa', x)
  if (!e) return null
  const p = e.personajeInfo
  const lista = Object.entries(e.apuestas).sort(([, x], [, y]) => x.cantidad - y.cantidad)
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">¿Cuánto vale su recompensa?</h2>
          {e.ronda > 0 && <span className="text-sm text-niebla">Ronda {e.ronda}</span>}
          <div className="ml-auto flex gap-2">
            {e.fase === 'apostando' ? (
              <button className="boton boton-principal" onClick={() => a({ t: 'revelar' })}>
                Revelar ({lista.length} apuestas)
              </button>
            ) : (
              <button className="boton boton-principal" onClick={() => a({ t: 'nuevo' })}>
                {e.ronda ? 'Siguiente personaje' : 'Primer personaje'}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Dificultad valor={e.dificultad} onCambio={(d) => a({ t: 'config', dificultad: d })} />
          <div className="ml-auto">
            <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves la cifra ni las apuestas hasta revelar; apuesta desde tu móvil" />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={e.sinPasarse} onChange={(x) => a({ t: 'config', sinPasarse: x.target.checked })} />
            Sin pasarse (como en El precio justo)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={e.chat} onChange={(x) => a({ t: 'config', chat: x.target.checked })} />
            El chat apuesta escribiendo la cifra
          </label>
        </div>
        <div className="max-w-md">
          <Buscador v={v} soloDatos placeholder="O elige tú el personaje…" alElegir={(x) => x.id !== undefined && a({ t: 'nuevo', id: x.id })} />
        </div>
        {p && (
          <div className="grid gap-4 md:grid-cols-[auto_1fr]">
            <div className="flex items-center gap-3 rounded-lg bg-white/4 p-3">
              <Imagen src={p.imagen} alt="" className="size-14 rounded text-xl" />
              <div>
                <p className="font-semibold">{p.nombre}</p>
                <p className="text-berry">
                  {p.recompensa ? (
                    <>
                      {p.recompensa.toLocaleString('es-ES')} ฿ <span className="text-xs text-niebla">(solo lo ves tú)</span>
                    </>
                  ) : (
                    <span className="text-niebla">Cifra oculta hasta revelar</span>
                  )}
                </p>
              </div>
            </div>
            <ul className="max-h-64 space-y-0.5 overflow-y-auto text-sm">
              {lista.map(([k, x]) => (
                <li key={k} className={`flex justify-between ${e.fase === 'revelado' && e.ganadores.includes(k) ? 'font-bold text-acierto' : ''}`}>
                  <span>
                    {x.nombre} <span className="text-xs text-niebla">{x.de === 'chat' ? 'chat' : 'móvil'}</span>
                  </span>
                  <span>{x.cantidad ? `${x.cantidad.toLocaleString('es-ES')} ฿` : 'ha apostado'}</span>
                </li>
              ))}
              {!lista.length && <li className="text-niebla">Aún no ha apostado nadie.</li>}
            </ul>
          </div>
        )}
      </section>
      <Puntos puntos={e.puntos} onLimpiar={() => a({ t: 'limpiarPuntos' })} />
      <ComoSeJuega>
        <p>Sale el cartel de Se busca sin la cifra. Los jugadores apuestan desde el móvil y el chat escribe la cifra («1500 millones», «1,5 mil millones», «1500M»…). Cuenta la última de cada uno.</p>
        <p>Al revelar, la cifra sube en el cartel y gana un punto quien más se acerque (sin pasarse, si está marcado).</p>
      </ComoSeJuega>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
