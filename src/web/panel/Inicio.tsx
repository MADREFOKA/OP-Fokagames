import { useState } from 'react'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { Sala } from './Sala'
import { Preguntas } from './Preguntas'

function Copiar({ texto }: { texto: string }) {
  const [hecho, setHecho] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
    } catch {
      // Sin portapapeles (tablet por http): seleccionar a mano.
      const t = document.createElement('textarea')
      t.value = texto
      document.body.append(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setHecho(true)
    setTimeout(() => setHecho(false), 1500)
  }
  return (
    <button className="boton shrink-0" onClick={copiar}>
      {hecho ? 'Copiado' : 'Copiar'}
    </button>
  )
}

const fecha = (iso: string) =>
  iso ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : 'sin fecha'

const ORIGEN = { internet: 'descargados ahora', cache: 'guardados en este PC', incluidos: 'los del instalador', ninguno: 'ninguno' }

export function Inicio({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.sistema
  const d = s.datos
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  return (
    <div className="space-y-4">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {v.juegos.map((j) => (
          <button
            key={j.id}
            disabled={!j.disponible}
            onClick={() => enviar(null, { t: 'elegirJuego', id: j.id })}
            className="panel p-4 text-left transition hover:ring-1 hover:ring-berry/60 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:ring-0"
          >
            <span className="font-display text-lg font-bold">{j.nombre}</span>
            {!j.disponible && <span className="ml-2 text-xs text-niebla">pronto</span>}
            <p className="mt-1 text-sm text-niebla">{j.descripcion}</p>
          </button>
        ))}
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="font-display text-xl font-bold">OBS</h2>
        <ol className="list-decimal space-y-1 pl-5 text-niebla">
          <li>En tu escena, añade una <strong className="text-papel">Fuente de navegador</strong>.</li>
          <li>Pega esta URL, con ancho 1920 y alto 1080.</li>
          <li>Ponla <strong className="text-papel">encima de las cámaras</strong>: el fondo es transparente.</li>
        </ol>
        <div className="flex items-center gap-2">
          <code className="campo flex items-center overflow-x-auto whitespace-nowrap">{s.urlOverlay}</code>
          <Copiar texto={s.urlOverlay} />
        </div>
        <p className="text-sm text-niebla">
          {s.pantallas.publica ? `OBS conectado (${s.pantallas.publica}).` : 'Todavía no hay ningún OBS conectado.'}
        </p>
      </section>

      <section className="panel grid gap-5 p-5 md:grid-cols-[auto_1fr]">
        {local ? (
          <div className="size-44 rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: s.qrPanel }} aria-label="QR para abrir el panel en la tablet" role="img" />
        ) : null}
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold">Tablet o móvil del presentador</h2>
          {s.urlsPanel.length ? (
            <>
              <p className="text-niebla">Conéctalo a la misma wifi que este PC y escanea el QR, o abre:</p>
              <div className="flex items-center gap-2">
                <code className="campo flex items-center overflow-x-auto whitespace-nowrap">{s.urlsPanel[0]}</code>
                <Copiar texto={s.urlsPanel[0]} />
              </div>
              {s.urlsPanel.length > 1 && <p className="text-sm text-niebla">Otras redes de este PC: {s.urlsPanel.slice(1).join(' · ')}</p>}
            </>
          ) : (
            <p className="text-niebla">Este PC no está conectado a ninguna red.</p>
          )}
          <p>
            PIN: <strong className="font-display text-2xl tracking-[0.25em] text-berry">{local ? s.pin : '••••••'}</strong>
          </p>
          {local && (
            <button className="boton" onClick={() => confirm('Las tablets conectadas tendrán que volver a entrar. ¿Cambiar el PIN?') && enviar(null, { t: 'nuevoPin' })}>
              Cambiar PIN
            </button>
          )}
          <p className="text-sm text-niebla">La primera vez, Windows puede pedir permiso en el firewall: acepta para «Redes privadas».</p>
        </div>
      </section>

      <Sala v={v} enviar={enviar} />

      <Preguntas v={v} enviar={enviar} />

      <section className="panel space-y-2 p-5">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-xl font-bold">Datos de OPBD</h2>
          <button className="boton ml-auto" onClick={() => enviar(null, { t: 'actualizarDatos' })}>
            Buscar actualización
          </button>
        </div>
        {d.personajes ? (
          <p className="text-niebla">
            {d.personajes} personajes, {d.barcos} barcos, {d.islas} islas y {d.arcos} arcos · {ORIGEN[d.origen]} · generados el {fecha(d.generado)}
          </p>
        ) : (
          <p className="text-niebla">Aún no hay datos. Conecta el PC a internet y pulsa «Buscar actualización».</p>
        )}
        {d.error && <p className="text-sm text-berry">{d.error}</p>}
      </section>

      <p className="text-center text-xs text-niebla">OP-Fokagames {s.version}</p>
    </div>
  )
}
