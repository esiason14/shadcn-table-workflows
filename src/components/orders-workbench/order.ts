import type { LoadOrderAudit } from "../order-audit-history/order-audit-history"

export const maxOrderReferenceLength = 30

export const orderStatuses = [
  "New",
  "Processing",
  "Shipped",
  "Cancelled",
] as const

export type OrderStatus = (typeof orderStatuses)[number]

export interface Order {
  id: string
  customer: string
  email: string
  reference: string
  createdAt: string
  totalCents: number
  status: OrderStatus
}

const orderCollator = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" })

export const orderSortRules = {
  id: { descFirst: false, compare: (a: Order, b: Order) => orderCollator.compare(a.id, b.id) },
  customer: { descFirst: false, compare: (a: Order, b: Order) => orderCollator.compare(a.customer, b.customer) },
  status: {
    descFirst: false,
    compare: (a: Order, b: Order) => orderStatuses.indexOf(a.status) - orderStatuses.indexOf(b.status),
  },
  createdAt: {
    descFirst: true,
    compare: (a: Order, b: Order) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  },
  totalCents: { descFirst: true, compare: (a: Order, b: Order) => a.totalCents - b.totalCents },
}

export type OrderSortColumn = keyof typeof orderSortRules

export function isOrderSortColumn(value: string | null): value is OrderSortColumn {
  return value !== null && Object.hasOwn(orderSortRules, value)
}

export const searchableOrderColumns = ["id", "customer", "reference"] as const

export const defaultOrderSort = { id: "createdAt", desc: true } as const
export const defaultOrdersPageSize = 15

export interface StatusUpdateResult {
  updated: Order[]
  failed: { id: string; reason: string }[]
}

export interface OrdersApi {
  // Enable only if repeating the same status update is safe after a lost response.
  retryUnconfirmedStatusUpdates?: boolean
  updateReference(id: string, reference: string, options?: { source: "import" }): Promise<Order>
  updateStatus(
    ids: string[],
    status: OrderStatus,
    options?: { retry: true } | { source: "import" },
  ): Promise<StatusUpdateResult>
  loadHistory?: LoadOrderAudit
}
