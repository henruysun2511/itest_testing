import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'system-api',
  testMatch: ['<rootDir>/tests/system/**/*.jest.spec.ts'],
  testTimeout: 45000,
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
