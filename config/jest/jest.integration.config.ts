import baseConfig from './jest.base.config';

export default {
  ...baseConfig,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
  transform: {
    '^.+\\.tsx?
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: ['ts-jest', { tsconfig: '<rootDir>/config/jest/tsconfig.jest.json' }],
  },
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    '^@be/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/$1',
    '^common/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/common/$1',
    '^config/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/config/$1',
    '^config
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/config/index.ts',
    '^modules/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/modules/$1',
    '^shared/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/shared/$1',
    '^logger/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/logger/$1',
    '^generated/(.*)
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
: '<rootDir>/../itest_be/src/generated/$1',
  },
  moduleDirectories: ['node_modules', '<rootDir>/../itest_be/node_modules'],
};
