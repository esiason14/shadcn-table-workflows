"use client"

import { useEffect, useId, useRef, useState } from "react"
import { History, X } from "lucide-react"
import { Button } from "@/components/ui/button"

export interface OrderAuditEntry {
  id: string
  occurredAt: string
  actor: string
  field: "Reference" | "Status"
  before: string
  after: string
  source: "Inline edit" | "Bulk update" | "Bulk retry" | "CSV import"
}

export type LoadOrderAudit = (
  orderId: string,
  signal: AbortSignal,
) => Promise<readonly OrderAuditEntry[]>

interface OrderAuditHistoryProps {
  orderId: string
  customer?: string
  loadHistory: LoadOrderAudit
  onClose: () => void
}

type HistoryState =
  | { kind: "loading" }
  | { kind: "error"; orderId: string }
  | { kind: "ready"; orderId: string; entries: readonly OrderAuditEntry[] }

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

export function OrderAuditHistory({
  orderId,
  customer,
  loadHistory,
  onClose,
}: OrderAuditHistoryProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [history, setHistory] = useState<HistoryState>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)

  const state =
    history.kind === "loading" || history.orderId === orderId
      ? history
      : { kind: "loading" as const }

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    const request = new AbortController()

    async function load() {
      try {
        const entries = await loadHistory(orderId, request.signal)
        if (!request.signal.aborted) {
          setHistory({ kind: "ready", orderId, entries })
        }
      } catch {
        if (!request.signal.aborted) setHistory({ kind: "error", orderId })
      }
    }

    void load()
    return () => request.abort()
  }, [orderId, loadHistory, attempt])

  return (
    <dialog
      ref={dialog}
      closedby="any"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md overflow-y-auto border-l border-border bg-background text-foreground shadow-xl [scrollbar-gutter:stable] backdrop:bg-black/40"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-background px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold">
            Audit history
          </h2>
          <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
            {orderId}
            {customer && <> · {customer}</>}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Close audit history"
          autoFocus
          onClick={() => dialog.current?.close()}
        >
          <X className="size-4" aria-hidden />
        </Button>
      </header>
      <div className="px-5 py-5 sm:px-6">
        {state.kind === "loading" && (
          <>
            <p role="status" className="sr-only">
              Loading history…
            </p>
            <div aria-hidden="true">
              <div className="flex h-5 items-center justify-between gap-3">
                <div className="h-3 w-28 rounded bg-muted" />
                <div className="h-2.5 w-24 rounded bg-muted" />
              </div>
              <div className="mt-1 flex h-4 items-center">
                <div className="h-2.5 w-36 rounded bg-muted" />
              </div>
              <div className="mt-3 grid h-14 grid-cols-2 gap-3 rounded-lg bg-muted px-3 py-2.5">
                {[0, 1].map((column) => (
                  <div
                    key={column}
                    className="flex flex-col justify-center gap-2"
                  >
                    <div className="h-2 w-10 rounded bg-muted-foreground/15" />
                    <div className="h-2.5 w-16 rounded bg-muted-foreground/20" />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        {state.kind === "error" && (
          <>
            <p role="alert" className="text-sm text-destructive">
              Couldn’t load audit history.
            </p>
            <Button
              className="mt-3"
              size="sm"
              variant="outline"
              onClick={() => {
                setHistory({ kind: "loading" })
                setAttempt((current) => current + 1)
              }}
            >
              Try again
            </Button>
          </>
        )}
        {state.kind === "ready" &&
          (state.entries.length ? (
            <ol className="divide-y divide-border">
              {state.entries.map((entry) => (
                <li key={entry.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold">
                      {entry.field} changed
                    </p>
                    <time
                      dateTime={entry.occurredAt}
                      className="text-xs text-muted-foreground"
                    >
                      {dateTime.format(new Date(entry.occurredAt))}
                    </time>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {entry.actor} · {entry.source}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Before</dt>
                      <dd className="mt-0.5 wrap-break-word">
                        {entry.before || "Empty"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">After</dt>
                      <dd className="mt-0.5 font-medium wrap-break-word">
                        {entry.after || "Empty"}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          ) : (
            <div className="rounded-lg border border-dashed border-border px-5 py-7 text-center">
              <History
                className="mx-auto size-5 text-muted-foreground"
                aria-hidden
              />
              <p className="mt-2 text-sm font-medium">No changes recorded</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Changes to this order will appear here.
              </p>
            </div>
          ))}
      </div>
    </dialog>
  )
}
