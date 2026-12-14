import { useEffect, useState } from "react"
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table"
import { orderColumns } from "@/components/orders-workbench/order-columns"
import { defaultOrdersPageSize, isOrderSortColumn, orderSortRules, orderStatuses, type OrderStatus } from "@/components/orders-workbench/order"
import { OrderPagination, OrderTableHeader } from "@/components/orders-workbench/order-table-controls"
import { initialOrdersQuery, type OrdersPage, type OrdersQuery } from "./orders-query"

const searchDelayMs = 250
const columns = orderColumns.filter((column) => column.id !== "select")
const emptyPage: OrdersPage = { rows: [], total: 0, page: 0 }

interface OrdersResponse {
  query: OrdersQuery
  page: OrdersPage
}

export function ServerOrdersExample() {
  const [query, setQuery] = useState(initialOrdersQuery)
  const [searchInput, setSearchInput] = useState(query.search)
  const search = searchInput.trim()
  const [response, setResponse] = useState<OrdersResponse>()
  const [failedQuery, setFailedQuery] = useState<OrdersQuery>()
  const failed = failedQuery === query
  const loading = response?.query !== query && !failed
  const controlsPending = loading || failed || search !== query.search

  useEffect(() => {
    if (search === query.search) return
    const timer = window.setTimeout(() => {
      setQuery((current) => ({ ...current, search, page: 0 }))
    }, searchDelayMs)
    return () => window.clearTimeout(timer)
  }, [query.search, search])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({
      search: query.search,
      status: query.status,
      sortBy: query.sortBy,
      direction: query.direction,
      page: String(query.page),
    })

    async function load() {
      try {
        const result = await fetch(`/api/demo/orders?${params}`, { signal: controller.signal })
        if (!result.ok) throw new Error("Could not load orders.")
        const page: OrdersPage = await result.json()
        if (!controller.signal.aborted) setResponse({ page, query })
      } catch {
        if (!controller.signal.aborted) setFailedQuery(query)
      }
    }

    void load()
    return () => controller.abort()
  }, [query])

  const { rows, total, page } = response?.page ?? emptyPage
  const applied = response?.query
  const table = useReactTable({
    data: rows,
    columns,
    rowCount: total,
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    getRowId: (order) => order.id,
    getCoreRowModel: getCoreRowModel(),
    state: { pagination: { pageIndex: page, pageSize: defaultOrdersPageSize } },
  })

  function changeQuery(changes: Partial<OrdersQuery>) {
    setQuery((current) => ({ ...current, search, page: 0, ...changes }))
  }

  return (
    <section aria-label="Server orders" className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <Input
          aria-label="Search orders"
          placeholder="Search orders…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          className="w-full sm:w-60"
        />
        <select
          aria-label="Filter by status"
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          value={query.status}
          onChange={(event) => changeQuery({ status: event.currentTarget.value as OrderStatus | "" })}
        >
          <option value="">All statuses</option>
          {orderStatuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <span role="status" className="text-sm text-muted-foreground">
          {loading ? (response ? "Updating orders…" : "Loading orders…") : ""}
        </span>
      </div>
      {failed && (
        <div className="flex items-center gap-3 px-4 pb-4">
          <p role="alert" className="text-sm text-destructive">Could not load orders.</p>
          <Button variant="outline" size="sm" onClick={() => changeQuery({ page: search === query.search ? query.page : 0 })}>Retry</Button>
        </div>
      )}
      <Table className="min-w-[42rem]">
        <TableHeader className="bg-secondary/65">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const { id } = header.column
                const direction = applied?.sortBy === id ? applied.direction : undefined

                return (
                  <OrderTableHeader
                    key={header.id}
                    columnId={id}
                    direction={direction}
                    onSort={isOrderSortColumn(id) ? () => changeQuery({
                      sortBy: id,
                      direction: query.sortBy === id
                        ? (query.direction === "asc" ? "desc" : "asc")
                        : (orderSortRules[id].descFirst ? "desc" : "asc"),
                    }) : undefined}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </OrderTableHeader>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
              ))}
            </TableRow>
          ))}
          {!rows.length && !loading && !failed && (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                No orders match your filters.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {total > 0 && (
        <OrderPagination
          start={page * defaultOrdersPageSize + 1}
          end={page * defaultOrdersPageSize + rows.length}
          total={total}
          previous={!controlsPending && table.getCanPreviousPage() ? () => changeQuery({ page: page - 1 }) : undefined}
          next={!controlsPending && table.getCanNextPage() ? () => changeQuery({ page: page + 1 }) : undefined}
        />
      )}
    </section>
  )
}
