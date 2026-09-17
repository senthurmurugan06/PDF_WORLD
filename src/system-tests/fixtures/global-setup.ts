import { beforeAll, afterAll } from 'vitest';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
  process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/pdfworld_test';
  process.env.REDIS_URL = 'redis://localhost:6379';
  process.env.LIBREOFFICE_ENDPOINT = 'http://localhost:8000';
  process.env.STORAGE_PATH = '/tmp/pdfworld-test-storage';
  process.env.LOG_LEVEL = 'silent';
});

afterAll(() => {
  delete process.env.NODE_ENV;
  delete process.env.JWT_SECRET;
  delete process.env.DATABASE_URL;
  delete process.env.REDIS_URL;
  delete process.env.LIBREOFFICE_ENDPOINT;
  delete process.env.STORAGE_PATH;
  delete process.env.LOG_LEVEL;
});
