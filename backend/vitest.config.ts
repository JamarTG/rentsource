import { defineConfig } from 'vitest/config';

// `npm test` builds @rentsource/shared first, so tests use it exactly like production does.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup/env.ts'],
    globalSetup: ['tests/setup/global.ts'],
    // Tests share one database, so run files one at a time.
    fileParallelism: false,
  },
});
