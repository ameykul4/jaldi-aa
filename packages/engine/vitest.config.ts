import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/guardrails.ts", "src/learning.ts", "src/bid.ts", "src/engine.ts"],
      thresholds: { "src/guardrails.ts": { branches: 100, lines: 100, functions: 100, statements: 100 } },
    },
  },
});
