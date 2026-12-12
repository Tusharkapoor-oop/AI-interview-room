import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    build: {
      // three.js (~950KB raw / ~260KB gzip) is an intentional, isolated
      // vendor chunk loaded lazily with the 3D avatar — keep the warning
      // meaningful for app chunks by setting a realistic ceiling.
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-three',
                test: /node_modules[\\/](three|@react-three|@react-spring)[\\/]/,
              },
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|zustand|framer-motion)[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        '/ws': {
          target: env.VITE_API_URL?.replace(/^http/, 'ws') || 'ws://localhost:8000',
          ws: true,
        },
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
