import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import {defineConfig, loadEnv} from "vite"

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), "")
  const target = env.BACKEND_URL || "http://127.0.0.1:3001"

  return {
    plugins: [react(), tailwindcss()],
    resolve: {alias: {"@": path.resolve(import.meta.dirname, "src")}},
    server: {
      port: 5175,
      proxy: {
        "/api": {target, rewrite: (url: string) => url.replace(/^\/api/, "")},
        "/uploads": {target},
      },
    },
  }
})
