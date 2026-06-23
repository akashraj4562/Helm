import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Helm runs on its own dedicated port (5180) so it never collides with other local apps
// (e.g. SmartFleet on 5173). strictPort fails loudly instead of silently picking another port.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
  },
});
