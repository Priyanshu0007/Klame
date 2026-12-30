const shared = {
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
    {
      ...shared,
      displayName: 'unit',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/src/**/*.test.ts'],
    },
    {
      ...shared,
      displayName: 'integration',
      // As on an iPhone.
      preset: 'jest-expo',
      testMatch: ['<rootDir>/tests/integration/*.test.tsx'],
      setupFilesAfterEnv: ['<rootDir>/tests/support/setup.tsx'],
    },
    {
      ...shared,
      displayName: 'integration-android',
      // What Android draws itself, in the `.android.tsx` files.
      preset: 'jest-expo/android',
      testMatch: ['<rootDir>/tests/integration/android/*.test.tsx'],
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
  // What is left out is mostly gestures and animations, which need a real phone.
  coverageThreshold: { global: { statements: 85, branches: 75, functions: 80, lines: 85 } },
};
