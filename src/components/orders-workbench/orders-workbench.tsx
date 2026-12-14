"use client"

import { useEffect, useMemo, useState } from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnFiltersState,
  type RowSelectionState,
} from "@tanstack/react-table"
import { ArrowRight, Search, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { OrderAuditHistory } from "../order-audit-history/order-audit-history"
import {
  defaultOrderSort,
  defaultOrdersPageSize,
  orderStatuses,
  searchableOrderColumns,
  type OrderSortColumn,
  type Order,
  type OrdersApi,
  type OrderStatus,
} from "./order"
import { BulkUpdateResult, type BulkUpdateFailure } from "./bulk-update-result"
import { OrderImportPanel } from "./order-import-panel"
import { orderColumns } from "./order-columns"
import { OrderPagination, OrderTableHeader } from "./order-table-controls"

const orderSortLabels = {
  id: ["Order · low to high", "Order · high to low"],
  customer: ["Customer · A to Z", "Customer · Z to A"],
  status: ["Status · new first", "Status · cancelled first"],
  createdAt: ["Placed · oldest first", "Placed · newest first"],
  totalCents: ["Total · low to high", "Total · high to low"],
} as const satisfies Record<OrderSortColumn, readonly [string, string]>

type InitialOrderSort = { id: OrderSortColumn; desc: boolean }
const mobileSortOptions = Object.entries(orderSortLabels).flatMap(([id, labels]) =>
  labels.map((label, index) => ({ label, id, desc: index === 1 })),
)

interface OrdersWorkbenchProps {
  initialOrders: Order[]
  api: OrdersApi
  importSampleUrl?: string
  initialSorting?: readonly [] | readonly [InitialOrderSort]
  initialPageSize?: number
}

export function OrdersWorkbench({
  initialOrders,
  api,
  importSampleUrl,
  initialSorting = [defaultOrderSort],
  initialPageSize = defaultOrdersPageSize,
}: OrdersWorkbenchProps) {
  const [orders, setOrders] = useState(initialOrders)
  const [auditOrder, setAuditOrder] = useState<Order | null>(null)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("")
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [bulkStatus, setBulkStatus] = useState<OrderStatus | "">("")
  const [saving, setSaving] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const editingDisabled = saving || importOpen
  const [notice, setNotice] = useState("")
  const [failure, setFailure] = useState<BulkUpdateFailure | null>(null)

  function mergeOrders(updated: Order[]) {
    const byId = new Map(updated.map((order) => [order.id, order]))
    setOrders((current) => current.map((order) => byId.get(order.id) ?? order))
  }

  async function saveReference(id: string, reference: string) {
    setSaving(true)
    try {
      mergeOrders([await api.updateReference(id, reference)])
    } finally {
      setSaving(false)
    }
  }

  async function applyStatus(
    ids: string[],
    status: OrderStatus,
    options?: { retry: true },
  ) {
    setSaving(true)
    setNotice("")
    try {
      const { updated, failed } = options
        ? await api.updateStatus(ids, status, options)
        : await api.updateStatus(ids, status)
      mergeOrders(updated)
      setFailure(
        failed.length ? { kind: "partial", status, rows: failed } : null,
      )
      setNotice(
        updated.length
          ? `${updated.length} ${updated.length === 1 ? "order" : "orders"} updated to ${status}.`
          : "",
      )
    } catch {
      setFailure({ kind: "unconfirmed", status, ids })
    } finally {
      setRowSelection({})
      setBulkStatus("")
      setSaving(false)
    }
  }

  const columnFilters = useMemo<ColumnFiltersState>(
    () => (statusFilter ? [{ id: "status", value: statusFilter }] : []),
    [statusFilter],
  )

  const table = useReactTable({
    data: orders,
    columns: orderColumns,
    initialState: {
      pagination: {
        pageSize: Number.isSafeInteger(initialPageSize) && initialPageSize > 0
          ? initialPageSize
          : defaultOrdersPageSize,
      },
      sorting: [...initialSorting],
    },
    enableMultiSort: false,
    enableSortingRemoval: false,
    autoResetPageIndex: false,
    meta: {
      ordersWorkbench: {
        saving: editingDisabled,
        saveReference,
        openHistory: api.loadHistory ? setAuditOrder : undefined,
      },
    },
    state: {
      globalFilter: search.trim(),
      columnFilters,
      rowSelection,
    },
    getRowId: (order) => order.id,
    getColumnCanGlobalFilter: (column) =>
      searchableOrderColumns.some((id) => id === column.id),
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const [sort] = table.getState().sorting
  const mobileSortValue = sort ? `${sort.id}:${sort.desc}` : ""
  const rows = table.getRowModel().rows
  const matchingCount = table.getPrePaginationRowModel().rows.length
  const { pageIndex, pageSize } = table.getState().pagination
  const lastPage = Math.max(0, table.getPageCount() - 1)
  useEffect(() => {
    if (pageIndex > lastPage) table.setPageIndex(lastPage)
  }, [lastPage, pageIndex, table])

  const pageStart = pageIndex * pageSize
  const selectedIds = table
    .getFilteredSelectedRowModel()
    .rows.map((row) => row.id)

  return (
    <section
      aria-label="Orders workbench"
      className="overflow-hidden rounded-xl border border-border bg-background shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-3 px-3 py-3.5 sm:px-5">
        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search orders"
            placeholder="Search orders…"
            className="pl-9"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              table.resetPageIndex()
              setRowSelection({})
            }}
          />
        </div>
        <div
          role="group"
          aria-label="Filter by status"
          className="flex flex-wrap gap-1"
        >
          {(["", ...orderStatuses] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? "default" : "outline"}
              aria-pressed={statusFilter === status}
              onClick={() => {
                setStatusFilter(status)
                table.resetPageIndex()
                setRowSelection({})
              }}
            >
              {status || "All statuses"}
            </Button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs font-medium md:hidden">
          <span className="text-muted-foreground">Sort by</span>
          <select
            className="h-8 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-2 focus-visible:outline-ring"
            value={mobileSortValue}
            onChange={(event) => {
              const value = event.currentTarget.value
              const option = mobileSortOptions.find(({ id, desc }) => `${id}:${desc}` === value)
              if (!option) return
              table.setSorting([{ id: option.id, desc: option.desc }])
              table.resetPageIndex()
            }}
          >
            <option value="" disabled>Order provided</option>
            {mobileSortOptions.map(({ id, desc, label }) => (
              <option key={`${id}:${desc}`} value={`${id}:${desc}`}>{label}</option>
            ))}
          </select>
        </label>
        <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
          {matchingCount === orders.length
            ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
            : `${matchingCount} of ${orders.length} orders`}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={editingDisabled}
          aria-expanded={importOpen}
          onClick={() => setImportOpen(true)}
        >
          <Upload aria-hidden /> Import CSV
        </Button>
      </div>
      {importOpen && (
        <OrderImportPanel
          orders={orders}
          api={api}
          sampleUrl={importSampleUrl}
          mergeOrders={mergeOrders}
          onClose={() => setImportOpen(false)}
        />
      )}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-secondary px-3 py-3 sm:px-5">
          <span className="mr-auto text-sm font-medium">
            {selectedIds.length} selected
          </span>
          <div
            role="group"
            aria-label="New status for selected orders"
            className="flex flex-wrap gap-1"
          >
            {orderStatuses.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={bulkStatus === status ? "default" : "outline"}
                aria-pressed={bulkStatus === status}
                disabled={editingDisabled}
                onClick={() => setBulkStatus(status)}
              >
                {status}
              </Button>
            ))}
          </div>
          <Button
            disabled={!bulkStatus || editingDisabled || !!failure}
            onClick={() =>
              bulkStatus && void applyStatus(selectedIds, bulkStatus)
            }
          >
            {saving ? "Saving…" : "Apply status"} <ArrowRight aria-hidden />
          </Button>
        </div>
      )}
      <BulkUpdateResult
        notice={notice}
        failure={failure}
        saving={editingDisabled}
        onRetry={
          failure &&
          (failure.kind === "partial" || api.retryUnconfirmedStatusUpdates)
            ? () => {
                const ids =
                  failure.kind === "partial"
                    ? failure.rows.map(({ id }) => id)
                    : failure.ids
                void applyStatus(ids, failure.status, { retry: true })
              }
            : undefined
        }
        onDismiss={() => setFailure(null)}
      />
      <Table className="min-w-[27rem] sm:min-w-[35rem] whitespace-nowrap [&_td]:px-3 [&_th]:px-3 [&_td:first-child]:w-10 [&_[data-column=totalCents]]:hidden sm:[&_[data-column=totalCents]]:table-cell [&_[data-column=createdAt]]:hidden md:[&_[data-column=createdAt]]:table-cell lg:[&_td]:px-5 lg:[&_th]:px-5">
        <TableHeader className="border-t border-border bg-secondary/65">
          {table.getHeaderGroups().map((group) => (
            <TableRow
              key={group.id}
              className="border-border hover:bg-transparent"
            >
              {group.headers.map((header) => {
                const { column } = header
                return (
                  <OrderTableHeader
                    key={header.id}
                    columnId={column.id}
                    direction={column.getIsSorted() || undefined}
                    onSort={column.getCanSort() ? () => {
                      column.toggleSorting()
                      table.resetPageIndex()
                    } : undefined}
                  >
                    {flexRender(column.columnDef.header, header.getContext())}
                  </OrderTableHeader>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              data-state={row.getIsSelected() ? "selected" : undefined}
              className="border-border/70"
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  data-column={cell.column.id}
                  className="h-12 py-2"
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell
                colSpan={orderColumns.length}
                className="h-32 text-center text-muted-foreground"
              >
                {orders.length
                  ? "No orders match your filters."
                  : "No orders yet."}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {table.getPageCount() > 1 && (
        <OrderPagination
          start={pageStart + 1}
          end={pageStart + rows.length}
          total={matchingCount}
          previous={table.getCanPreviousPage() ? table.previousPage : undefined}
          next={table.getCanNextPage() ? table.nextPage : undefined}
        />
      )}
      {auditOrder && api.loadHistory && (
        <OrderAuditHistory
          key={auditOrder.id}
          orderId={auditOrder.id}
          customer={auditOrder.customer}
          loadHistory={api.loadHistory}
          onClose={() => setAuditOrder(null)}
        />
      )}
    </section>
  )
}
