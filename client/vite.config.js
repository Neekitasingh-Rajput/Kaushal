import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The API is reached through the same origin, so the session cookie just works.
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
});
