import baseConfig from "./jest.base.config";
import unitConfig from "./jest.unit.config";

export default {
  ...baseConfig,
  displayName: "security",
  moduleDirectories: unitConfig.moduleDirectories,
  transform: unitConfig.transform,
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    "^@be/(.*)$": "<rootDir>/../itest_be/src/$1",
    "^(common|config|modules|prompts|shared|logger|generated)/(.*)$":
      "<rootDir>/../itest_be/src/$1/$2",
    "^config$": "<rootDir>/../itest_be/src/config",
  },
  testMatch: ["<rootDir>/tests/security/**/*.spec.ts"],
  testTimeout: 30000,
};
