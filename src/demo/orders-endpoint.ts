import type { Plugin } from "vite"
import { initialOrders } from "./mock-orders.ts"
import { queryOrders, readOrdersQuery } from "./orders-query.ts"

export function ordersEndpoint(): Plugin {
  return {
    name: "demo-orders-endpoint",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/demo/orders", (request, response) => {
        if (request.method !== "GET") {
          response.writeHead(405, { Allow: "GET" }).end()
          return
        }

        const url = new URL(request.url ?? "/", "http://localhost")
        const result = queryOrders(initialOrders, readOrdersQuery(url.searchParams))
        response.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        }).end(JSON.stringify(result))
      })
    },
  }
}
