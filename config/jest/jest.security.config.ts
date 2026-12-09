import baseConfig from "./jest.base.config";

export default {
  ...baseConfig,
  displayName: "security",
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    "^@be/(.*)$": "<rootDir>/../itest_backend/src/$1",
    "^(common|config|modules|prompts|shared|logger|generated)/(.*)$":
      "<rootDir>/../itest_backend/src/$1/$2",
    "^config$": "<rootDir>/../itest_backend/src/config",
  },
  testMatch: ["<rootDir>/tests/security/**/*.spec.ts"],
  maxWorkers: 1,
  testTimeout: 30000,
};
