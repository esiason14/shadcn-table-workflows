import type { ColumnDef, RowData } from "@tanstack/react-table"
import { History } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { orderStatuses, type Order } from "./order"
import { ReferenceCell } from "./reference-cell"
import "./order-status.css"

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})
function formatOrderTotal(totalCents: number) {
  return currency.format(totalCents / 100)
}

const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})

declare module "@tanstack/react-table" {
  interface TableMeta<TData extends RowData> {
    ordersWorkbench?: {
      saving: boolean
      openHistory?: (order: Order) => void
      saveReference: (id: string, reference: string) => Promise<void>
    }
  }
}

// Stable cell components keep the inline editor mounted while a save is pending.
export const orderColumns: ColumnDef<Order>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all visible orders"
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        disabled={
          table.options.meta?.ordersWorkbench?.saving ||
          !table.getRowModel().rows.length
        }
        onCheckedChange={(checked) =>
          table.toggleAllPageRowsSelected(checked === true)
        }
      />
    ),
    cell: ({ row, table }) => (
      <Checkbox
        aria-label={`Select order ${row.original.id}`}
        checked={row.getIsSelected()}
        disabled={table.options.meta?.ordersWorkbench?.saving}
        onCheckedChange={(checked) => row.toggleSelected(checked === true)}
      />
    ),
  },
  {
    accessorKey: "id",
    header: "Order",
    sortingFn: "alphanumeric",
    sortDescFirst: false,
    cell: ({ row, table }) => {
      const order = row.original
      const openHistory = table.options.meta?.ordersWorkbench?.openHistory

      return (
        <div className="flex items-center gap-1 whitespace-nowrap tabular-nums">
          <div>
            <div className="font-semibold">{order.id}</div>
            <div className="mt-0.5 text-xs text-muted-foreground sm:hidden">
              {formatOrderTotal(order.totalCents)}
            </div>
          </div>
          {openHistory && (
            <button
              type="button"
              aria-label={`View audit history for ${order.id}`}
              title="View audit history"
              onClick={() => openHistory(order)}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <History className="size-4" aria-hidden />
            </button>
          )}
        </div>
      )
    },
  },
  {
    accessorKey: "customer",
    header: "Customer",
    sortDescFirst: false,
    cell: ({ row }) => (
      <>
        <div className="font-medium">{row.original.customer}</div>
        <div className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
          {row.original.email}
        </div>
      </>
    ),
  },
  {
    accessorKey: "status",
    filterFn: "equalsString",
    header: "Status",
    sortDescFirst: false,
    sortingFn: (a, b) =>
      orderStatuses.indexOf(a.original.status) - orderStatuses.indexOf(b.original.status),
    cell: ({ row }) => (
      <span
        data-order-status={row.original.status}
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs leading-5 font-medium whitespace-nowrap"
      >
        <span aria-hidden className="size-1.5 rounded-full bg-current" />
        {row.original.status}
      </span>
    ),
  },
  {
    accessorKey: "reference",
    header: "Reference",
    enableSorting: false,
    cell: ({ row, table }) => {
      const workbench = table.options.meta?.ordersWorkbench
      if (!workbench) return row.original.reference

      return (
        <ReferenceCell
          orderId={row.original.id}
          reference={row.original.reference}
          disabled={workbench.saving}
          save={(reference) =>
            workbench.saveReference(row.original.id, reference)
          }
        />
      )
    },
  },
  {
    accessorKey: "createdAt",
    header: "Placed",
    sortDescFirst: true,
    sortingFn: (a, b) =>
      Date.parse(a.original.createdAt) - Date.parse(b.original.createdAt),
    cell: ({ row }) => (
      <time
        dateTime={row.original.createdAt}
        className="whitespace-nowrap text-muted-foreground"
      >
        {date.format(new Date(row.original.createdAt))}
      </time>
    ),
  },
  {
    accessorKey: "totalCents",
    header: "Total",
    sortDescFirst: true,
    cell: ({ row }) => (
      <div className="text-right font-medium tabular-nums">
        {formatOrderTotal(row.original.totalCents)}
      </div>
    ),
  },
]
