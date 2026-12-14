// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { initialOrders } from "@/demo/mock-orders"
import type { OrdersApi } from "./order"
import { OrdersWorkbench } from "./orders-workbench"

afterEach(cleanup)

function renderWorkbench(api: Partial<OrdersApi>) {
  const user = userEvent.setup()
  render(
    <OrdersWorkbench
      initialOrders={initialOrders.slice(0, 2)}
      api={{ updateReference: vi.fn(), updateStatus: vi.fn(), ...api }}
    />,
  )
  return user
}

async function shipSelectedOrders(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("checkbox", { name: "Select all visible orders" }),
  )
  const statuses = screen.getByRole("group", {
    name: "New status for selected orders",
  })
  await user.click(within(statuses).getByRole("button", { name: "Shipped" }))
  await user.click(screen.getByRole("button", { name: "Apply status" }))
}

describe("order updates", () => {
  it("keeps the draft and restores focus after an inline save fails", async () => {
    const [order] = initialOrders
    const updateReference = vi
      .fn<OrdersApi["updateReference"]>()
      .mockRejectedValueOnce(new Error("Save failed"))
      .mockResolvedValueOnce({ ...order, reference: "PO-NEW" })
    const user = renderWorkbench({ updateReference })

    await user.click(
      screen.getByRole("button", {
        name: `Edit reference for ${order.id}: ${order.reference}`,
      }),
    )
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: `Reference for ${order.id}`,
    })
    await user.clear(input)
    await user.type(input, "PO-NEW{Enter}")

    await screen.findByRole("alert")
    expect(input.value).toBe("PO-NEW")
    await vi.waitFor(() => expect(document.activeElement).toBe(input))
    await user.keyboard("{Enter}")

    await screen.findByRole("button", {
      name: `Edit reference for ${order.id}: PO-NEW`,
    })
    expect(updateReference.mock.calls).toEqual([
      [order.id, "PO-NEW"],
      [order.id, "PO-NEW"],
    ])
  })

  it("reports an unconfirmed bulk update and offers retry only when enabled", async () => {
    const updateStatus = vi
      .fn<OrdersApi["updateStatus"]>()
      .mockRejectedValueOnce(new Error("Request rejected"))
    const user = renderWorkbench({ updateStatus })

    await shipSelectedOrders(user)

    const alert = await screen.findByRole("alert")
    expect(alert.textContent).toContain("Couldn’t confirm the update.")
    expect(alert.textContent).toContain("Reload the latest orders")
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull()
    expect(
      within(screen.getByRole("table")).getAllByText("New", { exact: true }),
    ).toHaveLength(2)
  })

  it("retries the original IDs and status when the adapter permits repeat requests", async () => {
    const orders = initialOrders.slice(0, 2)
    const updateStatus = vi
      .fn<OrdersApi["updateStatus"]>()
      .mockRejectedValueOnce(new Error("Response lost"))
      .mockResolvedValueOnce({
        updated: orders.map((order) => ({ ...order, status: "Shipped" })),
        failed: [],
      })
    const user = renderWorkbench({
      updateStatus,
      retryUnconfirmedStatusUpdates: true,
    })

    await shipSelectedOrders(user)
    await user.click(
      await screen.findByRole("button", { name: "Retry status update" }),
    )

    expect((await screen.findByRole("status")).textContent).toBe(
      "2 orders updated to Shipped.",
    )
    const request = [orders.map(({ id }) => id), "Shipped"]
    expect(updateStatus.mock.calls).toEqual([
      request,
      [...request, { retry: true }],
    ])
  })
})
