import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // The browser calls /api and Vite forwards it to the backend, so there are no CORS surprises.
    proxy: { '/api': 'http://localhost:5000' },
  },
});
