import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";

// On Windows the child server can outlive Playwright's command shell.
// A reused server belongs to another run and must stay up.
const serverId = randomUUID();
export default defineConfig({
  globalTeardown: process.platform === "win32" ? "./tests/visual/stop-owned-server.mjs" : undefined,
  testDir: "./tests/visual",
  // Last Bastion has separate functional, profiling and evidence configurations.
  testIgnore: [
    "last-bastion-functional.spec.mjs", "last-bastion-startup.spec.mjs",
    "last-bastion-screens.spec.mjs", "last-bastion-profile.spec.mjs",
    "last-bastion-polish-review.spec.mjs"
  ],
  timeout: 30_000,
  expect: { toHaveScreenshot: { animations: "disabled", maxDiffPixelRatio: 0.025 } },
  snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
  use: { baseURL: "http://127.0.0.1:4173", browserName: "chromium", colorScheme: "light" },
  webServer: {
    env: { SP_TEST_SERVER_ID: serverId },
    command: "node scripts/serve-static.mjs",
    url: "http://127.0.0.1:4173/play/",
    reuseExistingServer: true,
  },
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "line"
});
