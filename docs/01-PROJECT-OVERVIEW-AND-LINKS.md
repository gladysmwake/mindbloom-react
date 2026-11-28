# MindBloom — Project Overview & Links

> **"Polepole, your pace. A little breathing room, a little more belonging."**
>
> A digital mental health sanctuary for East African youth, built as a full-stack capstone (Moringa School Project 3).

---

## 📍 Live Deployments

| Service | URL |
|---------|-----|
| **Web App (Vercel)** | https://mindbloom-app-two.vercel.app |
| **Backend API (Render)** | https://mainrepo-backend.onrender.com/api/v1 |
| **API Health Check** | https://mainrepo-backend.onrender.com/api/v1/health |

## 📦 GitHub Repositories

| Repo | Purpose |
|------|---------|
| **[gladysmwake/mindbloom-react](https://github.com/gladysmwake/mindbloom-react)** | ✅ Primary submission monorepo (frontend + backend) |
| **[minblooom/main-repo](https://github.com/minblooom/main-repo)** | Frontend — auto-deploys to Vercel |
| **[minblooom/mainrepo-backend](https://github.com/minblooom/mainrepo-backend)** | Backend — auto-deploys to Render |

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                │
│         React Native + Expo Web (Vercel CDN)                        │
│         React Navigation v7 · Axios · expo-secure-store             │
└──────────────────────────┬──────────────────────────────────────────┘
                           │  HTTPS + Bearer JWT
┌──────────────────────────▼──────────────────────────────────────────┐
│                        API LAYER                                    │
│      Node.js + Express + TypeScript (Render Free Tier)              │
│      Prisma ORM · Zod validation · Argon2id · JWT HS256             │
│      Helmet · CORS · rate-limit · SSE (live Baraza chat)            │
└──────────────────────────┬──────────────────────────────────────────┘
                           │  Prisma connection pool
┌──────────────────────────▼──────────────────────────────────────────┐
│                      DATABASE LAYER                                 │
│           PostgreSQL 15 on Supabase (managed)                       │
│           12 tables · UUID PKs · indexed FK relations               │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Authentication & Security Design

### Token Strategy
- **Access tokens:** Short-lived HS256 JWTs (15 min), never stored server-side
- **Refresh tokens:** Long-lived (30 days), stored as Argon2id hashes in `RefreshToken` table, revocable
- **Storage:** `expo-secure-store` on native (encrypted keychain), `AsyncStorage` on web
- **Why no cookies:** Cross-domain Vercel ↔ Render setup would require `SameSite=None; Secure` third-party cookies, blocked by modern browsers' default policy — Bearer tokens in headers are simpler and equally secure

### Auth Flow
```
Register → (pending) → Login → {accessToken, refreshToken}
                                        │
                           ┌────────────┴──────────────┐
                           │ accessToken (15 min)       │ refreshToken (30 days)
                           │ → Bearer header            │ → POST /auth/refresh
                           │ → all protected routes     │ → rotate: revoke old, issue new
                           └────────────────────────────┘
                                        │
                           POST /auth/logout
                           → revoke all refresh tokens for user
```

### Security Layers
1. **Argon2id** password hashing (memory-hard, GPU-resistant)
2. **Strong password rules** enforced at Zod schema (backend) and live checklist (frontend): min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character
3. **Constant-time login checks** prevent timing attacks even when user doesn't exist
4. **Helmet** sets HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy
5. **CORS strict allowlist** — only Vercel origins + localhost in dev
6. **Rate limiting** — per-IP per route (global API: 200 req/15 min; auth: 10 req/15 min; PIN: 5 req/15 min)
7. **Parameterized queries** via Prisma — zero raw SQL interpolation on user input
8. **Role-based guards** — `ADMIN`/`MODERATOR` only on moderation & research endpoints
9. **Owner-only mutations** — users can only edit/delete their own resources (checked in service layer, not just route)
10. **Content safety filter** — crisis keyword detection on community messages & small wins

---

## 🗄️ Database Schema (12 Tables)

| Table | Description |
|-------|-------------|
| `User` | Core account: nickname, contact, passwordHash, role, ageBand, gender, interests |
| `RefreshToken` | Rotating refresh token hashes (Argon2id), revocable |
| `OtpCode` | Time-limited OTP codes for contact verification |
| `MoodCheckIn` | Mood telemetry: score, label, energy, triggers, tools used |
| `GameSession` | Paused arcade checkpoints with serialized game state (JSON) |
| `FavouriteGame` | User ↔ game favourites join table |
| `CommunitySpace` | Baraza circles with cohort/gender filters and 12-member cap |
| `SmallWin` | Immutable community celebrations |
| `CircleMessage` | Ephemeral 24h chat messages with reactions (JSON) |
| `EventRsvp` | Event attendance with pass codes |
| `MessageReport` | Safety moderation queue for circle messages |
| `Story` | Anonymous age-cohort-scoped community stories |

> See [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) for the full annotated schema.
> See [`03-DRAWSQL-SCHEMA.sql`](03-DRAWSQL-SCHEMA.sql) for the DrawSQL-importable ER diagram SQL.

---

## 📡 API Module Map

| Module | Base Path | Key Resources |
|--------|-----------|---------------|
| Auth | `/api/v1/auth` | register, login, refresh, logout, OTP |
| User | `/api/v1/user` | profile, discreet-privacy, verify-pin |
| Journal | `/api/v1/journal` | mood CRUD + pagination, research insights |
| Arcade | `/api/v1/arcade` | catalog, sessions CRUD, favourites |
| Community | `/api/v1/community` | spaces, circle chat + SSE, small wins, events, stories |
| Aurora AI | `/api/v1/aurora` | Gemini-proxied reflection companion |
| Chill Space | `/api/v1/chill` | curated wellness resources |
| Health | `/api/v1/health` | liveness probe |

---

## 🔄 Real-Time Architecture (Baraza Circle Chat)

MindBloom uses **Server-Sent Events (SSE)** instead of WebSockets for the Baraza live circle chat:

- **Why SSE over WebSockets:** SSE is unidirectional (server → client), works over plain HTTP/1.1, doesn't require a persistent TCP socket upgrade, and is natively supported by all browsers via `EventSource`. On Render's free tier with ephemeral dyno spin-up, SSE reconnects automatically without special handling — WebSockets would require sticky sessions and a separate WS server.
- **Implementation:** `GET /community/circles/:circleId/stream` keeps an open SSE connection. The `circleStream.service.ts` maintains an in-memory event emitter per circle. When a message is POSTed, the controller fires an event to all connected SSE clients for that circle.
- **Auth on EventSource:** `EventSource` can't set `Authorization` headers, so the endpoint accepts `?token=` query param (validated identically to Bearer tokens).

---

## 🌍 East African Context Design Decisions

| Decision | Rationale |
|----------|-----------|
| Nickname-only registration | Lowers barrier to entry; real names increase stigma risk for mental health apps in conservative communities |
| SMS OTP via Africa's Talking | SMS reach >> email in rural Kenya/EAC; phone-based login reduces friction |
| `ageBand` immutable after signup | Prevents cohort-hopping; teen safe spaces (13-17) must remain age-locked |
| Discreet Mode / Privacy Shield | App can appear as "Study Notes" on shared family devices — common in EAC contexts |
| Swahili-inspired copy ("Polepole") | Culturally resonant; reduces clinical distancing |
| SSE over WebSockets | Works on 2G/3G connections that may drop and reconnect; SSE auto-reconnects |
| Argon2id over bcrypt | Memory-hard; more resistant to GPU attacks on weaker/shared server hardware |
