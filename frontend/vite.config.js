import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks only to this dev server.
// Requests that start with /api are forwarded to the Express API,
// so the login cookie stays on the same origin.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
