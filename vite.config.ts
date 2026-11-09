import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const commonDir = fileURLToPath(new URL('./common', import.meta.url))

export default defineConfig(({ mode }) => {
  const bffPort = loadEnv(mode, process.cwd(), '').BFF_PORT ?? '8787'

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [{ find: /^@common\//, replacement: `${commonDir}/` }],
    },
    server: {
      port: 3000,
      strictPort: true,
      proxy: {
        '/api': `http://localhost:${bffPort}`,
      },
    },
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'client',
            environment: 'jsdom',
            setupFiles: ['./src/test/setup.ts'],
            include: ['src/**/*.test.{ts,tsx}'],
            css: false,
          },
        },
        {
          extends: true,
          test: {
            name: 'server',
            environment: 'node',
            include: ['server/**/*.test.ts', 'common/**/*.test.ts', 'scripts/**/*.test.ts'],
          },
        },
      ],
    },
  }
})
