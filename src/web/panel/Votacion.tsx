import { useEffect, useState } from 'react'
import type { VistaControl } from '../../shared/protocolo'
import { letra, MAX_OPCIONES } from '../../shared/herramientas/votacion'
import { NOMBRE_PLATAFORMA, type VistaVotacionControl } from '../../shared/juegos/votacion'
import { useCuentaAtras } from '../comun/useReloj'
import type { Enviar } from './main'

function Pestanas({ modo, alCambiar }: { modo: string; alCambiar: (m: 'votacion' | 'sorteo') => void }) {
  return (
    <div className="flex gap-2" role="tablist">
      {(['votacion', 'sorteo'] as const).map((m) => (
        <button key={m} role="tab" aria-selected={modo === m} onClick={() => alCambiar(m)} className={`boton ${modo === m ? 'ring-1 ring-berry' : ''}`}>
          {m === 'votacion' ? 'Votación' : 'Sorteo'}
        </button>
      ))}
    </div>
  )
}

function Votacion({ e, enviar }: { e: VistaVotacionControl; enviar: (a: unknown) => void }) {
  const v = e.votacion
  const restante = useCuentaAtras(v?.abierta ? v.fin : null)
  const abierta = !!v?.abierta && restante !== 0
  const [pregunta, setPregunta] = useState(e.pregunta)
  const [opciones, setOpciones] = useState(e.opciones.length >= 2 ? e.opciones : ['', ''])
  const [segundos, setSegundos] = useState(String(e.segundos))
  useEffect(() => setPregunta(e.pregunta), [e.pregunta])
  const guardar = (o = opciones) => enviar({ t: 'configurar', pregunta, opciones: o, segundos: Number(segundos) || 0 })
  const validas = opciones.filter((o) => o.trim()).length

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
      <section className="panel space-y-3 p-4">
        <label className="block space-y-1">
          <span className="etiqueta">Pregunta (opcional)</span>
          <input className="campo" maxLength={140} placeholder="¿Quién gana: Zoro o Sanji?" value={pregunta} onChange={(x) => setPregunta(x.target.value)} onBlur={() => guardar()} disabled={abierta} />
        </label>
        <fieldset className="space-y-2" disabled={abierta}>
          <legend className="etiqueta mb-1">Opciones (el chat escribe la letra, el número o el nombre)</legend>
          {opciones.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-6 text-center font-display text-xl font-bold text-berry">{letra(i)}</span>
              <input
                className="campo"
                maxLength={60}
                value={o}
                placeholder={`Opción ${letra(i)}`}
                onChange={(x) => setOpciones(opciones.map((y, j) => (j === i ? x.target.value : y)))}
                onBlur={() => guardar()}
              />
              {opciones.length > 2 && (
                <button
                  className="boton px-3"
                  aria-label={`Quitar la opción ${letra(i)}`}
                  onClick={() => {
                    const n = opciones.filter((_, j) => j !== i)
                    setOpciones(n)
                    guardar(n)
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {opciones.length < MAX_OPCIONES && (
            <button className="boton" onClick={() => setOpciones([...opciones, ''])}>
              Añadir opción
            </button>
          )}
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="etiqueta">Segundos (0 = a mano)</span>
            <input className="campo w-28" inputMode="numeric" value={segundos} onChange={(x) => setSegundos(x.target.value.replace(/\D/g, ''))} onBlur={() => guardar()} disabled={abierta} />
          </label>
          <label className="flex items-center gap-2 pb-2">
            <input type="checkbox" checked={e.verResultado} onChange={(x) => enviar({ t: 'verResultado', ver: x.target.checked })} />
            Enseñar el resultado en OBS al terminar
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {abierta ? (
            <button className="boton boton-principal" onClick={() => enviar({ t: 'parar' })}>
              Cerrar votación{restante !== null ? ` (${restante} s)` : ''}
            </button>
          ) : (
            <button
              className="boton boton-principal"
              disabled={validas < 2}
              onClick={() => {
                guardar()
                enviar({ t: 'iniciar' })
              }}
            >
              Empezar votación
            </button>
          )}
          <button className="boton" disabled={!v || abierta} onClick={() => enviar({ t: 'quitar' })}>
            Quitar de OBS
          </button>
        </div>
      </section>

      <section className="panel space-y-3 p-4" aria-live="polite">
        <h2 className="etiqueta">Resultado {v ? `· ${v.total} votos` : ''}</h2>
        {!v && <p className="text-niebla">Aún no hay votación.</p>}
        {v &&
          v.opciones.map((o, i) => {
            const n = v.porOpcion[i]
            const pct = v.total ? Math.round((n / v.total) * 100) : 0
            const gana = !abierta && v.ganadoras.includes(i)
            return (
              <div key={i} className="space-y-1">
                <div className="flex justify-between gap-2">
                  <span className={gana ? 'font-bold text-berry' : ''}>
                    {letra(i)}. {o}
                  </span>
                  <span className="tabular-nums">
                    {n} · {pct}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full transition-[width] duration-300 ${gana ? 'bg-berry' : 'bg-sombrero'}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-niebla">
                  {(['twitch', 'kick', 'simulado'] as const)
                    .filter((p) => v.porPlataforma[p][i])
                    .map((p) => `${NOMBRE_PLATAFORMA[p]} ${v.porPlataforma[p][i]}`)
                    .join(' · ')}
                </p>
              </div>
            )
          })}
      </section>
    </div>
  )
}

function Sorteo({ e, enviar, enviarSistema }: { e: VistaVotacionControl; enviar: (a: unknown) => void; enviarSistema: (a: unknown) => void }) {
  const s = e.sorteo
  const restante = useCuentaAtras(s.abiertoAhora ? s.fin : null)
  const abierto = s.abiertoAhora && restante !== 0
  const [comando, setComando] = useState(s.comando)
  const [segundos, setSegundos] = useState(String(e.segundosSorteo))
  const [excluir, setExcluir] = useState(s.excluirMods)
  const [timeout, setTimeoutS] = useState('10')
  const guardar = (x = excluir) => enviar({ t: 'configurarSorteo', comando, segundos: Number(segundos) || 0, excluirMods: x })
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
      <section className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="etiqueta">Comando</span>
            <input className="campo w-44" value={comando} onChange={(x) => setComando(x.target.value)} onBlur={() => guardar()} disabled={abierto} />
          </label>
          <label className="space-y-1">
            <span className="etiqueta">Segundos (0 = a mano)</span>
            <input className="campo w-28" inputMode="numeric" value={segundos} onChange={(x) => setSegundos(x.target.value.replace(/\D/g, ''))} onBlur={() => guardar()} disabled={abierto} />
          </label>
          <label className="flex items-center gap-2 pb-2">
            <input
              type="checkbox"
              checked={excluir}
              disabled={abierto}
              onChange={(x) => {
                setExcluir(x.target.checked)
                guardar(x.target.checked)
              }}
            />
            Sin mods
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {abierto ? (
            <button className="boton boton-principal" onClick={() => enviar({ t: 'elegirGanador' })}>
              Cerrar y elegir{restante !== null ? ` (${restante} s)` : ''}
            </button>
          ) : (
            <>
              <button
                className="boton boton-principal"
                onClick={() => {
                  guardar()
                  enviar({ t: 'abrirSorteo' })
                }}
              >
                Abrir sorteo
              </button>
              <button className="boton" disabled={!s.apuntados || !!s.ganador} onClick={() => enviar({ t: 'elegirGanador' })}>
                Elegir ganador
              </button>
            </>
          )}
          <button className="boton" disabled={abierto} onClick={() => enviar({ t: 'quitarSorteo' })}>
            Quitar de OBS
          </button>
        </div>
        {s.ganador && (
          <div className="rounded-xl bg-white/6 p-3">
            <p>
              Le ha tocado a <strong className="text-berry">{s.ganador.usuario}</strong> ({NOMBRE_PLATAFORMA[s.ganador.plataforma]})
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input className="campo w-24" inputMode="numeric" aria-label="Segundos de timeout" value={timeout} onChange={(x) => setTimeoutS(x.target.value.replace(/\D/g, ''))} />
              <button
                className="boton"
                disabled={!Number(timeout)}
                onClick={() =>
                  confirm(`¿Timeout de ${timeout} s a ${s.ganador!.usuario}?`) &&
                  enviarSistema({ t: 'timeout', plataforma: s.ganador!.plataforma, usuarioId: s.ganador!.usuarioId, usuario: s.ganador!.usuario, segundos: Number(timeout), motivo: 'Sacrificio' })
                }
              >
                Dar timeout
              </button>
            </div>
          </div>
        )}
      </section>
      <section className="panel space-y-2 p-4">
        <h2 className="etiqueta">Apuntados · {s.apuntados}</h2>
        {s.ultimos.length === 0 && <p className="text-niebla">Nadie todavía.</p>}
        <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
          {s.ultimos.map((a) => (
            <li key={`${a.plataforma}:${a.usuarioId}`}>
              {a.usuario} <span className="text-niebla">· {NOMBRE_PLATAFORMA[a.plataforma]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function PanelVotacion({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.votacion as VistaVotacionControl | undefined
  if (!e) return null
  const accion = (a: unknown) => enviar('votacion', a)
  const chat = v.sistema.chat
  const sinChat = chat.twitch.estado !== 'conectado' && chat.kick.estado !== 'conectado'
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Pestanas modo={e.modo} alCambiar={(m) => accion({ t: 'modo', modo: m })} />
        {sinChat && <p className="text-sm text-berry">Ningún chat conectado: conéctalo en «Chat» o usa el simulador.</p>}
      </div>
      {e.modo === 'votacion' ? <Votacion e={e} enviar={accion} /> : <Sorteo e={e} enviar={accion} enviarSistema={(a) => enviar(null, a)} />}
    </div>
  )
}
