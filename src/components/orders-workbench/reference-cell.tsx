import { useRef, useState } from "react"
import { Check, Pencil, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { maxOrderReferenceLength } from "./order"

interface ReferenceCellProps {
  orderId: string
  reference: string
  disabled: boolean
  save: (reference: string) => Promise<void>
}

export function ReferenceCell({
  orderId,
  reference,
  disabled,
  save,
}: ReferenceCellProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState("")
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)

  function close() {
    setDraft(null)
    setError("")
    requestAnimationFrame(() => trigger.current?.focus())
  }

  if (draft === null) {
    return (
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={`Edit reference for ${orderId}: ${reference}`}
        onClick={() => setDraft(reference)}
        className="group -ml-2 inline-flex min-h-8 max-w-44 items-center gap-2 rounded-md px-2 font-mono text-xs text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
      >
        <span className="truncate">{reference || "Add reference"}</span>
        <Pencil
          className="size-3 shrink-0 text-muted-foreground opacity-70 group-hover:opacity-100"
          aria-hidden
        />
      </button>
    )
  }

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        if (disabled) return

        const value = draft.trim()
        if (value === reference) {
          close()
          return
        }

        try {
          setError("")
          await save(value)
          close()
        } catch {
          setError("Couldn’t save. Press Enter to retry.")
          requestAnimationFrame(() => input.current?.focus())
        }
      }}
    >
      <div className="flex items-center gap-1">
        <Input
          ref={input}
          autoFocus
          readOnly={disabled}
          value={draft}
          maxLength={maxOrderReferenceLength}
          aria-label={`Reference for ${orderId}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `reference-error-${orderId}` : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !disabled) close()
          }}
          className="h-8 w-28 font-mono text-xs"
        />
        <button
          type="submit"
          aria-label="Save reference"
          disabled={disabled}
          className="grid size-7 place-items-center rounded text-primary hover:bg-accent disabled:opacity-50"
        >
          <Check className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Cancel edit"
          disabled={disabled}
          onClick={close}
          className="grid size-7 place-items-center rounded text-muted-foreground hover:bg-accent disabled:opacity-50"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {error && (
        <p
          id={`reference-error-${orderId}`}
          role="alert"
          className="mt-1 max-w-44 text-xs whitespace-normal text-destructive"
        >
          {error}
        </p>
      )}
    </form>
  )
}
