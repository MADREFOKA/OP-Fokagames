/** Casilla «Presentador juega»: el panel deja de enseñar lo secreto (cartas, personajes, orden, cifras). */
export function PresentadorJuega({ si, onCambio, texto }: { si: boolean; onCambio: (si: boolean) => void; texto: string }) {
  return (
    <label
      className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm ${si ? 'border-berry/50 bg-berry/10 text-papel' : 'border-filo text-niebla'}`}
      title={texto}
    >
      <input type="checkbox" checked={si} onChange={(e) => onCambio(e.target.checked)} />
      Presentador juega
      {si && <span className="text-xs text-niebla">· {texto}</span>}
    </label>
  )
}
