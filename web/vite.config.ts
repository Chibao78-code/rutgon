import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    // Khi dev, api chạy ở cổng 3000. Web gọi đường dẫn tương đối nên không cần biến VITE_*.
    proxy: {
      "/api": "http://localhost:3000",
      "/r": "http://localhost:3000",
    },
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
