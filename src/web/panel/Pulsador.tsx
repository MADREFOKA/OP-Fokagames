import type { VistaControl } from '../../shared/protocolo'
import type { VistaPulsadorControl } from '../../shared/juegos/pulsador'
import type { Enviar } from './main'
import { Sala } from './Sala'

export function PanelPulsador({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.pulsador as VistaPulsadorControl | undefined
  if (!e) return null
  const a = (x: unknown) => enviar('pulsador', x)
  const primero = e.orden[0]
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          <button className="boton boton-principal text-lg" onClick={() => a({ t: 'abrir' })}>
            {e.abierto ? 'Reiniciar pulsadores' : 'Abrir pulsadores'}
          </button>
          <button className="boton" disabled={!e.abierto} onClick={() => a({ t: 'cerrar' })}>
            Cerrar
          </button>
          <button className="boton" disabled={!e.orden.length && !e.bloqueados.length} onClick={() => a({ t: 'limpiar' })}>
            Quitar de OBS
          </button>
        </div>
        {primero ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white/6 p-3">
            <p className="text-lg">
              Ha pulsado primero <strong className="text-berry">{primero.nombre}</strong>
            </p>
            <button className="boton ml-auto" onClick={() => a({ t: 'bloquear', id: primero.id })}>
              Ha fallado: que pulsen los demás
            </button>
          </div>
        ) : (
          <p className="text-niebla">{e.abierto ? 'Esperando a que alguien pulse…' : 'Cerrado.'}</p>
        )}
        {e.orden.length > 1 && (
          <ol className="list-decimal space-y-1 pl-6">
            {e.orden.map((x) => (
              <li key={x.id}>
                {x.nombre} <span className="text-sm text-niebla">+{(x.ms / 1000).toFixed(2)} s</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
