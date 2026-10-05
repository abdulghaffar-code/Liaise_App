import path from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
    // RN/Expo-dependent suites run via jest-expo style runners if added later;
    // vitest covers pure domain logic (money, dates, validation, calc).
  },
});
