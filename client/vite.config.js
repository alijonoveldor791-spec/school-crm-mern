import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target =
    process.env.API_TARGET || env.API_TARGET || "http://127.0.0.1:4000";
  return {
    cacheDir: fileURLToPath(
      new URL("../node_modules/.vite/etirof-web", import.meta.url),
    ),
    server: {
      proxy: { "/api": target },
    },
    preview: {
      proxy: { "/api": target },
    },
  };
});
