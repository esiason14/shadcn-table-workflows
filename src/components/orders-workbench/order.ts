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
