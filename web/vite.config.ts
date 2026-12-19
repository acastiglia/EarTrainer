import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/EarTrainer/",
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
