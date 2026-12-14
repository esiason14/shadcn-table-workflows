import { expect, it } from "vitest"
import { initialOrders } from "./mock-orders"
import { initialOrdersQuery, queryOrders, readOrdersQuery } from "./orders-query"

it("filters and sorts the full result before returning successive pages", () => {
  const query = { ...initialOrdersQuery, status: "Shipped", sortBy: "totalCents" } as const
  const first = queryOrders(initialOrders, query)
  const second = queryOrders(initialOrders, { ...query, page: 1 })
  const matching = initialOrders.filter((order) => order.status === "Shipped")
  expect(first.total).toBe(matching.length)
  expect(first.rows[0].totalCents).toBe(Math.max(...matching.map((order) => order.totalCents)))
  expect(second.rows.every((order) => order.status === "Shipped")).toBe(true)
  expect(second.rows[0].totalCents).toBeLessThanOrEqual(first.rows.at(-1)!.totalCents)
  expect(second.rows.some((order) => first.rows.some(({ id }) => id === order.id))).toBe(false)
})

it("normalizes the request and clamps a page beyond the filtered matches", () => {
  const query = readOrdersQuery(new URLSearchParams("search=%20ord-1047%20&sortBy=unknown&page=9"))
  expect(queryOrders(initialOrders, query)).toMatchObject({
    page: 0,
    total: 1,
    rows: [{ id: "ORD-1047" }],
  })
})
