import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Fail instead of moving to the next free port. A silent move to 5174 still
    // serves the app, but the backend's CORS allow-list only contains 5173, so
    // every API call is then blocked and the UI just says it cannot reach the
    // backend - a much harder problem to read than "port is in use".
    strictPort: true,
  },
});
