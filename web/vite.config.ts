import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/EarTrainer/",
  test: {
    projects: [
      { extends: true, test: { name: "core", include: ["tests/*.test.ts"] } },
      { extends: true, test: { name: "ui", include: ["tests/ui/**/*.test.ts"], environment: "happy-dom" } },
    ],
  },
});
