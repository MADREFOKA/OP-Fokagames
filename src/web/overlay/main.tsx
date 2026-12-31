import '../comun/estilos.css'
import './overlay.css'
import { StrictMode, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { OverlayAdivina, OverlayImpostor } from './Sala'
import { OverlayOpening } from './Opening'
import { OverlayDraft, OverlayLinea, OverlayOdle, OverlayRecompensa } from './Nuevos'
import { OverlayBomba, OverlayCodigo, OverlayInterrogatorio } from './Grupo'
import type { VistaIntPublica } from '../../shared/juegos/interrogatorio'
import type { VistaCodigoPublica } from '../../shared/juegos/codigo'
import type { VistaBombaPublica } from '../../shared/juegos/bomba'
import type { VistaDraftPublica } from '../../shared/juegos/draft'
import type { VistaOdlePublica } from '../../shared/juegos/odle'
import type { VistaLineaPublica } from '../../shared/juegos/linea'
import type { VistaRecompensaPublica } from '../../shared/juegos/recompensa'
import type { VistaOpeningPublica } from '../../shared/juegos/opening'
import type { VistaImpostorPublica } from '../../shared/juegos/impostor'
import type { VistaAdivinaPublica } from '../../shared/juegos/adivina'
import type { VistaFichas } from '../../shared/juegos/fichas'
import type { VistaVotacionPublica } from '../../shared/juegos/votacion'
import { OverlayVotacion } from './Votacion'
import { OverlayPulsador } from './Pulsador'
import type { VistaPulsadorPublica } from '../../shared/juegos/pulsador'
import { useConexion } from '../comun/conexion'
import { OverlayQuizz, OverlayYonkoncurso } from './Concurso'
import { OverlayPasapalabra } from './Pasapalabra'
import { OverlayDbf } from './Dbf'
import { OverlayTop8, OverlayTopLibre } from './Tops'
import type { VistaTop8Publica, VistaTopLibrePublica } from '../../shared/juegos/tops'
import type { VistaDbfPublica } from '../../shared/juegos/dbf'
import type { VistaPasaPublica } from '../../shared/juegos/pasapalabra'
import type { VistaYonkoPublica } from '../../shared/juegos/yonkoncurso'
import type { VistaQuizzPublica } from '../../shared/juegos/quizz'
import { Imagen } from '../comun/Imagen'
import type { VistaPublica } from '../../shared/protocolo'
import { SonidosJuego } from './Sonidos'
import { Caja, EDITAR, esVideo, fuente, ProveedorDiseno, variablesTema, esSonido } from './diseno'

/** Lienzo fijo de 1920×1080 escalado a la ventana: se ve igual en OBS y en la vista previa. */
function Lienzo({ vista, children }: { vista: VistaPublica; children: ReactNode }) {
  const [escala, setEscala] = useState(1)
  useEffect(() => {
    const medir = () => setEscala(Math.min(innerWidth / 1920, innerHeight / 1080))
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [])
  const t = vista.diseno.tema
  return (
    <div
      className={`ov fixed left-0 top-0 origin-top-left ${t.cristal ? 'ov-cristal' : ''} ${EDITAR ? 'ov-editar' : ''}`}
      style={{ width: 1920, height: 1080, transform: `scale(${escala})`, ...variablesTema(t) }}
    >
      <ProveedorDiseno cajas={vista.diseno.cajas} escala={escala} tema={t}>
        {children}
      </ProveedorDiseno>
      <Prueba prueba={vista.prueba} />
    </div>
  )
}

/** «Probar» desde el panel: suena o se ve en OBS el medio elegido (no se repite al abrir OBS). */
function Prueba({ prueba }: { prueba: VistaPublica['prueba'] }) {
  const visto = useRef<number | null>(null)
  const [ver, setVer] = useState<{ n: number; src: string } | null>(null)
  useEffect(() => {
    if (!prueba) return
    if (visto.current === null) {
      visto.current = prueba.n
      return
    }
    if (prueba.n === visto.current) return
    visto.current = prueba.n
    if (esSonido(prueba.src)) void new Audio(fuente(prueba.src)).play().catch(() => {})
    else {
      setVer(prueba)
      const t = setTimeout(() => setVer((x) => (x?.n === prueba.n ? null : x)), 4000)
      return () => clearTimeout(t)
    }
  }, [prueba])
  if (!ver) return null
  return (
    <div key={ver.n} className="pointer-events-none absolute inset-0 z-50 grid place-items-center">
      {esVideo(ver.src) ? (
        <video src={fuente(ver.src)} autoPlay playsInline className="max-h-[900px] max-w-[1600px]" onEnded={() => setVer(null)} />
      ) : (
        <img src={fuente(ver.src)} alt="" className="max-h-[800px] max-w-[1400px]" />
      )}
    </div>
  )
}

function Fichas({ v }: { v: VistaFichas }) {
  const f = v.ficha
  return (
    <>
      <Caja id="ficha">
        {f && (
          <article key={f.titulo} className="ov-entra ov-panel flex gap-7 p-7">
            <Imagen src={f.imagen} alt={f.titulo} className="size-56 shrink-0 rounded-lg text-8xl" />
            <div className="min-w-0 self-center">
              <p className="ov-etiqueta text-lg">{f.tipo}</p>
              <h1 className="ov-titulo ov-sombra-texto text-7xl">{f.titulo}</h1>
              <dl className="mt-3 space-y-1 text-2xl">
                {f.lineas.slice(0, 5).map(([k, val]) => (
                  <div key={k} className="truncate">
                    <dt className="ov-suave inline">{k}: </dt>
                    <dd className="inline font-semibold">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        )}
      </Caja>
      <Caja id="rotulo">
        {v.rotuloVisible && v.rotulo && (
          <div key={v.rotulo} className="ov-entra ov-panel ov-titulo px-9 py-5 text-5xl">
            {v.rotulo}
          </div>
        )}
      </Caja>
    </>
  )
}

/** En el editor: el diseño llega del panel (puede ser de un juego que no está en marcha). */
function useDisenoEditor() {
  const [d, setD] = useState<VistaPublica['diseno'] | null>(null)
  useEffect(() => {
    if (!EDITAR) return
    const oir = (ev: MessageEvent) => {
      if (ev.origin !== location.origin) return
      const m = ev.data as { t: string; juego: string } & VistaPublica['diseno']
      if (m?.t === 'opf-diseno' && m.juego === EDITAR) setD({ tema: m.tema, cajas: m.cajas })
    }
    addEventListener('message', oir)
    return () => removeEventListener('message', oir)
  }, [])
  return d
}

function Overlay() {
  const { vista: v0, estado } = useConexion('publica')
  const editor = useDisenoEditor()
  // En OBS no se enseña nada si se corta: mejor vacío que un aviso encima del directo.
  if (!v0 || estado !== 'conectado') return null
  let vista = v0 as VistaPublica
  if (EDITAR) {
    if (!editor) return null
    vista = { ...vista, diseno: editor, prueba: null }
    // Juego que no está en marcha: solo los huecos para colocarlos.
    if (vista.juego !== EDITAR)
      return (
        <Lienzo vista={vista}>
          {Object.keys(editor.cajas).map((id) => (
            <Caja key={id} id={id} />
          ))}
        </Lienzo>
      )
  }
  return (
    <Lienzo vista={vista}>
      {vista.juego === 'fichas' && vista.publica ? <Fichas v={vista.publica as VistaFichas} /> : null}
      {vista.juego === 'votacion' && vista.publica ? <OverlayVotacion v={vista.publica as VistaVotacionPublica} /> : null}
      {vista.juego === 'pulsador' && vista.publica ? <OverlayPulsador v={vista.publica as VistaPulsadorPublica} /> : null}
      {vista.juego === 'yonkoncurso' && vista.publica ? <OverlayYonkoncurso v={vista.publica as VistaYonkoPublica} /> : null}
      {vista.juego === 'quizz' && vista.publica ? <OverlayQuizz v={vista.publica as VistaQuizzPublica} /> : null}
      {vista.juego === 'pasapalabra' && vista.publica ? <OverlayPasapalabra v={vista.publica as VistaPasaPublica} /> : null}
      {vista.juego === 'davybackfight' && vista.publica ? <OverlayDbf v={vista.publica as VistaDbfPublica} /> : null}
      {vista.juego === 'top8' && vista.publica ? <OverlayTop8 v={vista.publica as VistaTop8Publica} /> : null}
      {vista.juego === 'toplibre' && vista.publica ? <OverlayTopLibre v={vista.publica as VistaTopLibrePublica} /> : null}
      {vista.juego === 'impostor' && vista.publica ? <OverlayImpostor v={vista.publica as VistaImpostorPublica} /> : null}
      {vista.juego === 'interrogatorio' && vista.publica ? <OverlayInterrogatorio v={vista.publica as VistaIntPublica} /> : null}
      {vista.juego === 'codigo' && vista.publica ? <OverlayCodigo v={vista.publica as VistaCodigoPublica} /> : null}
      {vista.juego === 'bomba' && vista.publica ? <OverlayBomba v={vista.publica as VistaBombaPublica} /> : null}
      {vista.juego === 'draft' && vista.publica ? <OverlayDraft v={vista.publica as VistaDraftPublica} /> : null}
      {vista.juego === 'odle' && vista.publica ? <OverlayOdle v={vista.publica as VistaOdlePublica} /> : null}
      {vista.juego === 'linea' && vista.publica ? <OverlayLinea v={vista.publica as VistaLineaPublica} /> : null}
      {vista.juego === 'recompensa' && vista.publica ? <OverlayRecompensa v={vista.publica as VistaRecompensaPublica} /> : null}
      {vista.juego === 'opening' && vista.publica ? <OverlayOpening v={vista.publica as VistaOpeningPublica} /> : null}
      {vista.juego === 'adivina' && vista.publica ? <OverlayAdivina v={vista.publica as VistaAdivinaPublica} /> : null}
      {vista.juego && vista.publica ? <SonidosJuego juego={vista.juego} v={vista.publica} /> : null}
    </Lienzo>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Overlay />
  </StrictMode>,
)
