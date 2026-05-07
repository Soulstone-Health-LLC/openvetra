export default {
  testEnvironment: "node",
  transform: {},
  testMatch: ["**/tests/**/*.test.js"],
  setupFiles: ["./tests/setEnv.js"],
  setupFilesAfterEnv: ["./tests/setup.js"],
  // MongoMemoryServer may take a long time to download its binary on first run
  testTimeout: 120000,
};
