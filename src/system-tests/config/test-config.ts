import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/system-tests/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 10000,
    reporters: ['verbose'],
    setupFiles: ['./src/system-tests/fixtures/global-setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../../src'),
      'pdf-parse': path.resolve(__dirname, '../../src/ai/tests/__mocks__/pdf-parse.ts'),
      'mammoth': path.resolve(__dirname, '../../src/ai/tests/__mocks__/mammoth.ts'),
      'xlsx': path.resolve(__dirname, '../../src/ai/tests/__mocks__/xlsx.ts'),
    },
  },
});
