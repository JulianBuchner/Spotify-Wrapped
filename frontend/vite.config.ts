/// <reference types="vitest/config" />
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { parseEnv } from 'node:util'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { APP } from './shared/app.ts'
import { normalizeBasePath } from './shared/basePath.ts'

// Base path of the app, read at build time from BASE_PATH like the backend (shared/basePath.ts:
// the environment first, then `.env`), default `/`. The backend runs API-only; the dev proxy
// below strips the `<base>api` prefix, as the hub does in production. API_PATH is for a backend
// that has its routes below a path of its own (`/api`). `.env` is only parsed
// here, not loaded into process.env (vitest workers inherit process.env).
const dotenv: Record<string, string | undefined> = existsSync('.env')
  ? (parseEnv(readFileSync('.env', 'utf8')) as Record<string, string | undefined>)
  : {}
const APP_PATH = normalizeBasePath(process.env.BASE_PATH ?? dotenv.BASE_PATH)
const API_PATH = process.env.API_PATH ?? dotenv.API_PATH ?? ''

/** Dev ports on the M3 are 5000 to 9999 (~/dev/CLAUDE.md); production uses 3000 to 3900 and more. */
const isDevPort = (port: number) => port >= 5000 && port < 10_000 && port !== 8100

export default defineConfig(({ command }) => {
  const apiPort = Number(process.env.PORT ?? dotenv.PORT ?? APP.port)
  // The backends trust X-Hub-* headers: a dev proxy to a production port would give anyone who
  // reaches the dev UI admin access to the real data.
  if (command === 'serve' && !isDevPort(apiPort)) {
    throw new Error(`The dev proxy must point at a dev port, got ${apiPort}.`)
  }
  const proxy = {
    [`${APP_PATH}api`]: {
      target: `http://127.0.0.1:${apiPort}`,
      rewrite: (path: string) => path.replace(new RegExp(`^${APP_PATH}api`), API_PATH),
    },
  }
  return {
    base: APP_PATH,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      },
    },
    plugins: [vue()],
    server: { host: '127.0.0.1', port: apiPort + 1, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: apiPort + 1, strictPort: true, proxy },
    build: {
      rolldownOptions: {
        output: {
          // Libraries in their own chunks so their hashes stay stable. ECharts is only loaded by
          // pages with charts.
          codeSplitting: {
            groups: [
              { name: 'vue', test: /[/\\]node_modules[/\\](vue|@vue|vue-router|pinia)[/\\]/ },
              { name: 'echarts', test: /[/\\]node_modules[/\\](echarts|zrender)[/\\]/ },
            ],
          },
        },
      },
    },
    test: {
      environment: 'node',
      include: ['test/**/*.test.ts', 'src/**/*.spec.ts'],
      env: { TZ: 'Europe/Vienna' },
    },
  }
})
