// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { initialOrders } from "./mock-orders"
import { queryOrders, readOrdersQuery } from "./orders-query"
import { ServerOrdersExample } from "./server-orders-example"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it("debounces typing but applies the current search immediately with a sort", async () => {
  vi.useFakeTimers()
  const fetchOrders = vi.fn(async (url: string) => {
    const { searchParams } = new URL(url, "http://localhost")
    return { ok: true, json: async () => queryOrders(initialOrders, readOrdersQuery(searchParams)) }
  })
  vi.stubGlobal("fetch", fetchOrders)

  await act(async () => { render(<ServerOrdersExample />) })
  const search = screen.getByRole("textbox", { name: "Search orders" })
  fireEvent.change(search, { target: { value: "fie" } })
  fireEvent.change(search, { target: { value: "fieldwork" } })
  expect(fetchOrders).toHaveBeenCalledTimes(1)

  await act(async () => { await vi.runOnlyPendingTimersAsync() })
  expect(fetchOrders).toHaveBeenCalledTimes(2)
  expect(fetchOrders.mock.lastCall?.[0]).toContain("search=fieldwork")

  fireEvent.change(search, { target: { value: "juniper" } })
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Total" })) })
  expect(fetchOrders).toHaveBeenCalledTimes(3)
  expect(fetchOrders.mock.lastCall?.[0]).toContain("search=juniper&status=&sortBy=totalCents&direction=desc&page=0")

  await act(async () => { await vi.runOnlyPendingTimersAsync() })
  expect(fetchOrders).toHaveBeenCalledTimes(3)
})
