import { defineConfig } from "@playwright/test";

// Runs against the production build: `npm run build -w app` first. LLM is forced off so the fallbacks are what is tested.
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  retries: 0,
  use: { baseURL: "http://localhost:3112", viewport: { width: 1300, height: 1000 } },
  webServer: { command: "LLM_DISABLED=1 npx next start -p 3112", url: "http://localhost:3112", reuseExistingServer: false, timeout: 60_000 },
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
});
