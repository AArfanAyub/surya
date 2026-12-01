import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite configuration.
 *
 * `VITE_BASE_PATH` controls the deployed base path: it defaults to `/` which is
 * correct for Cloudflare Pages `*.pages.dev` domains, and is set to `/surya/`
 * by the GitHub Pages fallback workflow.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const configuredBase = (env.VITE_BASE_PATH ?? '').trim();

  return {
    base: configuredBase === '' ? '/' : configuredBase,
    plugins: [react()],
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});
