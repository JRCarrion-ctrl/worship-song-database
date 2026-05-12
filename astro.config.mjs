// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import auth from 'auth-astro';
import cloudflare from '@astrojs/cloudflare';
import { fileURLToPath } from 'url';
import { resolve, dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        'auth:config': resolve(__dirname, './auth.config.ts'),  // ← bypass the virtual module
      },
    },
    optimizeDeps: {
      exclude: ['auth-astro', 'auth-astro/server', 'auth-astro/client'],
    },
  },
  output: 'server',
  adapter: cloudflare(),
  integrations: [auth()],
});