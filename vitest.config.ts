import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    // describe, it, expect, vi and the hooks are globals, so test files don't import them.
    globals: true,
    include: ['test/**/*.test.ts'],
    // `npm test` shows a summary in the terminal and writes an HTML report to coverage/ (git-ignored).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'scripts/build.ts'],
      reporter: [['text', { skipFull: false }], 'html'],
    },
  },
});
