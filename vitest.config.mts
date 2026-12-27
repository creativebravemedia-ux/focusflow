import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// A zone with daylight saving, so calendar code is tested where it can break.
process.env.TZ = "America/New_York";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["fake-indexeddb/auto"],
  },
});
