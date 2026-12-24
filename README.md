# NEXORA – Database (PocketBase)

NEXORA's data layer, built on [PocketBase](https://pocketbase.io) (SQLite).
Tagline: *One Platform. Every Business.*

## What is here

| Path | Purpose |
|---|---|
| `pb_migrations/1767225600_nexora_core_schema.js` | Creates 28 collections: tenancy, general ledger, AR, AP, banking, inventory, HR/payroll, fixed assets, budgets, documents, audit logs |
| `pb_hooks/ledger.pb.js` | Double-entry guard: a journal entry cannot be posted unless its lines balance |

## Design rules

- **Money is integer minor units.** Fields ending in `_minor` (cents, etc.). No floats for money.
- **Posted entries are immutable.** Journal entries can only be edited while `draft`. Lines can only change while their entry is `draft`. Correct a posted entry with a reversing entry. Entries are voided, never hard-deleted.
- **Balanced books.** `ledger.pb.js` rejects posting when debit ≠ credit or when there are fewer than two lines. Entries cannot be created directly as `posted`.
- **Bank account numbers** are stored masked only (`account_number_masked`).
- **Audit logs** are server-only: no client can create, edit or delete them.
- **Currencies and countries** are global reference data.

## Run it

1. Download PocketBase 0.23.x for your OS from https://github.com/pocketbase/pocketbase/releases and put the binary in this folder.
2. Start it. Migrations and hooks load automatically:
   ```bash
   ./pocketbase serve
   ```
3. Open the admin UI at http://127.0.0.1:8090/_/ and create the first superuser.

## Status

### Done (written, not yet run against a live PocketBase)
- [x] Collection schema for all core modules listed in the NEXORA brief (except Multi-company/branch management, which is covered by `companies`, `branches`, `memberships`)
- [x] Balance check on posting (`ledger.pb.js`)
- [x] Posted-entry immutability via update/delete rules

### Not verified yet
- [ ] **Not run.** I could not download the PocketBase binary in the build environment (GitHub and the Go checksum server are blocked). Run `./pocketbase serve` once and check the migration applies cleanly. Fix anything it reports.
- [ ] Hook API names (`findRecordsByFilter`, `original()`, `BadRequestError`) match PocketBase 0.23 but have not been executed.
- [ ] Back-relation filter `company.memberships_via_company.user` used in the scope rule needs a live test with two companies to confirm isolation.

### Remaining (security — must do before any real data)
- [ ] **Tighten create rules.** Current create rules only require sign-in. Change them to require membership of `@request.body.company`.
- [ ] **Role-based permissions.** Rules check company membership only, not role (e.g. only `accountant`/`owner` should post entries). Add role checks per collection.
- [ ] **Server-side audit writer** via hooks on create/update/delete.
- [ ] **Parent/child consistency** for invoices and bills: totals must equal the sum of lines. Currently a field, not enforced.
- [ ] **Period lock:** block posting into `closed`/`locked` fiscal periods.
- [ ] Chart of accounts templates per country and industry (not added; no seed financial data).

### Phases still to build
Phase 2–6 features (auth flows, accounting engine services, sales/purchasing posting logic, payroll calculation, industry modules, reports) are not in this database layer yet.

## Notes
- Do not commit `pb_data/` (live database). Add it to `.gitignore`.
- Run `pb_migrations` only through PocketBase migration commands, not by editing the SQLite file.
