# MindBloom Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability, **do not open a public GitHub issue.**
Contact the team privately. We aim to acknowledge within 48 hours and patch within 14 days.

---

## Non-Negotiable Engineering Rules

Every contributor — human or AI-assisted — must follow these rules.
No exceptions without an explicitly documented, authorised emergency override.

### Secrets & Credentials
- **No secrets or API keys committed to Git.** Use environment variables only.
- **No `.env` files committed.** `.env.example` with placeholder values is the only allowed pattern.
- Run `gitleaks` on every pull request. A leak finding blocks merge.

### Authentication & Authorisation
- **No endpoint accessing private user data without server-side `authMiddleware` and an ownership check.**
- **No new role or permission granted without a code review and a corresponding automated test.**
- **No unreviewed AI-generated authentication or payment logic.**
- Backend decides user roles — never trust role fields from client requests.
- JWT secrets must be ≥ 32 random bytes; production server must crash on startup if they are weak or absent.

### Database
- **No database table containing user information without reviewed Prisma access patterns.**
- **No direct production database modifications** — use Prisma migrations via CI only.
- **Age cohort (`ageBand`) is immutable after registration.** It must never appear in update schemas.
- **Small Wins are immutable.** No edit or delete operations.

### Input & Output
- All API inputs validated with Zod schemas at the route layer.
- All Prisma queries use parameterised values (never raw string interpolation into queries).
- Request body limit: 100 KB maximum (`express.json({ limit: '100kb' })`).
- Never log journal content, passwords, tokens, or other sensitive user data.

### Dependencies
- **No new dependencies without checking CVEs** (`npm audit`) and license compatibility.
- Dependabot is enabled — triage alerts within 72 hours.

### Deployment
- **No deployment when TypeScript compilation, tests, or security scans fail.**
- `main` branch is protected: pull requests required, reviews required, checks required.
- Never merge directly to `main` without an authorised emergency process.

### Monitoring
- Errors logged with request context (method, path) but never with body content.
- Stack traces are suppressed in production logs.

---

## Secure Development Lifecycle Checklist

Before merging any pull request that touches auth, roles, tokens, or database schemas:

- [ ] TypeScript compiles without errors (`npx tsc --noEmit`)
- [ ] No secrets detected (`gitleaks detect`)
- [ ] `npm audit --audit-level=high` passes (no high/critical CVEs)
- [ ] New auth or permission logic has a corresponding automated test
- [ ] Cross-user data isolation verified (User A cannot access User B's data)
- [ ] Code reviewed by someone other than the author

---

## Known Attack Surfaces (Summary)

| Surface | Key Controls in Place |
|---|---|
| Authentication | bcrypt hashing, constant-time comparison, unified error messages, rate limiting (15 req/15 min), JWT HS256 pinned, refresh token rotation |
| Authorization | `authMiddleware` on all private routes, `roleGuard` for elevated access, IDOR prevented via `userId`-scoped Prisma queries |
| API | Zod validation, 100 KB body limit, 300 req/15 min global rate limit, CORS allowlist, `helmet` security headers |
| JWT | Algorithm pinned to HS256, secrets ≥ 32 bytes, ephemeral dev secrets, production fatal on weak secrets |
| Tokens (frontend) | `expo-secure-store` for `ACCESS_TOKEN` and `REFRESH_TOKEN` (encrypted on-device storage) |
| Data scraping | `/research-insights` behind `ADMIN`/`MODERATOR` role guard |
| Fingerprinting | `X-Powered-By` disabled, `helmet` defaults applied |

For the full threat catalogue, see the team's internal security documentation.
