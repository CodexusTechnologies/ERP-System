# Contributing to Codexus ERP

## Development setup

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run db:reset   # migrate and seed demo data
npm run dev        # API :4000, web :5173
```

## Standards

- TypeScript strict mode in both apps; run `npm run typecheck`.
- Every business rule that touches money or stock gets an integration test in `apps/api/test`.
- Database changes go in a **new** numbered migration (`apps/api/src/db/migrations/00N_name.sql`). Never edit an applied migration.
- Money columns are `NUMERIC(14,2)`; round with `round2()` before writing.
- Multi-step business actions run inside `tx()` and lock the rows they change.
- Post to the ledger only through `postJournal()`, and move stock only through `moveStock()`.
- Formatting: Prettier settings in `.prettierrc`.

## Adding a module

See [docs/ARCHITECTURE.md → Adding a new module](docs/ARCHITECTURE.md#adding-a-new-module).

## Pull requests

1. Branch from `main`.
2. Keep changes focused; include tests and update docs where behaviour changes.
3. CI (typecheck, tests, build) must pass.
