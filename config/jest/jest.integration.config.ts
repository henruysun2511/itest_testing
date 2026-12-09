import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/config/jest/tsconfig.jest.json' }],
  },
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    '^@be/(.*)$': '<rootDir>/../itest_backend/src/$1',
    '^common/(.*)$': '<rootDir>/../itest_backend/src/common/$1',
    '^config/(.*)$': '<rootDir>/../itest_backend/src/config/$1',
    '^config$': '<rootDir>/../itest_backend/src/config/index.ts',
    '^modules/(.*)$': '<rootDir>/../itest_backend/src/modules/$1',
    '^shared/(.*)$': '<rootDir>/../itest_backend/src/shared/$1',
    '^logger/(.*)$': '<rootDir>/../itest_backend/src/logger/$1',
    '^generated/(.*)$': '<rootDir>/../itest_backend/src/generated/$1',
  },
  moduleDirectories: ['node_modules', '<rootDir>/../itest_backend/node_modules'],
};
