import { defineConfig } from 'vitest/config';

// Tests cover the pure modules (feed parsing, geometry, board logic), so they
// run in plain Node without the Cloudflare plugin.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'] },
});
