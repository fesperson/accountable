/// <reference types="vitest/config" />
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const port = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.join(here, "src") } },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    // Only these names, so another site can't point its own name at this computer
    allowedHosts: ["localhost", "127.0.0.1"],
    // Vite may serve the frontend and its libraries, nothing else (such as data/)
    fs: {
      strict: true,
      allow: [here, path.join(here, "..", "node_modules")],
      deny: [".env", ".env.*", "*.db", "*.sqlite", "*.{crt,pem,key}"],
    },
    // The browser's Host and Origin pass through, so the backend's checks see the app's own address
    proxy: { "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
  preview: { host: "127.0.0.1", port, strictPort: true, allowedHosts: ["localhost", "127.0.0.1"] },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.test.{ts,tsx}"],
    // Counts every source file, even one no test loads. Below 80% on any measure, the run fails.
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      reporter: ["text"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
