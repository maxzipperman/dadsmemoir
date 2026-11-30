import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'

const migrations = await readD1Migrations('./migrations')

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: {
              bindings: {
                TEST_MIGRATIONS: migrations,
                ANTHROPIC_API_KEY: 'test-key',
                OWNER_EMAIL: 'owner@example.com',
                SIGNIN_PEOPLE: JSON.stringify([{ name: 'Don', email: 'owner@example.com' }, { name: 'Max', email: 'helper@example.com' }]),
                MODEL_LARGE: 'test-large',
                MODEL_SMALL: 'test-small',
                PRICE_LARGE_IN: '3',
                PRICE_LARGE_OUT: '15',
                PRICE_SMALL_IN: '1',
                PRICE_SMALL_OUT: '5',
              },
            },
          }),
        ],
        test: {
          name: 'worker',
          include: ['test/worker/**/*.test.ts'],
          setupFiles: ['test/worker/setup.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['test/web/**/*.test.{ts,tsx}'],
          setupFiles: ['test/web/setup.ts'],
        },
      },
    ],
  },
})
