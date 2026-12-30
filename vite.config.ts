import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development the app talks to the backend through this proxy, so there is nothing to configure.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': process.env.VITE_PROXY_TARGET ?? 'http://localhost:4000' } },
})
