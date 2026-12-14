import {
  defaultOrderSort,
  defaultOrdersPageSize,
  isOrderSortColumn,
  orderSortRules,
  orderStatuses,
  searchableOrderColumns,
  type Order,
  type OrderSortColumn,
  type OrderStatus,
} from "../components/orders-workbench/order.ts"

export interface OrdersQuery {
  search: string
  status: OrderStatus | ""
  sortBy: OrderSortColumn
  direction: "asc" | "desc"
  page: number
}

export interface OrdersPage {
  rows: Order[]
  total: number
  page: number
}

export const initialOrdersQuery: OrdersQuery = {
  search: "",
  status: "",
  sortBy: defaultOrderSort.id,
  direction: defaultOrderSort.desc ? "desc" : "asc",
  page: 0,
}

export function readOrdersQuery(params: URLSearchParams): OrdersQuery {
  const sortBy = params.get("sortBy")
  const status = orderStatuses.find((value) => value === params.get("status"))
  const page = Number(params.get("page"))
  return {
    search: params.get("search")?.trim() ?? "",
    status: status ?? "",
    sortBy: isOrderSortColumn(sortBy) ? sortBy : initialOrdersQuery.sortBy,
    direction: params.get("direction") === "asc" ? "asc" : "desc",
    page: Number.isSafeInteger(page) && page >= 0 ? page : 0,
  }
}

export function queryOrders(orders: Order[], query: OrdersQuery): OrdersPage {
  const search = query.search.toLowerCase()
  const matches = orders.filter((order) =>
    (!query.status || order.status === query.status) &&
    searchableOrderColumns.some((id) => order[id].toLowerCase().includes(search)),
  )
  const direction = query.direction === "asc" ? 1 : -1

  const { compare } = orderSortRules[query.sortBy]
  matches.sort((a, b) => compare(a, b) * direction || orderSortRules.id.compare(a, b))

  const total = matches.length
  const page = Math.min(query.page, Math.max(0, Math.ceil(total / defaultOrdersPageSize) - 1))
  const start = page * defaultOrdersPageSize
  return { rows: matches.slice(start, start + defaultOrdersPageSize), total, page }
}
