import { defineConfig } from 'vite';

// base relativo para que funcione en GitHub Pages (https://usuario.github.io/bcn-la-deuda/)
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  server: { host: true },
});
