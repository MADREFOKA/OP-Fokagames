import '../comun/estilos.css'
import { StrictMode, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { VistaFichas } from '../../shared/juegos/fichas'
import type { VistaVotacionPublica } from '../../shared/juegos/votacion'
import { OverlayVotacion } from './Votacion'
import { OverlayPulsador } from './Pulsador'
import type { VistaPulsadorPublica } from '../../shared/juegos/pulsador'
import { useConexion } from '../comun/conexion'
import { OverlayQuizz, OverlayYonkoncurso } from './Concurso'
import { OverlayPasapalabra } from './Pasapalabra'
import { OverlayDbf } from './Dbf'
import type { VistaDbfPublica } from '../../shared/juegos/dbf'
import type { VistaPasaPublica } from '../../shared/juegos/pasapalabra'
import type { VistaYonkoPublica } from '../../shared/juegos/yonkoncurso'
import type { VistaQuizzPublica } from '../../shared/juegos/quizz'
import { Imagen } from '../comun/Imagen'

/** Lienzo fijo de 1920×1080 escalado a la ventana: se ve igual en OBS y en la vista previa. */
function Lienzo({ children }: { children: ReactNode }) {
  const [escala, setEscala] = useState(1)
  useEffect(() => {
    const medir = () => setEscala(Math.min(innerWidth / 1920, innerHeight / 1080))
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [])
  return (
    <div className="fixed left-0 top-0 origin-top-left" style={{ width: 1920, height: 1080, transform: `scale(${escala})` }}>
      {children}
    </div>
  )
}

function Fichas({ v }: { v: VistaFichas }) {
  const f = v.ficha
  return (
    <>
      {f && (
        <article key={f.titulo} className="anim-izq panel absolute bottom-16 left-16 flex w-[760px] gap-7 p-7">
          <Imagen src={f.imagen} alt={f.titulo} className="size-56 shrink-0 rounded-2xl text-8xl" />
          <div className="min-w-0 self-center">
            <p className="text-xl font-bold uppercase tracking-[0.15em] text-berry">{f.tipo}</p>
            <h1 className="font-display text-6xl font-extrabold leading-none">{f.titulo}</h1>
            <dl className="mt-4 space-y-1 text-2xl">
              {f.lineas.slice(0, 5).map(([k, val]) => (
                <div key={k} className="truncate">
                  <dt className="inline text-niebla">{k}: </dt>
                  <dd className="inline font-semibold">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </article>
      )}
      {v.rotuloVisible && v.rotulo && (
        <div key={v.rotulo} className="anim-abajo absolute bottom-16 right-16 max-w-[1000px]">
          <div className="panel px-9 py-5 font-display text-4xl font-bold">{v.rotulo}</div>
        </div>
      )}
    </>
  )
}

function Overlay() {
  const { vista, estado } = useConexion('publica')
  // En OBS no se enseña nada si se corta: mejor vacío que un aviso encima del directo.
  if (!vista || estado !== 'conectado') return null
  return (
    <Lienzo>
      {vista.juego === 'fichas' && vista.publica ? <Fichas v={vista.publica as VistaFichas} /> : null}
      {vista.juego === 'votacion' && vista.publica ? <OverlayVotacion v={vista.publica as VistaVotacionPublica} /> : null}
      {vista.juego === 'pulsador' && vista.publica ? <OverlayPulsador v={vista.publica as VistaPulsadorPublica} /> : null}
      {vista.juego === 'yonkoncurso' && vista.publica ? <OverlayYonkoncurso v={vista.publica as VistaYonkoPublica} /> : null}
      {vista.juego === 'quizz' && vista.publica ? <OverlayQuizz v={vista.publica as VistaQuizzPublica} /> : null}
      {vista.juego === 'pasapalabra' && vista.publica ? <OverlayPasapalabra v={vista.publica as VistaPasaPublica} /> : null}
      {vista.juego === 'davybackfight' && vista.publica ? <OverlayDbf v={vista.publica as VistaDbfPublica} /> : null}
    </Lienzo>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Overlay />
  </StrictMode>,
)
