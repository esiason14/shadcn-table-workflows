import { CircleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { OrderStatus, StatusUpdateResult } from "./order"

export type BulkUpdateFailure =
  | { kind: "partial"; status: OrderStatus; rows: StatusUpdateResult["failed"] }
  | { kind: "unconfirmed"; status: OrderStatus; ids: string[] }

interface BulkUpdateResultProps {
  notice: string
  failure: BulkUpdateFailure | null
  saving: boolean
  onRetry?: () => void
  onDismiss: () => void
}

export function BulkUpdateResult({
  notice,
  failure,
  saving,
  onRetry,
  onDismiss,
}: BulkUpdateResultProps) {
  if (!notice && !failure) return null

  return (
    <div className="space-y-2 border-t border-border px-3 py-3 text-sm sm:px-5">
      {notice && <p role="status">{notice}</p>}
      {failure && (
        <>
          <div role="alert">
            <p className="flex items-center gap-2 font-medium text-destructive">
              <CircleAlert className="size-4" aria-hidden />
              {failure.kind === "unconfirmed"
                ? "Couldn’t confirm the update."
                : `${failure.rows.length} ${failure.rows.length === 1 ? "order couldn’t" : "orders couldn’t"} update to ${failure.status}.`}
            </p>
            {failure.kind === "partial" ? (
              <ul className="mt-1 pl-6 text-muted-foreground">
                {failure.rows.map(({ id, reason }) => (
                  <li key={id}>
                    {id} · {reason}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 pl-6 text-muted-foreground">
                {onRetry
                  ? "Some orders may already have changed. You can safely retry this update."
                  : "Some orders may already have changed. Reload the latest orders before trying again."}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {onRetry && (
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={onRetry}
              >
                {saving
                  ? "Saving…"
                  : failure.kind === "partial"
                    ? "Retry failed orders"
                    : "Retry status update"}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={onDismiss}
            >
              Dismiss
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
