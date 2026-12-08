import { defineConfig } from 'vitest/config'

/** Database tests: need the local Supabase stack (`npx supabase start`), so they run apart from `npm run test`. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    globalSetup: ['supabase/tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 20000,
  },
})
