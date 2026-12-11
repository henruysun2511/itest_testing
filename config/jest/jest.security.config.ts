import baseConfig from "./jest.base.config";

export default {
  ...baseConfig,
  setupFilesAfterEnv: [...baseConfig.setupFilesAfterEnv, '<rootDir>/config/jest/jest.security.setup.ts'],
  displayName: "security",
  moduleDirectories: ["node_modules", "<rootDir>/../itest_be/node_modules"],
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    "^@be/(.*)$": "<rootDir>/../itest_be/src/$1",
    "^(common|config|modules|prompts|shared|logger|generated)/(.*)$":
      "<rootDir>/../itest_be/src/$1/$2",
    "^config$": "<rootDir>/../itest_be/src/config",
  },
  testMatch: ["<rootDir>/tests/security/**/*.spec.ts"],
  maxWorkers: 1,
  testTimeout: 30000,
};
