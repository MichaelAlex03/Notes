import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'
import { loadEnv } from 'vite'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    env: loadEnv('test', __dirname, '')
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
