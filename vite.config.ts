import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const web = resolve(__dirname, 'src/web')

// Las pantallas se sirven desde el servidor local de la app (PC, tablet, OBS y móviles).
export default defineConfig({
  root: web,
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: resolve(__dirname, 'dist/web'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        panel: resolve(web, 'panel.html'),
        overlay: resolve(web, 'overlay.html'),
        jugar: resolve(web, 'jugar.html'),
        puente: resolve(web, 'puente.html'),
      },
    },
  },
})
