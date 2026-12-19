import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/EarTrainer/",
  test: {
    projects: [
      { extends: true, test: { name: "logic", include: ["tests/*.test.ts", "tests/app/**/*.test.ts"] } },
      { extends: true, test: { name: "ui", include: ["tests/ui/**/*.test.ts"], environment: "happy-dom" } },
    ],
  },
});
