import type { OrderAuditEntry } from "@/components/order-audit-history/order-audit-history"
import {
  orderStatuses,
  type Order,
  type OrdersApi,
  type StatusUpdateResult,
} from "../components/orders-workbench/order.ts"

const sampleOrders: Order[] = [
  {
    id: "ORD-1048",
    customer: "Fieldwork Studio",
    email: "orders@fieldwork.example",
    reference: "PO-4810",
    createdAt: "2026-12-11",
    totalCents: 124000,
    status: "New",
  },
  {
    id: "ORD-1047",
    customer: "Juniper Goods",
    email: "buying@juniper.example",
    reference: "PO-4806",
    createdAt: "2026-12-11",
    totalCents: 86500,
    status: "New",
  },
  {
    id: "ORD-1046",
    customer: "Northline Supply",
    email: "orders@northline.example",
    reference: "PO-4804",
    createdAt: "2026-12-10",
    totalCents: 218400,
    status: "Processing",
  },
  {
    id: "ORD-1045",
    customer: "Common Ground",
    email: "hello@commonground.example",
    reference: "PO-4799",
    createdAt: "2026-12-10",
    totalCents: 42500,
    status: "Shipped",
  },
  {
    id: "ORD-1044",
    customer: "Harbor & Pine",
    email: "orders@harborpine.example",
    reference: "PO-4792",
    createdAt: "2026-12-09",
    totalCents: 68400,
    status: "Processing",
  },
  {
    id: "ORD-1043",
    customer: "Oakwell Trading",
    email: "purchasing@oakwell.example",
    reference: "PO-4785",
    createdAt: "2026-12-09",
    totalCents: 143600,
    status: "Shipped",
  },
  {
    id: "ORD-1042",
    customer: "Beacon House",
    email: "orders@beaconhouse.example",
    reference: "PO-4782",
    createdAt: "2026-12-08",
    totalCents: 35600,
    status: "Cancelled",
  },
  {
    id: "ORD-1041",
    customer: "Ember Workshop",
    email: "hello@ember.example",
    reference: "PO-4774",
    createdAt: "2026-12-08",
    totalCents: 197500,
    status: "Shipped",
  },
]

const demoOrderCount = 200
const additionalOrders = Array.from(
  { length: demoOrderCount - sampleOrders.length },
  (_, index): Order => {
    const { customer, email } = sampleOrders[index % sampleOrders.length]
    const day = new Date(Date.UTC(2026, 11, 7 - Math.floor(index / 4)))

    return {
      id: `ORD-${1040 - index}`,
      customer,
      email,
      reference: `PO-${4773 - index}`,
      createdAt: day.toISOString().slice(0, 10),
      totalCents: 18000 + ((index * 13700) % 275000),
      status: orderStatuses[Math.floor(index / 3) % orderStatuses.length],
    }
  },
)

export const initialOrders = [...sampleOrders, ...additionalOrders]

export const demoFailureId = "ORD-1047"

export function createMockOrdersApi(orders: Order[]) {
  const storedOrders = new Map(orders.map((order) => [order.id, order]))
  const history = new Map<string, OrderAuditEntry[]>()
  let nextEntryId = 1
  let failNextUpdate = true
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 400))

  function recordChange(
    orderId: string,
    change: Pick<OrderAuditEntry, "field" | "before" | "after" | "source">,
  ) {
    if (change.before === change.after) return

    const entry: OrderAuditEntry = {
      ...change,
      id: String(nextEntryId++),
      occurredAt: new Date().toISOString(),
      actor: "Demo operator",
    }
    history.set(orderId, [entry, ...(history.get(orderId) ?? [])])
  }

  return {
    retryUnconfirmedStatusUpdates: true,

    async loadHistory(id, signal) {
      await wait()
      signal.throwIfAborted()
      if (!storedOrders.has(id)) throw new Error("Order not found.")
      return history.get(id) ?? []
    },

    async updateReference(id, reference, options?: Parameters<OrdersApi["updateReference"]>[2]) {
      await wait()
      const order = storedOrders.get(id)
      if (!order) throw new Error("Order not found.")

      const updated = { ...order, reference }
      storedOrders.set(id, updated)
      recordChange(id, {
        field: "Reference",
        before: order.reference,
        after: reference,
        source: options?.source === "import" ? "CSV import" : "Inline edit",
      })
      return updated
    },

    async updateStatus(ids, status, options?: Parameters<OrdersApi["updateStatus"]>[2]) {
      await wait()
      const result: StatusUpdateResult = { updated: [], failed: [] }

      for (const id of ids) {
        const order = storedOrders.get(id)
        if (!order) {
          result.failed.push({ id, reason: "Order not found." })
          continue
        }

        // Fail once so the retry path is reproducible after a reload.
        if (id === demoFailureId && failNextUpdate) {
          failNextUpdate = false
          result.failed.push({ id, reason: "Temporary sync issue. Try again." })
          continue
        }

        const updated = { ...order, status }
        storedOrders.set(id, updated)
        recordChange(id, {
          field: "Status",
          before: order.status,
          after: status,
          source: options && "source" in options ? "CSV import"
            : options?.retry ? "Bulk retry" : "Bulk update",
        })
        result.updated.push(updated)
      }

      return result
    },
  } satisfies OrdersApi
}
