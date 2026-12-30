const shared = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver',
  // Before the "@/*" path of tsconfig, which would look for assets in src.
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1' },
  transformIgnorePatterns: [
    '/node_modules/(?!(\\.pnpm|react-native|@react-native|expo|@expo|immer|@reduxjs|react-redux|reselect|redux|nitro-core|standard-navigation|@shopify|@swmansion))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
};

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    { ...shared, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.test.ts'] },
    {
      ...shared,
      displayName: 'integration',
      testMatch: ['<rootDir>/tests/integration/**/*.test.tsx'],
      setupFilesAfterEnv: ['<rootDir>/tests/support/setup.tsx'],
    },
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.ts',
    '!src/**/*.e2e.ts',
    // Helpers of the tests, such as store/test-fixtures.ts.
    '!src/**/test-*.ts',
  ],
};
