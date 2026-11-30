import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: {
      AUTH_SECRET: "test-secret-test-secret-test-secret-123",
      DATABASE_URL: "postgres://test:test@localhost:5433/test",
      LOG_LEVEL: "silent",
    },
  },
});
