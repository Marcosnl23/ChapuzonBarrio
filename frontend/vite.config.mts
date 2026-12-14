/// <reference types="vitest" />
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';

export default defineConfig({
  plugins: [angular()],
  resolve: {
    mainFields: ['module'],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
    pool: 'vmThreads',
    poolOptions: {
      vmThreads: {
        memoryLimit: '512MB',
      },
    },
    server: {
      deps: {
        inline: [/@angular/],
      },
    },
  },
});
