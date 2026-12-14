import { useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Order, OrdersApi } from "./order"
import { applyImport, maxImportRows, previewImport, type ImportResult, type ImportRow } from "./order-import"

const previewPageSize = 50

interface OrderImportPanelProps {
  orders: Order[]
  api: OrdersApi
  sampleUrl?: string
  mergeOrders: (orders: Order[]) => void
  onClose: () => void
}

export function OrderImportPanel({ orders, api, sampleUrl, mergeOrders, onClose }: OrderImportPanelProps) {
  const fileId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState("")
  const [page, setPage] = useState(0)
  const [showIssues, setShowIssues] = useState(false)
  const [applyingRow, setApplyingRow] = useState<number | null>(null)
  const [rows, setRows] = useState<ImportRow[]>([])
  const [results, setResults] = useState<Map<number, ImportResult> | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const ready = rows.filter((row) => !row.issue)
  const unchanged = rows.filter((row) => row.unchanged).length
  const issueRows = rows.filter((row) => {
    const result = results?.get(row.line)
    return (result && result.kind !== "saved") || (row.issue && !row.unchanged)
  })
  const visibleRows = showIssues ? issueRows : rows
  const pageStart = page * previewPageSize
  const pageEnd = Math.min(pageStart + previewPageSize, visibleRows.length)
  const hasMultiplePages = visibleRows.length > previewPageSize
  const saved = results ? [...results.values()].filter((result) => result.kind === "saved").length : 0
  const needsAttention = rows.length - ready.length - unchanged

  async function loadFile(file: File) {
    setPage(0)
    setFileName(file.name)
    setShowIssues(false)
    setRows([])
    setResults(null)
    setError("")
    setBusy(true)
    try {
      if (file.size > 256 * 1024) throw new Error("Choose a CSV file under 256 KB.")
      setRows(previewImport(await file.text(), orders))
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not read the CSV.")
    } finally {
      setBusy(false)
    }
  }

  async function apply() {
    setBusy(true)
    try {
      setResults(await applyImport(ready, api, mergeOrders, setApplyingRow))
      setPage(0)
      setShowIssues(false)
    } finally {
      setApplyingRow(null)
      setBusy(false)
    }
  }

  return (
    <section aria-label="Import orders" aria-busy={busy} className="space-y-4 border-t border-border bg-secondary/40 p-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Import order updates</h2>
          <p id={`${fileId}-help`} className="mt-1 text-sm text-muted-foreground">
            Include id and at least one of reference or status. Blank fields keep their current values. Up to {maxImportRows} rows.
          </p>
        </div>
        {sampleUrl && (
          <Button asChild variant="outline" size="sm">
            <a href={sampleUrl} download>Download sample</a>
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          aria-describedby={`${fileId}-help`}
          onClick={() => fileInput.current?.click()}
        >
          {fileName ? "Replace file" : "Choose CSV file"}
        </Button>
        {fileName && <span className="min-w-0 break-all text-sm">{fileName}</span>}
        <Input
          ref={fileInput}
          aria-label="CSV file"
          hidden
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ""
            if (file) void loadFile(file)
          }}
        />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm text-muted-foreground">
              {results
                ? `${saved} saved · ${ready.length - (saved)} with save issues · ${rows.length - ready.length} skipped`
                : `${ready.length} ready · ${needsAttention} need attention · ${unchanged} unchanged`}
            </p>
            {issueRows.length > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showIssues}
                  disabled={busy}
                  onChange={(event) => {
                    setShowIssues(event.currentTarget.checked)
                    setPage(0)
                  }}
                />
                Show issues only
              </label>
            )}
          </div>
          <div key={`${page}-${showIssues}`} className="max-h-72 overflow-auto rounded-md border border-border bg-background">
            <Table className="min-w-[32rem]">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Line</TableHead>
                  <TableHead scope="col">Order</TableHead>
                  <TableHead scope="col">Reference</TableHead>
                  <TableHead scope="col">Status change</TableHead>
                  <TableHead scope="col">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleRows.slice(pageStart, pageEnd).map((row) => {
                  const result = results?.get(row.line)
                  const message = result
                    ? result.kind === "saved" ? "Saved" : result.message
                    : row.issue ?? "Ready"

                  return (
                    <TableRow key={row.line}>
                      <TableCell>{row.line}</TableCell>
                      <TableCell className="font-mono text-xs">{row.id || "—"}</TableCell>
                      <TableCell>{row.reference ? `${row.order?.reference || "Empty"} → ${row.reference}` : "—"}</TableCell>
                      <TableCell>{row.status ? `${row.order?.status} → ${row.status}` : "—"}</TableCell>
                      <TableCell className="whitespace-normal">{message}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          {hasMultiplePages && (
            <nav aria-label="CSV preview pages" className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-muted-foreground">
                {pageStart + 1}–{pageEnd} of {visibleRows.length} rows
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={pageEnd === visibleRows.length} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" disabled={busy} onClick={onClose}>
          {results ? "Done" : "Close"}
        </Button>
        {!results && rows.length > 0 && (
          <Button size="sm" disabled={busy || !ready.length} onClick={() => void apply()}>
            {busy ? `Applying ${applyingRow ?? 1} of ${ready.length}…` : `Apply ${ready.length > 1 ? "all " : ""}${ready.length} ${ready.length === 1 ? "update" : "updates"}`}
          </Button>
        )}
      </div>
    </section>
  )
}
