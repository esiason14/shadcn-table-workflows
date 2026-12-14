import {
  maxOrderReferenceLength,
  orderStatuses,
  type Order,
  type OrdersApi,
  type OrderStatus,
} from "./order"

export interface ImportRow {
  line: number
  id: string
  order?: Order
  reference?: string
  status?: OrderStatus
  issue?: string
  unchanged?: boolean
}

export const maxImportRows = 100

export type ImportResult =
  | { kind: "saved" }
  | { kind: "failed" | "partial" | "unconfirmed"; message: string }

function readCsv(text: string) {
  const records: { line: number; fields: string[] }[] = []
  // Match one field and its delimiter, including escaped quotes and quoted line breaks.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\r|\n|$)/y
  let line = 1
  let start = line
  let fields: string[] = []

  while (field.lastIndex < text.length) {
    const match = field.exec(text)
    if (!match) throw new Error(`Malformed CSV on line ${line}.`)
    const [, quoted, plain, delimiter] = match
    fields.push(quoted?.replaceAll('""', '"') ?? plain)
    line += (match[0].match(/\r\n|\r|\n/g) ?? []).length
    if (delimiter === ",") continue
    if (fields.some((value) => value.trim())) records.push({ line: start, fields })
    fields = []
    start = line
  }

  if (fields.length) records.push({ line: start, fields: [...fields, ""] })
  return records
}

export function previewImport(text: string, orders: Order[]): ImportRow[] {
  const [header, ...records] = readCsv(text.replace(/^\uFEFF/, ""))
  const columns = header?.fields.map((value) => value.trim().toLowerCase()) ?? []
  const idIndex = columns.indexOf("id")
  const referenceIndex = columns.indexOf("reference")
  const statusIndex = columns.indexOf("status")
  const unsupported = columns.find((column) => !["id", "reference", "status"].includes(column))
  if (unsupported !== undefined) {
    throw new Error(unsupported ? `Unsupported column “${unsupported}”.` : "Column names cannot be blank.")
  }
  const duplicate = columns.find((column, index) => columns.indexOf(column) !== index)
  if (duplicate) throw new Error(`Duplicate column “${duplicate}”.`)
  if (idIndex < 0 || (referenceIndex < 0 && statusIndex < 0)) {
    throw new Error("Include an id column and at least one of reference or status.")
  }
  if (!records.length) throw new Error("The file has no order rows.")
  if (records.length > maxImportRows) throw new Error(`Import up to ${maxImportRows} rows at a time.`)

  const byId = new Map(orders.map((order) => [order.id, order]))
  const counts = new Map<string, number>()
  for (const { fields } of records) {
    const id = fields[idIndex]?.trim() ?? ""
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }

  return records.map(({ line, fields }) => {
    const id = fields[idIndex]?.trim() ?? ""
    const order = byId.get(id)
    const reference = fields[referenceIndex]?.trim()
    const statusText = fields[statusIndex]?.trim()
    const status = orderStatuses.find((value) => value.toLowerCase() === statusText?.toLowerCase())
    const row: ImportRow = { line, id, order }

    if (fields.length !== columns.length) row.issue = "Wrong number of columns."
    else if (!id) row.issue = "Order ID is required."
    else if ((counts.get(id) ?? 0) > 1) row.issue = "Duplicate order ID."
    else if (!order) row.issue = "Order not found."
    else if (reference && reference.length > maxOrderReferenceLength) {
      row.issue = `Reference exceeds ${maxOrderReferenceLength} characters.`
    } else if (statusText && !status) row.issue = `Invalid status “${statusText}”. Use ${orderStatuses.join(", ")}.`
    else {
      if (reference && reference !== order.reference) row.reference = reference
      if (status && status !== order.status) row.status = status
      if (!row.reference && !row.status) {
        row.unchanged = true
        row.issue = "No changes."
      }
    }

    return row
  })
}

export async function applyImport(
  rows: ImportRow[],
  api: OrdersApi,
  mergeOrders: (orders: Order[]) => void,
  onProgress: (rowNumber: number) => void,
) {
  const results = new Map<number, ImportResult>()

  for (const [index, { line, id, reference, status }] of rows.entries()) {
    onProgress(index + 1)
    let referenceSaved = false
    try {
      if (reference !== undefined) {
        mergeOrders([await api.updateReference(id, reference, { source: "import" })])
        referenceSaved = true
      }

      if (status) {
        const { updated, failed } = await api.updateStatus([id], status, { source: "import" })
        mergeOrders(updated)
        const failure = failed.find((row) => row.id === id)
        if (failure || !updated.some((order) => order.id === id)) {
          results.set(line, {
            kind: referenceSaved ? "partial" : "failed",
            message: `${referenceSaved ? "Reference saved. " : ""}Status failed: ${failure?.reason ?? "No updated order returned."}`,
          })
          continue
        }
      }

      results.set(line, { kind: "saved" })
    } catch {
      const field = referenceSaved || reference === undefined ? "Status" : "Reference"
      results.set(line, {
        kind: "unconfirmed",
        message: `${referenceSaved ? "Reference saved. " : ""}${field} update could not be confirmed.`,
      })
    }
  }

  return results
}
