// Compila el proceso principal (Node/Electron) en un solo archivo.
import { build } from 'esbuild'

await build({
  entryPoints: { index: 'src/main/index.ts', servidor: 'src/main/servidor-solo.ts' },
  outdir: 'dist/main',
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron', 'bufferutil', 'utf-8-validate'],
  sourcemap: true,
  logLevel: 'info',
})
