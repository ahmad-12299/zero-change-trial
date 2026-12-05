import { fileURLToPath, URL } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  worker: { format: "es" },
  server: {
    // Docker on Windows does not forward file events: set CHOKIDAR_USEPOLLING=true there.
    watch: { usePolling: process.env.CHOKIDAR_USEPOLLING === "true" },
    proxy: { "/api": "http://localhost:8000" },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
