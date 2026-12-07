import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development every /api request is forwarded to the Spring Boot backend,
// so the browser never hits a CORS problem.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
});
