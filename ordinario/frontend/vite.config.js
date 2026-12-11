import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En desarrollo (`npm run dev`) /api se reenvía a la API publicada por Docker.
// En producción lo hace nginx (ver nginx.conf), así que el frontend siempre usa rutas relativas.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:4000',
    },
  },
});
