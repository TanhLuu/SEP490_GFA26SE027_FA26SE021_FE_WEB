/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // The dev proxy keeps browser calls same-origin, so local development does not depend on
  // CORS allow-lists in the Gateway/IAM. The target is environment configuration only.
  const devProxyTarget = env.VITE_DEV_GATEWAY_PROXY_TARGET;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@tests': fileURLToPath(new URL('./tests', import.meta.url)),
      },
    },
    server: devProxyTarget
      ? { proxy: { '/iam': { target: devProxyTarget, changeOrigin: true, secure: false } } }
      : undefined,
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./tests/setup/setupTests.ts'],
      include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      env: { VITE_API_GATEWAY_URL: '' },
    },
  };
});
