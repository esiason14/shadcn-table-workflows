# Table Workflows for shadcn

A working orders table built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, and TanStack Table v8. Filter orders, edit a reference inline, and update the status of selected orders in one request.

[Try the live demo](https://esiason14.github.io/shadcn-table-workflows/)

## Quick start

From an existing Vite + shadcn project, install the workbench:

```sh
npx shadcn@latest add esiason14/shadcn-table-workflows/orders-workbench
```

Replace `src/App.tsx` with this example, then run `npm run dev`. You can edit a reference, filter the table, and select both rows to change their status. The adapter stores changes in memory, so refreshing restores the sample orders.

```tsx
import { OrdersWorkbench } from "@/components/orders-workbench/orders-workbench"
import type { Order, OrdersApi } from "@/components/orders-workbench/order"

const initialOrders: Order[] = [
  {
    id: "ORD-101",
    customer: "Fieldwork Studio",
    email: "orders@fieldwork.example",
    reference: "PO-101",
    createdAt: "2026-12-11",
    totalCents: 12400,
    status: "New",
  },
  {
    id: "ORD-102",
    customer: "Juniper Goods",
    email: "buying@juniper.example",
    reference: "PO-102",
    createdAt: "2026-12-12",
    totalCents: 8650,
    status: "Processing",
  },
]

const orders = new Map(initialOrders.map((order) => [order.id, order]))

const api: OrdersApi = {
  async updateReference(id, reference) {
    const order = orders.get(id)
    if (!order) throw new Error("Order not found.")

    const saved = { ...order, reference }
    orders.set(id, saved)
    return saved
  },

  async updateStatus(ids, status) {
    const updated: Order[] = []
    const failed: { id: string; reason: string }[] = []

    for (const id of ids) {
      const order = orders.get(id)
      if (!order) {
        failed.push({ id, reason: "Order not found." })
        continue
      }

      const saved = { ...order, status }
      orders.set(id, saved)
      updated.push(saved)
    }

    return { updated, failed }
  },
}

export default function App() {
  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-8">
      <OrdersWorkbench initialOrders={initialOrders} api={api} />
    </main>
  )
}
```

To connect a backend, replace the adapter methods. `updateReference` returns the saved order. `updateStatus` returns updated orders and failed IDs with reasons. A confirmed partial failure retries only the IDs returned in `failed`. Set `retryUnconfirmedStatusUpdates` to `true` only if repeating the same request is safe, including any side effects.

## Run locally

Use Node.js 20.19 or Node.js 22.12 and newer.

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

Click a reference and press Enter to save or Escape to cancel. To see a partial failure, select **ORD-1047** and another order, choose a status, and click **Apply status**. ORD-1047 fails on its first attempt. **Retry failed orders** sends only the failed IDs. Reload to reset the demo.

## Theming

The workbench inherits your shadcn colors for surfaces, borders, text, and actions. Status badges come with light and dark palettes. To rebrand them, set `--order-new-background` and `--order-new-foreground` on a parent element. Use the same pattern for `processing`, `shipped`, and `cancelled`. Set dark overrides inside your app’s dark theme selector.

The demo starts in your system theme. Use the header button to preview the other theme.

## Order audit history

In the demo, edit an order reference or apply a bulk status update, then click the history icon beside the order ID. Entries show the actor, time, and before and after values. A successful retry appears as **Bulk retry**. Failed requests and unchanged values add no entries. Demo history resets on reload.

For your own workbench, supply `api.loadHistory(orderId, signal)` to show the row history buttons. Return entries newest first. Record the audit entry alongside the successful write in your backend and use the authenticated actor and server time.

To install only the drawer:

```sh
npx shadcn@latest add esiason14/shadcn-table-workflows/order-audit-history
```

Render `OrderAuditHistory` when the drawer should open. Pass the order ID, a `loadHistory` function, and an `onClose` callback that unmounts it.

## CSV import

Click **Import CSV** and download the sample to try the workflow. Upload a CSV with an `id` column and at least one of `reference` or `status`. Blank values leave the corresponding field unchanged. Preview the changes, then apply the valid rows. Unknown IDs, duplicate IDs, invalid statuses, and unchanged rows are skipped.

The workbench uses the existing adapter methods for each order. When both fields change, it saves the reference first and reports any partial save in the results. The sample includes an invalid status and uses ORD-1047 to demonstrate a status save failure on the first attempt after a reload. Imports support up to 100 rows per file.

## Table sorting and page size

Orders start with the newest **Placed** date first, with 15 orders per page. Set
`initialSorting` to choose a starting column and direction, or pass an empty
array to start in the order supplied by `initialOrders`. Set `initialPageSize`
to a positive integer to change the number of rows per page. Invalid page sizes
use the default of 15. On smaller screens, **Sort by** includes columns that
aren’t visible in the table.

```tsx
<OrdersWorkbench
  initialOrders={orders}
  api={ordersApi}
  initialSorting={[{ id: "totalCents", desc: true }]}
  initialPageSize={25}
/>
```

The sortable column IDs are `id`, `customer`, `status`, `createdAt`, and
`totalCents`. The table filters and sorts the loaded orders before paging them.

## Server-side table example

Run `npm run dev` and choose **Try server-side orders**. The example sends search,
status, sort direction, and page in one request to a local Vite endpoint. The
endpoint filters and sorts the full demo dataset before returning the requested
page and matching count. It uses order ID to break ties across pages.

The example keeps the existing page visible while the next request is pending,
cancels requests for superseded queries, and offers a retry if a request fails.
It is read-only and runs in the development server. The published static demo
continues to use the editable client-side workbench.

`GET /api/demo/orders?search=juniper&status=Shipped&sortBy=totalCents&direction=desc&page=0`

```ts
type OrdersPage = {
  rows: Order[] // Up to 15 orders for this page
  total: number // Orders matching the search and status
  page: number // Zero-based page returned, clamped to the available range
}
```

Search waits briefly for typing to pause. Sort, status, and page changes request
results immediately. Switching examples preserves edits and table state in the
client-side workbench until the page reloads.
