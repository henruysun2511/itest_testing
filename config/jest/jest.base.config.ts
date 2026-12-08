export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '../../',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'json'],
  setupFilesAfterEnv: ['<rootDir>/config/jest/jest.setup.ts'],
  moduleNameMapper: {
    '^@config/(.*)$': '<rootDir>/config/$1',
    '^@helpers/(.*)$': '<rootDir>/helpers/$1',
    '^@mocks/(.*)$': '<rootDir>/mocks/$1',
    '^@fixtures/(.*)$': '<rootDir>/fixtures/$1',
  },
  clearMocks: true,
};
