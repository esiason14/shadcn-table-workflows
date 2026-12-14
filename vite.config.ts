import { fileURLToPath, URL } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { ordersEndpoint } from "./src/demo/orders-endpoint.ts"

export default defineConfig({
  plugins: [react(), tailwindcss(), ordersEndpoint()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
})
