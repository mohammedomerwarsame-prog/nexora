# NEXORA Web (Phase 1)

Next.js + TypeScript + Tailwind frontend for NEXORA. It talks to the PocketBase database in the repository root.

## Pages

| Route | Status |
|---|---|
| `/` homepage | Done |
| `/login` sign-in (PocketBase `users` collection) | Done |
| `/dashboard` record counts from the database | Done |
| Other modules (ledger, sales, payroll…) | Later phases; shown in the sidebar as "Soon" |

## Run it (Codespaces)

Terminal 1, the database (already running from before):
```bash
./pocketbase serve --http=0.0.0.0:8090
```

Terminal 2, the website:
```bash
cd web
npm install
npm run dev
```

Open the **Ports** tab, find **3000**, copy its address and open it in a browser.

To sign in you need a regular user (not the admin):
1. Open the admin panel at `/_/` on port 8090.
2. Click `users` → **New record**, enter an email and password, save.
3. Sign in at `/login` on port 3000 with that email.

Requests to `/pb/*` are forwarded to PocketBase by `next.config.mjs`, so the browser only talks to port 3000.

## Design system

Defined in `tailwind.config.ts` and `app/globals.css`.

- **Primary:** deep navy `#0B1F3A`
- **Accent:** teal `#0D9488`
- **Surface:** white cards with a subtle shadow
- **Background:** light neutral grey `#F3F5F8`
- **Components:** `.btn-primary`, `.btn-accent`, `.btn-ghost`, `.card`, `.input`
- **Layout:** collapsible sidebar, top bar with the page title and sign-out. Responsive grid for KPI cards.

Not yet included: language selector, global search and notifications. They are left out rather than shown as buttons that do nothing. They come in a later phase.

## Verified

- [x] `npm run build` passes in the build environment (Next.js 14.2.15, all 6 routes compile).
- [ ] Sign-in against a live database. Run it in Codespaces and check.
