import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
