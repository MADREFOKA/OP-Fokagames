/** Minúsculas, sin acentos ni signos: para buscar y comparar nombres. */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()

const berry = new Intl.NumberFormat('es-ES')
export const formatoBerry = (n: number) => `฿ ${berry.format(n)}`

export const formatoAltura = (m: number) => (m >= 10 ? `${Math.round(m)} m` : `${m.toFixed(2).replace('.', ',')} m`)
