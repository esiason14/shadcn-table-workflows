import { StrictMode, useState } from "react"
import { createRoot } from "react-dom/client"
import { Moon, Package, Sun } from "lucide-react"
import { OrdersWorkbench } from "@/components/orders-workbench/orders-workbench"
import {
  createMockOrdersApi,
  demoFailureId,
  initialOrders,
} from "./demo/mock-orders"
import { ServerOrdersExample } from "./demo/server-orders-example"
import "./index.css"

const api = createMockOrdersApi(initialOrders)

function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
  )
  const [serverMode, setServerMode] = useState(() =>
    import.meta.env.DEV && new URLSearchParams(window.location.search).has("server"),
  )

  function switchDemo() {
    const next = !serverMode
    const url = new URL(window.location.href)
    if (next) url.searchParams.set("server", "")
    else url.searchParams.delete("server")
    window.history.replaceState(null, "", url)
    setServerMode(next)
  }
  const ThemeIcon = theme === "dark" ? Sun : Moon

  return (
    <div className="demo" data-theme={theme}>
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-3 sm:px-8">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Package className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-semibold">Table Workflows</span>
          <button
            type="button"
            aria-label={
              theme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="ml-auto grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ThemeIcon className="size-4" aria-hidden />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-8 sm:py-11">
        <div className="mb-5 sm:mb-6">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-[2.375rem]">
            {serverMode ? "Server Orders" : "Orders Workbench"}
          </h1>
        </div>
        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={switchDemo}
            className="mb-4 inline-block rounded-sm text-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {serverMode ? "Back to Orders Workbench" : "Try server-side orders"}
          </button>
        )}
        {import.meta.env.DEV && serverMode && <ServerOrdersExample />}
        <div hidden={serverMode}>
          <OrdersWorkbench initialOrders={initialOrders} api={api} importSampleUrl={"./order-import-sample.csv"} />
          <details className="mt-4 text-sm text-muted-foreground">
            <summary className="w-fit cursor-pointer font-medium text-foreground">
              Try a partial failure
            </summary>
            <p className="mt-2">
              Select {demoFailureId} and another order, apply a status, then retry
              the failed order.
            </p>
          </details>
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
