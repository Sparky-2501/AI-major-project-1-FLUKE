import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.js'] } },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.js'],
          globalSetup: './tests/helpers/globalSetup.js',
          fileParallelism: false,
          hookTimeout: 600000, // the first run downloads a MongoDB binary
          testTimeout: 30000,
        },
      },
    ],
  },
});
