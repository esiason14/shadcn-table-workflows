// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { initialOrders } from "@/demo/mock-orders"
import { previewImport } from "./order-import"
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

it("previews CSV changes and reports partial saves without submitting skipped rows", async () => {
  const [first, second] = initialOrders
  const updateReference = vi.fn(async () => ({ ...first, reference: "PO,900" }))
  const updateStatus = vi.fn(async () => ({
    updated: [],
    failed: [{ id: first.id, reason: "Sync failed." }],
  }))
  const user = renderWorkbench({ updateReference, updateStatus })
  const csv = `id,reference,status\r\n${first.id},"PO,900",Cancelled\r\n${second.id},,Invalid`
  const file = new File([csv], "orders.csv", { type: "text/csv" })
  Object.defineProperty(file, "text", { value: async () => csv })

  await user.click(screen.getByRole("button", { name: "Import CSV" }))
  await user.upload(screen.getByLabelText("CSV file"), file)

  expect(await screen.findByText(/Invalid status “Invalid”/)).not.toBeNull()
  expect(screen.getByText("orders.csv")).not.toBeNull()
  await user.click(screen.getByRole("checkbox", { name: "Show issues only" }))
  expect(screen.queryByText(/ → PO,900$/)).toBeNull()
  expect(updateReference).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "Apply 1 update" }))

  expect(await screen.findByText("Reference saved. Status failed: Sync failed.")).not.toBeNull()
  await user.click(screen.getByRole("checkbox", { name: "Show issues only" }))
  expect(screen.getByText("Reference saved. Status failed: Sync failed.")).not.toBeNull()
  expect(updateReference).toHaveBeenCalledExactlyOnceWith(first.id, "PO,900", { source: "import" })
  expect(updateStatus).toHaveBeenCalledExactlyOnceWith([first.id], "Cancelled", { source: "import" })
})

it("keeps file totals while paging and filtering the CSV preview", async () => {
  const [first] = initialOrders
  const user = renderWorkbench({})
  const unknownOrders = Array.from({ length: 50 }, (_, index) => `UNKNOWN-${index},NEW-REF`)
  const csv = ["id,reference", ...unknownOrders, `${first.id},NEW-REF`].join("\n")
  const file = new File([csv], "orders.csv", { type: "text/csv" })
  Object.defineProperty(file, "text", { value: async () => csv })

  await user.click(screen.getByRole("button", { name: "Import CSV" }))
  await user.upload(screen.getByLabelText("CSV file"), file)

  expect(await screen.findByText("1–50 of 51 rows")).not.toBeNull()
  expect(screen.getByRole("button", { name: "Apply 1 update" })).not.toBeNull()

  await user.click(screen.getByRole("button", { name: "Next" }))
  expect(screen.getByText("51–51 of 51 rows")).not.toBeNull()
  expect(screen.getByText(/ → NEW-REF$/)).not.toBeNull()

  await user.click(screen.getByRole("checkbox", { name: "Show issues only" }))
  expect(screen.queryByRole("navigation", { name: "CSV preview pages" })).toBeNull()
  expect(screen.getAllByText("Order not found.")).toHaveLength(50)
  expect(screen.getByText("1 ready · 50 need attention · 0 unchanged")).not.toBeNull()
})

it("preserves the page on save and resets it when searching", async () => {
  const user = userEvent.setup()
  const orders = Array.from({ length: 16 }, (_, index) => ({
    ...initialOrders[0],
    id: `PAGE-ORDER-${index + 1}`,
  }))
  render(
    <OrdersWorkbench
      initialOrders={orders}
      api={{
        updateReference: vi.fn(async (id, reference) => ({ ...orders[15], id, reference })),
        updateStatus: vi.fn(),
      }}
    />,
  )

  expect(screen.getByText("1–15 of 16 orders")).not.toBeNull()
  await user.click(screen.getByRole("button", { name: "Next" }))
  expect(screen.getByText("16–16 of 16 orders")).not.toBeNull()
  await user.click(screen.getByRole("button", { name: /Edit reference for PAGE-ORDER-16/ }))
  const reference = screen.getByRole("textbox", { name: "Reference for PAGE-ORDER-16" })
  await user.clear(reference)
  await user.type(reference, "NEW-REF{Enter}")
  expect(await screen.findByRole("button", { name: "Edit reference for PAGE-ORDER-16: NEW-REF" })).not.toBeNull()
  expect(screen.getByText("16–16 of 16 orders")).not.toBeNull()

  await user.click(screen.getByRole("checkbox", { name: "Select all visible orders" }))
  expect(screen.getByText("1 selected")).not.toBeNull()

  await user.type(screen.getByRole("textbox", { name: "Search orders" }), "PAGE-ORDER-16")
  expect(await screen.findByText("PAGE-ORDER-16")).not.toBeNull()
  expect(screen.queryByRole("navigation", { name: "Orders pages" })).toBeNull()
  expect(screen.queryByText("1 selected")).toBeNull()
})

it("identifies unsupported and duplicate CSV headers", () => {
  expect(() => previewImport("id,reference,customer", initialOrders))
    .toThrow("Unsupported column “customer”.")
  expect(() => previewImport("id,reference,ID", initialOrders))
    .toThrow("Duplicate column “id”.")
})

it("reads escaped quotes, quoted line breaks, and a trailing blank field", () => {
  const [order] = initialOrders
  const csv = `id,reference,status\r\n${order.id},"PO ""North""\nAnnex",`
  expect(previewImport(csv, initialOrders)).toMatchObject([
    { line: 2, id: order.id, reference: 'PO "North"\nAnnex' },
  ])
  expect(() => previewImport(`id,reference\n${order.id},"unterminated`, initialOrders))
    .toThrow("Malformed CSV on line 2.")
})

it("sorts all matching orders before pagination and keeps focus on the header", async () => {
  const user = userEvent.setup()
  const orders = [100, 200, 300].map((totalCents, index) => ({
    ...initialOrders[index],
    totalCents,
  }))
  render(
    <OrdersWorkbench
      initialOrders={orders}
      initialPageSize={1}
      initialSorting={[]}
      api={{ updateReference: vi.fn(), updateStatus: vi.fn() }}
    />,
  )

  expect(screen.getByText(orders[0].id)).not.toBeNull()
  await user.click(screen.getByRole("button", { name: "Next" }))

  const total = screen.getByRole("button", { name: "Total" })
  total.focus()
  await user.keyboard("{Enter}")

  expect(screen.getByText("1–1 of 3 orders")).not.toBeNull()
  expect(screen.getByText(orders[2].id)).not.toBeNull()
  expect(total.closest("th")?.getAttribute("aria-sort")).toBe("descending")
  expect(document.activeElement).toBe(total)

  await user.keyboard("{Enter}")
  expect(screen.getByText(orders[0].id)).not.toBeNull()
  expect(total.closest("th")?.getAttribute("aria-sort")).toBe("ascending")
})

it("shares sort state with the mobile control and falls back from a zero page size", async () => {
  const user = userEvent.setup()
  render(
    <OrdersWorkbench
      initialOrders={initialOrders}
      initialPageSize={0}
      api={{ updateReference: vi.fn(), updateStatus: vi.fn() }}
    />,
  )

  expect(screen.getByText("1–15 of 200 orders")).not.toBeNull()
  const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: "Sort by" })
  expect(sort.value).toBe("createdAt:true")
  await user.selectOptions(sort, "totalCents:true")
  const total = screen.getByRole("button", { name: "Total" })
  expect(total.closest("th")?.getAttribute("aria-sort")).toBe("descending")

  await user.click(total)
  expect(sort.value).toBe("totalCents:false")
})
