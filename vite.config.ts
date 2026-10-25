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
      '@features': path.resolve(__dirname, './src/features'),
      '@components': path.resolve(__dirname, './src/components'),
      '@kairos-backend/clinical-engines': path.resolve(__dirname, './src/utils/clinical-engines'),
      '@kairos-backend/utils': path.resolve(__dirname, './src/utils/clinical-engines')
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('node_modules/leaflet') ||
            norm.includes('node_modules/react-leaflet') ||
            norm.includes('node_modules/leaflet.heat')
          ) {
            return 'vendor-leaflet';
          }
          if (
            norm.includes('node_modules/jspdf') ||
            norm.includes('node_modules/jspdf-autotable')
          ) {
            return 'vendor-jspdf';
          }
          if (norm.includes('node_modules/html2canvas')) {
            return 'vendor-html2canvas';
          }
          if (norm.includes('node_modules/recharts')) {
            return 'vendor-recharts';
          }
        },
      },
    },
  },
  server: {
    port: 3002,
    strictPort: true
  }
});
