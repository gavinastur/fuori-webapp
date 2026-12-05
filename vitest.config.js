import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    // describe, it, expect, vi and the hooks are globals, so test files don't import them.
    globals: true,
    include: ['test/**/*.test.js'],
    // `npm test` shows a summary in the terminal and writes an HTML report to coverage/ (git-ignored).
    coverage: {
      provider: 'v8',
      include: ['public/**/*.js', 'scripts/**/*.mjs'],
      reporter: [['text', { skipFull: false }], 'html'],
    },
  },
});
