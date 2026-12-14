import type { ReactNode } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TableHead } from "@/components/ui/table"

interface OrderTableHeaderProps {
  columnId: string
  children: ReactNode
  direction?: "asc" | "desc"
  onSort?: () => void
}

export function OrderTableHeader({ columnId, children, direction, onSort }: OrderTableHeaderProps) {
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown

  return (
    <TableHead
      scope="col"
      data-column={columnId}
      aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}
      className="h-9 text-xs font-semibold text-muted-foreground"
    >
      {onSort ? (
        <button
          type="button"
          data-sorted={direction}
          className="group flex h-9 w-full items-center gap-1.5 rounded-sm text-left hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[sorted]:text-foreground"
          onClick={onSort}
        >
          {columnId === "totalCents" && <span className="flex-1" />}
          {children}
          <Icon
            aria-hidden
            className="size-3.5 shrink-0 opacity-40 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[sorted]:opacity-100"
          />
        </button>
      ) : children}
    </TableHead>
  )
}

interface OrderPaginationProps {
  start: number
  end: number
  total: number
  previous?: () => void
  next?: () => void
}

export function OrderPagination({ start, end, total, previous, next }: OrderPaginationProps) {
  return (
    <nav
      aria-label="Orders pages"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-3 sm:px-5"
    >
      <p role="status" className="text-sm tabular-nums text-muted-foreground">
        {start}–{end} of {total} orders
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!previous} onClick={previous}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={!next} onClick={next}>
          Next
        </Button>
      </div>
    </nav>
  )
}
