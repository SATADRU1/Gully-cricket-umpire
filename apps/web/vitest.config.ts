import { defineConfig } from 'vitest/config';

// separate from vite.config.ts so tests do not start the https/tailwind plugins
export default defineConfig({
  test: { environment: 'node' },
});