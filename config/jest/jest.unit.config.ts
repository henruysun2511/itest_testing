import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'unit',
  testMatch: ['<rootDir>/tests/unit/**/*.spec.ts'],
  coverageDirectory: '<rootDir>/coverage/backend',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/config/jest/tsconfig.jest.json' }],
  },
  moduleDirectories: ['node_modules', '<rootDir>/../itest_backend/node_modules'],
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    // Also match the relative import from backend config/queue.config.ts.
    '^(?:config/redis\\.config|@be/config/redis\\.config|\\./redis\\.config)$': '<rootDir>/mocks/redis-client.unit.mock.ts',
    '^@be/(.*)$': '<rootDir>/../itest_backend/src/$1',
    '^common/(.*)$': '<rootDir>/../itest_backend/src/common/$1',
    '^config/(.*)$': '<rootDir>/../itest_backend/src/config/$1',
    '^config$': '<rootDir>/../itest_backend/src/config/index.ts',
    '^modules/(.*)$': '<rootDir>/../itest_backend/src/modules/$1',
    '^shared/(.*)$': '<rootDir>/../itest_backend/src/shared/$1',
    '^logger/(.*)$': '<rootDir>/../itest_backend/src/logger/$1',
    '^generated/(.*)$': '<rootDir>/../itest_backend/src/generated/$1',
  },
};
