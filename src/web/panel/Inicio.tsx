import { useEffect, useState } from 'react'
import type { InfoActualizacion, VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { Sala } from './Sala'
import { Preguntas } from './Preguntas'
import { Tapado } from './Tapado'
import { SeccionPerfil, SeccionSpoilers } from './Bienvenida'
import { Atajos, BotonVersion, CopiaSeguridad, Historial } from './Ajustes'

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

/** Índice de las secciones de esta página (salta a cada una). */
function Indice() {
  const [secciones, setSecciones] = useState<string[]>([])
  useEffect(() => {
    setSecciones([...document.querySelectorAll('.ajustes-lista > section h2')].filter((h) => !h.closest('dialog')).map((h) => h.textContent ?? '').filter(Boolean))
  }, [])
  const ir = (t: string) =>
    [...document.querySelectorAll<HTMLElement>('.ajustes-lista > section h2')].find((h) => h.textContent === t && !h.closest('dialog'))?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <nav aria-label="Secciones de Inicio" data-tour="indice" className="flex flex-wrap gap-1.5">
      {secciones.map((t) => (
        <button key={t} onClick={() => ir(t)} className="h-8 rounded-md border border-filo px-2.5 text-[0.8125rem] font-medium text-niebla hover:border-white/20 hover:text-papel">
          {t}
        </button>
      ))}
    </nav>
  )
}

const TEXTO_ACT: Record<InfoActualizacion['estado'], string> = {
  'no-disponible': 'Las actualizaciones funcionan en la app instalada.',
  parado: '',
  buscando: 'Buscando…',
  'al-dia': 'Tienes la última versión.',
  descargando: 'Descargando',
  lista: 'Descargada. Se instala al reiniciar la app.',
  error: '',
}

function Actualizacion({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.sistema
  const u = s.actualizacion
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">App</h2>
        <BotonVersion version={s.version} />
        <div className="ml-auto flex gap-2">
          {u.estado === 'lista' ? (
            <button className="boton boton-principal" disabled={!local} onClick={() => enviar(null, { t: 'appInstalar' })}>
              Reiniciar y actualizar a {u.version}
            </button>
          ) : (
            <button
              className="boton"
              disabled={u.estado === 'no-disponible' || u.estado === 'buscando' || u.estado === 'descargando'}
              onClick={() => enviar(null, { t: 'appBuscar' })}
            >
              Buscar actualización
            </button>
          )}
        </div>
      </div>
      <p className={u.estado === 'error' ? 'text-berry' : 'text-niebla'}>
        {u.estado === 'error'
          ? u.error
          : u.estado === 'descargando'
            ? `Descargando la versión ${u.version}… ${u.progreso ?? 0} %`
            : TEXTO_ACT[u.estado]}
      </p>
      {u.estado === 'descargando' && (
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-berry transition-all" style={{ width: `${u.progreso ?? 0}%` }} />
        </div>
      )}
      {u.estado !== 'no-disponible' && (
        <label className="flex items-center gap-2 text-sm text-niebla">
          <input type="checkbox" checked={u.auto} onChange={(e) => enviar(null, { t: 'appAuto', auto: e.target.checked })} />
          Buscar sola al abrir la app (descarga en segundo plano y se instala al cerrarla)
        </label>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <button className="boton" onClick={() => dispatchEvent(new CustomEvent('opf-bienvenida', { detail: 'asistente' }))}>
          Abrir el asistente de inicio
        </button>
        <button className="boton" onClick={() => dispatchEvent(new CustomEvent('opf-bienvenida', { detail: 'tour' }))}>
          Ver el tutorial del panel
        </button>
      </div>
    </section>
  )
}

export function Inicio({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const s = v.sistema
  const d = s.datos
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  return (
    <div className="space-y-4">
      <p className="text-niebla">Los juegos están en el menú de la izquierda. Aquí está lo que se configura una vez.</p>
      <Indice />
      <div className="ajustes-lista">

      <SeccionPerfil v={v} enviar={enviar} />

      <SeccionSpoilers v={v} enviar={enviar} />

      <Actualizacion v={v} enviar={enviar} />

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
          <Tapado etiqueta="el QR de la tablet" bloque>
            <div className="size-44 rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: s.qrPanel }} aria-label="QR para abrir el panel en la tablet" role="img" />
          </Tapado>
        ) : null}
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold">Tablet o móvil del presentador</h2>
          {s.urlsPanel.length ? (
            <>
              <p className="text-niebla">Conéctalo a la misma wifi que este PC y escanea el QR, o abre:</p>
              <div className="flex items-center gap-2">
                <Tapado etiqueta="la dirección del panel">
                  <code className="campo flex items-center overflow-x-auto whitespace-nowrap">{s.urlsPanel[0]}</code>
                </Tapado>
                <Copiar texto={s.urlsPanel[0]} />
              </div>
              {s.urlsPanel.length > 1 && (
                <p className="text-sm text-niebla">
                  Otras redes de este PC: <Tapado etiqueta="las otras direcciones">{s.urlsPanel.slice(1).join(' · ')}</Tapado>
                </p>
              )}
            </>
          ) : (
            <p className="text-niebla">Este PC no está conectado a ninguna red.</p>
          )}
          <p>
            PIN: {local ? (
              <Tapado etiqueta="el PIN">
                <strong className="font-display text-2xl tracking-[0.25em] text-berry">{s.pin}</strong>
              </Tapado>
            ) : (
              <strong className="font-display text-2xl tracking-[0.25em] text-berry">••••••</strong>
            )}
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
            Actualizar datos
          </button>
        </div>
        {d.personajes ? (
          <p className="text-niebla">
            {d.personajes} personajes, {d.barcos} barcos, {d.islas} islas y {d.arcos} arcos · {ORIGEN[d.origen]} · generados el {fecha(d.generado)}
          </p>
        ) : (
          <p className="text-niebla">Aún no hay datos. Conecta el PC a internet y pulsa «Actualizar datos».</p>
        )}
        {d.error && <p className="text-sm text-berry">{d.error}</p>}
      </section>

      <Atajos v={v} enviar={enviar} />

      <CopiaSeguridad v={v} />

      <Historial v={v} enviar={enviar} />

      {s.abrirCarpetas && (
        <section className="panel space-y-3 p-5">
          <h2 className="font-display text-xl font-bold">Carpetas</h2>
          <p className="text-niebla">
            Tus preguntas y medios están en <code className="text-papel">{s.carpetas.usuario}</code>. Para pasarlos a otro PC, copia esa carpeta.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="boton" onClick={() => enviar(null, { t: 'abrirCarpeta', cual: 'usuario' })}>
              Abrir OP-Fokagames
            </button>
            <button className="boton" onClick={() => enviar(null, { t: 'abrirCarpeta', cual: 'preguntas' })}>
              Preguntas
            </button>
            <button className="boton" onClick={() => enviar(null, { t: 'abrirCarpeta', cual: 'medios' })}>
              Medios
            </button>
          </div>
        </section>
      )}
      </div>
    </div>
  )
}
