/**
 * «Fichas»: enseña en OBS la ficha de un personaje, barco, isla o arco buscado en OPBD, y un rótulo de texto.
 * Sirve para comentar en el podcast y para probar que panel, tablet, OBS y datos van bien.
 */
import type { Datos } from '../datos'
import type { TipoFicha } from '../buscador'
import { definirJuego } from '../juego'
import { formatoAltura, formatoBerry } from '../texto'

export type Ref = { tipo: TipoFicha; id: number }
export type Ficha = { tipo: TipoFicha; titulo: string; imagen: string | null; lineas: [etiqueta: string, valor: string][] }

export type EstadoFichas = { ficha: Ref | null; visible: boolean; rotulo: string; rotuloVisible: boolean }

export type AccionFichas =
  | { t: 'elegir'; ref: Ref }
  | { t: 'mostrar' }
  | { t: 'ocultar' }
  | { t: 'rotulo'; texto: string }
  | { t: 'verRotulo'; visible: boolean }

export type VistaFichas = { ficha: Ficha | null; visible: boolean; rotulo: string; rotuloVisible: boolean }

const ROTULO_MAX = 120

export function construirFicha(d: Datos, ref: Ref): Ficha | null {
  const l: [string, string][] = []
  const add = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && v !== '') l.push([k, String(v)])
  }
  if (ref.tipo === 'personaje') {
    const p = d.personajes.find((x) => x.id === ref.id)
    if (!p) return null
    add('Afiliación', p.afiliaciones.slice(0, 2).join(' · '))
    add('Recompensa', p.recompensa ? formatoBerry(p.recompensa) : null)
    add('Fruta', p.frutas.join(' · '))
    add('Raza', p.razas.join(' · '))
    add('Altura', p.altura ? formatoAltura(p.altura) : null)
    add('Debut', p.debutCap ? `Cap. ${p.debutCap}${p.debutArco ? ` · ${p.debutArco}` : ''}` : null)
    return { tipo: 'personaje', titulo: p.nombre, imagen: p.imagen, lineas: l }
  }
  if (ref.tipo === 'barco') {
    const b = d.barcos.find((x) => x.id === ref.id)
    if (!b) return null
    add('Tipo', b.tipo)
    add('Afiliación', b.afiliacion)
    add('Capitán', b.capitan)
    add('Debut', b.debutCap ? `Cap. ${b.debutCap}` : null)
    return { tipo: 'barco', titulo: b.nombre, imagen: b.imagen ?? b.jollyRoger, lineas: l }
  }
  if (ref.tipo === 'isla') {
    const i = d.islas.find((x) => x.id === ref.id)
    if (!i) return null
    add('Mar', i.mar)
    add('Debut', i.debutCap ? `Cap. ${i.debutCap}` : null)
    return { tipo: 'isla', titulo: i.nombre, imagen: i.imagen, lineas: l }
  }
  const a = d.arcos.find((x) => x.id === ref.id)
  if (!a) return null
  add('Saga', d.sagas.find((s) => s.id === a.sagaId)?.nombre)
  add('Capítulos', a.capInicio ? `${a.capInicio}–${a.capFin ?? '…'}` : null)
  return { tipo: 'arco', titulo: a.nombre, imagen: a.imagen, lineas: l }
}

export const fichas = definirJuego<EstadoFichas, AccionFichas>({
  id: 'fichas',
  nombre: 'Fichas',
  descripcion: 'Busca un personaje, barco, isla o arco en OPBD y enséñalo en OBS. También un rótulo de texto.',
  inicial: () => ({ ficha: null, visible: false, rotulo: '', rotuloVisible: false }),
  aplicar(e, a) {
    switch (a.t) {
      case 'elegir':
        // Elegir otra ficha la quita de OBS: se enseña solo cuando el presentador pulsa «Enseñar».
        return { ...e, ficha: { tipo: a.ref.tipo, id: Number(a.ref.id) }, visible: false }
      case 'mostrar':
        return e.ficha ? { ...e, visible: true } : e
      case 'ocultar':
        return { ...e, visible: false }
      case 'rotulo':
        return { ...e, rotulo: String(a.texto).slice(0, ROTULO_MAX) }
      case 'verRotulo':
        return { ...e, rotuloVisible: !!a.visible && e.rotulo.trim() !== '' }
      default:
        return e
    }
  },
  control: (e, ctx): VistaFichas => ({ ...e, ficha: e.ficha ? construirFicha(ctx.datos, e.ficha) : null }),
  publica: (e, ctx): VistaFichas => ({
    ficha: e.visible && e.ficha ? construirFicha(ctx.datos, e.ficha) : null,
    visible: e.visible,
    rotulo: e.rotuloVisible ? e.rotulo : '',
    rotuloVisible: e.rotuloVisible,
  }),
})
