import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@kairos-backend/utils': path.resolve(__dirname, '../healthcare-backend-services/api-gateway/src/sos/utils')
    }
  },
  server: {
    port: 3002, // Changed from default to avoid JLPT collision
    strictPort: true,
    fs: {
      allow: ['..'] 
    }
  }
});
