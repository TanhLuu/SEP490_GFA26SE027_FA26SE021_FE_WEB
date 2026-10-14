/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

/** Local API Gateway (API-CONVENTIONS: local Gateway on port 5000; the Gateway serves HTTPS). */
const DEFAULT_DEV_GATEWAY = 'https://localhost:5000';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // The dev proxy keeps browser calls same-origin, so local development does not depend on
  // CORS allow-lists in the Gateway/IAM. A fresh clone without `.env.local` still gets a working
  // proxy in `vite dev`; production builds never use this value.
  const configuredTarget = env.VITE_DEV_GATEWAY_PROXY_TARGET?.trim();
  const devProxyTarget =
    configuredTarget || (command === 'serve' ? DEFAULT_DEV_GATEWAY : undefined);
  if (command === 'serve' && !configuredTarget && mode !== 'test') {
    console.warn(
      `[bizconnect] VITE_DEV_GATEWAY_PROXY_TARGET is not set; proxying /iam to ${DEFAULT_DEV_GATEWAY}. ` +
        'Set it in .env.local to use another Gateway (see .env.example).',
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@tests': fileURLToPath(new URL('./tests', import.meta.url)),
      },
    },
    server: devProxyTarget
      ? {
          // Public Gateway families used by the Web client (gateway/ocelot.json upstream prefixes).
          // There is no browser AI family; `/internal/**` paths are blocked by the Gateway.
          proxy: Object.fromEntries(
            [
              '/iam',
              '/platform-tenant',
              '/company-membership',
              '/community-event',
              '/b2b-networking',
              '/insights-audit',
              '/billing-payment',
              '/notification',
            ].map((prefix) => [
              prefix,
              { target: devProxyTarget, changeOrigin: true, secure: false },
            ]),
          ),
        }
      : undefined,
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./tests/setup/setupTests.ts'],
      include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      env: { VITE_API_GATEWAY_URL: '' },
      // Alias framer-motion to a lightweight mock that works in jsdom without browser animation APIs.
      alias: {
        'framer-motion': fileURLToPath(new URL('./tests/mocks/framermotionMock.tsx', import.meta.url)),
      },
    },
  };
});
