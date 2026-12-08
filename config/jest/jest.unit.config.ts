import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'unit',
  testMatch: ['<rootDir>/tests/unit/**/*.spec.ts'],
  coverageDirectory: '<rootDir>/coverage/backend',
};
