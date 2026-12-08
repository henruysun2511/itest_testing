import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'security',
  testMatch: ['<rootDir>/tests/security/**/*.spec.ts'],
  testTimeout: 30000,
};
