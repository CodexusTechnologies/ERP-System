# Security policy

## Reporting a vulnerability

Please report security issues privately to the Codexus Technologies team rather than opening a public issue. Include steps to reproduce and the affected version. We aim to acknowledge reports within 3 business days.

## Security model (summary)

- bcrypt password hashing; password hashes are never returned by the API
- Signed JWT sessions with configurable expiry; production start-up requires a strong secret
- Server-side role-based access control per module (read and write)
- Parameterised SQL everywhere; identifiers whitelisted through the entity registry
- Login throttling, helmet security headers, CORS allow-list, request size limits
- Complete audit log of create, update, delete, status changes and sign-ins

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#security) and the [production checklist](docs/DEPLOYMENT.md#production-checklist).
