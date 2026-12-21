import '../comun/estilos.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Página de los jugadores (móviles). Las salas llegan en la fase 3.
function Jugar() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="panel max-w-sm space-y-2 p-6">
        <h1 className="font-display text-2xl font-bold texto-atardecer">OP-Fokagames</h1>
        <p className="text-niebla">Aquí entrarán los jugadores desde el móvil. Todavía no hay ninguna sala abierta.</p>
      </div>
    </main>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Jugar />
  </StrictMode>,
)
