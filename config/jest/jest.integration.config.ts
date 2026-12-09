import baseConfig from './jest.base.config';
import unitConfig from './jest.unit.config';

export default {
  ...baseConfig,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  testTimeout: 30000,
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
  moduleNameMapper: unitConfig.moduleNameMapper,
  transform: unitConfig.transform,
};
