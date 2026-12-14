import type {
  Order,
  OrdersApi,
  StatusUpdateResult,
} from "@/components/orders-workbench/order"

export const initialOrders: Order[] = [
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

export const demoFailureId = "ORD-1047"

export function createMockOrdersApi(orders: Order[]): OrdersApi {
  const storedOrders = new Map(orders.map((order) => [order.id, order]))
  let failNextUpdate = true
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 400))

  return {
    retryUnconfirmedStatusUpdates: true,

    async updateReference(id, reference) {
      await wait()
      const order = storedOrders.get(id)
      if (!order) throw new Error("Order not found.")

      const updated = { ...order, reference }
      storedOrders.set(id, updated)
      return updated
    },

    async updateStatus(ids, status) {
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
        result.updated.push(updated)
      }

      return result
    },
  }
}
