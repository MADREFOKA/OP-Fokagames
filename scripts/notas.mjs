// Escribe en stdout las notas de una versión (para la release de GitHub). Uso: node scripts/notas.mjs 0.3.0
import { build } from 'esbuild'
const v = process.argv[2]
const r = await build({ entryPoints: ['src/shared/notas.ts'], bundle: true, write: false, format: 'esm', platform: 'node' })
const { NOTAS } = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`)
const n = NOTAS.find((x) => x.version === v)
if (!n) {
  console.error(`Falta la nota de la versión ${v} en src/shared/notas.ts`)
  process.exit(1)
}
console.log(n.cambios.map((c) => `- ${c}`).join('\n'))
