import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// Keep in sync with "paths" in tsconfig.app.json / tsconfig.server.json.
const contractsDir = fileURLToPath(new URL('./contracts', import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Empty prefix loads every key (not only VITE_*). Used here in Node only, never sent to the client.
  const bffPort = loadEnv(mode, process.cwd(), '').BFF_PORT ?? '8787'

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [{ find: /^@contracts\//, replacement: `${contractsDir}/` }],
    },
    server: {
      port: 3000,
      strictPort: true,
      // The client always calls same-origin /api; in dev Vite forwards it to the BFF.
      proxy: {
        '/api': `http://localhost:${bffPort}`,
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
      css: false,
    },
  }
})
