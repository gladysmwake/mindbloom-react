# Contributing to MindBloom

Thank you for your interest in contributing to MindBloom! This document explains how to set up the development environment, the branching strategy, coding standards, and how to run tests.

---

## Development Setup

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | v18+ (v22 recommended) |
| npm | v9+ |
| PostgreSQL | v15 (or use the hosted Supabase instance) |

### 1. Clone the Repository

```bash
git clone https://github.com/gladysmwake/mindbloom-react.git
cd mindbloom-react
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — fill in DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, CORS_ORIGIN
npm run db:generate     # Generate Prisma client
npm run dev             # Starts API at http://localhost:5000/api/v1
```

### 3. Frontend Setup

```bash
cd frontend
npm install
# Create a .env file with:
# EXPO_PUBLIC_API_URL=http://localhost:5000/api/v1
npx expo start --web    # Opens web app at http://localhost:19006
```

---

## Project Structure

```
mindbloom-react/
├── frontend/     # React Native + Expo Web (deployed to Vercel)
├── backend/      # Node.js + Express + TypeScript + Prisma (deployed to Render)
└── docs/         # Architecture docs, API reference, DB schema, Q&A guide
```

---

## Coding Standards

### TypeScript (Backend)
- **Never** use `any` — use specific types or `unknown` with type guards
- All service methods must have JSDoc comments for public-facing functions
- Use `Zod` for all input validation at the route level, never inline in controllers
- Controllers handle HTTP only; business logic belongs in services

### JavaScript/React (Frontend)
- Styles extracted to co-located `.styles.js` files — no inline `StyleSheet.create()` in JSX
- Custom hooks live in `src/hooks/` — screens should not contain data-fetching logic directly
- Use `AuthContext` from `src/core/` for all auth state — never read tokens directly in components
- Follow existing naming: `PascalCase` for components, `camelCase` for hooks and utilities

### Commit Messages
Follow Conventional Commits:
```
feat: add mood history pagination
fix: resolve token expiry loop on app startup
docs: update API routes reference
refactor: extract password validation to shared util
test: add weak password rejection test case
```

---

## Running Tests

```bash
cd backend
npm run lint        # Zero lint errors expected
npm run typecheck   # Zero TypeScript errors expected
npm run build       # Compile to dist/
npm test            # 23 integration tests — all must pass
```

Do not submit a PR if any test fails or if `typecheck` or `lint` report errors.

---

## Security Notes

- **Never commit `.env` files** — they are gitignored in both frontend and backend
- **Never hardcode secrets** — all API keys and JWT secrets go in environment variables
- **Never put backend secrets in the frontend** — especially `GEMINI_API_KEY`, `DATABASE_URL`, and JWT secrets
- If you discover a security vulnerability, report it privately rather than opening a public issue

---

## Deployment

| Service | Trigger |
|---------|---------|
| Vercel (frontend) | Auto-deploys on push to `main` branch of `minblooom/main-repo` |
| Render (backend) | Auto-deploys on push to `main` branch of `minblooom/mainrepo-backend` |
| This monorepo | Static reference — not connected to CI/CD; push manually after merging changes |

After merging changes to the individual repos, copy the updated files to this monorepo and push:
```bash
# From workspace root
xcopy /E /Y frontend\src mindbloom-react\frontend\src\
xcopy /E /Y mainrepo-backend\src mindbloom-react\backend\src\
cd mindbloom-react
git add -A && git commit -m "sync: mirror latest frontend and backend changes" && git push
```
