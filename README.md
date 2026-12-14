# Table Workflows for shadcn

A working orders table built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, and TanStack Table v8. Filter orders, edit a reference inline, and update the status of selected orders in one request.

[Try the live demo](https://esiason14.github.io/shadcn-table-workflows/)

## Run locally

Use Node.js 20.19 or Node.js 22.12 and newer.

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

Click a reference and press Enter to save or Escape to cancel. To see a partial failure, select **ORD-1047** and another order, choose a status, and click **Apply status**. ORD-1047 fails on its first attempt. **Retry failed orders** sends only the failed IDs. Reload to reset the demo.

## Install into a shadcn project

Once this repository is public on GitHub, run the following from an existing shadcn project:

```sh
npx shadcn@latest add esiason14/shadcn-table-workflows/orders-workbench
```

The root registry points to the same workbench source imported by the Vite demo. Import `OrdersWorkbench` from your components directory and pass `initialOrders` and an `api` implementing the `OrdersApi` interface in `order.ts`.

```tsx
<OrdersWorkbench initialOrders={orders} api={ordersApi} />
```

`updateReference` returns the saved order. `updateStatus` returns updated orders and failed IDs with reasons. Set `retryUnconfirmedStatusUpdates` to `true` only if your API can safely repeat the same status update after a lost response, including any side effects. A confirmed partial failure retries only the IDs returned in `failed`. The fixture data and mock API live in `src/demo/mock-orders.ts`.

## Theming

The workbench inherits your shadcn colors for surfaces, borders, text, and actions. Status badges come with light and dark palettes. To rebrand them, set `--order-new-background` and `--order-new-foreground` on a parent element. Use the same pattern for `processing`, `shipped`, and `cancelled`. Set dark overrides inside your app’s dark theme selector.

The demo starts in your system theme. Use the header button to preview the other theme.
