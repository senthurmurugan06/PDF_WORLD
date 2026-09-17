import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    exclude: ['node_modules', 'dist'],
    setupFiles: ['./src/mobile/tests/setup.ts'],
    deps: {
      inline: [/pdfjs-dist/],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      'pdf-parse': path.resolve(__dirname, 'src/ai/tests/__mocks__/pdf-parse.ts'),
      'mammoth': path.resolve(__dirname, 'src/ai/tests/__mocks__/mammoth.ts'),
      'xlsx': path.resolve(__dirname, 'src/ai/tests/__mocks__/xlsx.ts'),
    },
  },
});
