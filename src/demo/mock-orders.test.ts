import { expect, it, vi } from "vitest"
import {
  createMockOrdersApi,
  demoFailureId,
  initialOrders,
} from "./mock-orders"

it("records only actual changes and identifies a successful bulk retry", async () => {
  vi.useFakeTimers()
  try {
    const [order] = initialOrders
    const api = createMockOrdersApi(initialOrders)
    const signal = new AbortController().signal

    async function finish<T>(request: Promise<T>) {
      await vi.runAllTimersAsync()
      return request
    }

    await finish(api.updateReference(order.id, "PO-NEW"))
    await finish(api.updateReference(order.id, "PO-NEW"))
    const result = await finish(
      api.updateStatus([order.id, demoFailureId], "Shipped"),
    )

    expect(result.failed.map(({ id }) => id)).toEqual([demoFailureId])
    expect(await finish(api.loadHistory(demoFailureId, signal))).toEqual([])
    await finish(api.updateStatus([demoFailureId], "Shipped", { retry: true }))

    expect(await finish(api.loadHistory(order.id, signal))).toMatchObject([
      {
        field: "Status",
        before: "New",
        after: "Shipped",
        source: "Bulk update",
      },
      {
        field: "Reference",
        before: order.reference,
        after: "PO-NEW",
        source: "Inline edit",
      },
    ])
    expect(await finish(api.loadHistory(demoFailureId, signal))).toMatchObject(
      [
        {
          field: "Status",
          before: "New",
          after: "Shipped",
          source: "Bulk retry",
        },
      ],
    )
  } finally {
    vi.useRealTimers()
  }
})
