import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  esbuild: {
    pure: ['console.log', 'console.debug', 'console.info'],
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('pdfjs-dist')) {
            return 'vendor-pdfjs'
          }
          if (id.includes('jspdf') || id.includes('dompurify')) {
            return 'vendor-jspdf'
          }
          if (id.includes('html2canvas')) {
            return 'vendor-html2canvas'
          }
          if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
            return 'vendor-recharts'
          }
          if (id.includes('@supabase')) {
            return 'vendor-supabase'
          }
          if (id.includes('@svg-maps')) {
            return 'vendor-map'
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons'
          }
          if (id.includes('qrcode.react')) {
            return 'vendor-qrcode'
          }
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/')) {
            return 'vendor-react'
          }
          return undefined
        },
      },
    },
  },
})
