import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
}

export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        resolve: {
          alias,
        },
        test: {
          include: ['tests/**/*.test.{ts,tsx}', 'tests/**/*.spec.{ts,tsx}'],
          name: 'unit',
          environment: 'jsdom',
          setupFiles: ['tests/setup.ts'],
          coverage: {
            reporter: ['text', 'html', 'json-summary'],
            reportsDirectory: 'coverage/unit',
          },
        },
      },
      {
        resolve: {
          alias,
        },
        test: {
          include: [
            'tests/browser/**/*.{test,spec}.{ts,tsx}',
            'tests/**/*.browser.{test,spec}.{ts,tsx}',
          ],
          name: 'browser',
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
          setupFiles: ['tests/setup.ts'],
          coverage: {
            reporter: ['text', 'html', 'json-summary'],
            reportsDirectory: 'coverage/browser',
          },
        },
      },
    ],
  },
})
