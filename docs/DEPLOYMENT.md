# Deployment

## Docker Compose (single server)

```bash
cp .env.example .env    # then edit the values
docker compose up -d --build
```

| Variable | Purpose | Default |
|---|---|---|
| `POSTGRES_PASSWORD` | Database password | `codexus`: **change it** |
| `JWT_SECRET` | Signs session tokens. Use 32+ random characters | placeholder: **change it** |
| `SEED_DEMO` | Load the demo company on first start | `true`: set `false` for production |

The web container (nginx) serves the app on port **8080** and proxies `/api` to the API container. Put a TLS-terminating reverse proxy (Caddy, Traefik, nginx or a cloud load balancer) in front for HTTPS, and update `CORS_ORIGIN` to your public URL.

Generate a secret:

```bash
openssl rand -base64 48
```

## Without Docker

```bash
npm ci
npm run build
# API
cd apps/api && NODE_ENV=production DATABASE_URL=... JWT_SECRET=... node dist/index.js
# Web: serve apps/web/dist with any static host and route /api to the API
```

Migrations run automatically on API start (`AUTO_MIGRATE=false` disables this; run `npm run db:migrate` instead).

## API environment variables

| Variable | Description |
|---|---|
| `PORT` | API port (default 4000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Required in production (32+ characters) |
| `JWT_EXPIRES_IN` | Session lifetime, e.g. `12h`, `7d` |
| `CORS_ORIGIN` | Comma-separated allowed origins |
| `AUTO_MIGRATE` | `false` to skip migrations on start |
| `SEED_DEMO` | `true` to load demo data into an empty database |

## Production checklist

- [ ] `SEED_DEMO=false`, and no demo users in the database
- [ ] Strong `JWT_SECRET` and database password, stored in a secrets manager
- [ ] HTTPS only
- [ ] Automated PostgreSQL backups (for example a nightly `pg_dump`) with tested restores
- [ ] Monitor `/health`
- [ ] Payroll rules configured for your jurisdiction
- [ ] Opening balances entered as journal entries and stock adjustments
