import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Send API calls to the backend, so the browser sees one address
  server: { proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' } },
})
