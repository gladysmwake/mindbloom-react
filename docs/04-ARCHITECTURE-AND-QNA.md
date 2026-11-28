# MindBloom — Architecture Deep Dive & Q&A Guide

> This document answers common questions a lecturer, reviewer, or future developer might ask about design decisions.

---

## Why React Native / Expo instead of plain React?

The original pitch specified a **mobile-first** mental health app targeting East African youth who primarily use smartphones. Expo lets us ship one codebase to iOS, Android, and Web simultaneously. By using `expo-secure-store` for native token storage and `AsyncStorage` for web, we get platform-appropriate security without maintaining separate codebases.

For the capstone submission the web build is deployed to Vercel, satisfying the "responsive dynamic React frontend" requirement while preserving full mobile capability.

---

## Why Node.js + TypeScript + Prisma instead of Flask?

The tech stack was **approved by the lecturer** after a pitch review. The rationale:

1. **TypeScript end-to-end safety** — shared type contracts between DB models and API responses catch bugs at compile time, not in production.
2. **Prisma ORM** — type-safe DB queries auto-generated from the schema; prevents SQL injection by design; easy migrations.
3. **Team familiarity** — JavaScript/TypeScript across the stack reduces context-switching cost.
4. **Render compatibility** — Node.js is a first-class runtime on Render's free tier with built-in health checks.

---

## How is the auth flow secured?

See [`01-PROJECT-OVERVIEW-AND-LINKS.md`](01-PROJECT-OVERVIEW-AND-LINKS.md#-authentication--security-design) for the full token flow diagram.

Key points:
- Access tokens expire in **15 minutes** — minimizes exposure window if intercepted
- Refresh tokens are stored as **Argon2id hashes** — the raw token is never stored server-side
- **Token rotation** on every refresh call — compromised refresh tokens are single-use
- **Revocation on logout** — all refresh tokens for a user are invalidated, not just the current one

---

## Does the app implement full CRUD?

Yes — **MoodCheckIn** is the primary fully-CRUDed resource:

| Operation | Endpoint | Authorization |
|-----------|----------|---------------|
| Create | `POST /journal/mood` | Authenticated user |
| Read (list) | `GET /journal/mood/history` | Owner only (paginated) |
| Read (single) | `GET /journal/mood/:id` | Owner only |
| Update | `PATCH /journal/mood/:id` | Owner only |
| Delete | `DELETE /journal/mood/:id` | Owner only |

Additional CRUDed resources: **GameSession** (arcade), **CircleMessage** (community chat), **FavouriteGame**.

---

## How does the frontend reflect login state?

The navigation stack is split into two main navigators:

```
AppNavigator
├── AuthStack  (Welcome, Signup, Login, ForgotPassword, VerifyOTP, Onboarding)
│   └── Shown when: no valid accessToken in storage
└── MainStack  (Home, Journal, Arcade, Community, Profile)
    └── Shown when: valid accessToken present
```

On app startup, `AuthContext` reads the token from storage. If valid (not expired), the user lands directly on `HomeScreen`. If expired, the app silently attempts a refresh using the stored `refreshToken`. If that also fails, the user is redirected to the auth stack.

The sign-out flow: `StepAwayConfirmModal` → calls `AuthService.logout()` (revokes tokens on server) → clears local storage → navigates to `Welcome` screen.

---

## What are the pagination defaults?

All list endpoints that return potentially large datasets support `?page=` and `?per_page=` query params:

| Endpoint | Default per_page | Max per_page |
|----------|-----------------|-------------|
| `GET /journal/mood/history` | 10 | 50 |
| `GET /arcade/sessions` | 10 | 50 |
| `GET /community/circles/:id/messages` | 30 | 100 |
| `GET /community/wins` | 10 | 50 |

---

## How does cohort isolation work in Baraza?

Every `CommunitySpace` has an optional `ageBandFilter` and `genderFilter`. When a user calls `GET /community/spaces`, the backend filters by:

1. `ageBandFilter IS NULL` (open to all) OR `ageBandFilter = user.ageBand`
2. `genderFilter IS NULL` (open to all) OR `genderFilter = user.gender`

When a user tries to join a circle that doesn't match their cohort, the API returns `403 COHORT_LOCKED`. The 12-member cap is enforced atomically: when `memberCount` reaches `maxMembers`, the backend auto-creates a `_part2` sibling space (same filters, fresh count) and joins the user there instead.

---

## How is Render cold start handled?

Render's free tier spins down after 15 minutes of inactivity. The first request after a cold start takes 30–40 seconds. MindBloom handles this gracefully:

- **Frontend API interceptor** catches network errors and shows a "Waking up the sanctuary..." toast instead of a blank error
- **Health endpoint** (`/api/v1/health`) is polled on app load; the main data fetches are queued until it responds
- In production, upgrading to a paid Render plan eliminates cold starts

---

## How is content safety enforced?

`src/utils/contentFilter.ts` implements a keyword-based safety filter applied to:
- Baraza circle messages (`POST /community/circles/:id/messages`)
- Small wins (`POST /community/wins`)
- Community stories (`POST /community/stories`)

If the filter detects crisis-level content (self-harm, suicide, violence), the backend:
1. Rejects the message with a `400 CONTENT_FLAGGED` error
2. Returns a compassionate response with crisis resources (e.g., Befrienders Kenya hotline)

Moderators can review flagged messages via the `MessageReport` queue.

---

## How does the Discreet Privacy Shield work?

The Discreet Mode feature allows MindBloom to appear as a different app on shared family devices — common in East African households where device sharing is the norm.

- `discreetMode: true` → app launch shows a fake "Study Notes" screen
- `discreetPhrase` → custom unlock phrase (default: "Study notes & calculus exercises")
- `discreetAppIcon` → app icon changes to a calculator icon (iOS only via Expo config)
- A 4-digit PIN (`pinHash` stored as Argon2id) gates access to the real app
- PIN verification is rate-limited to 5 attempts per 15 minutes to prevent brute force

---

## What environment variables are needed?

### Backend (Render)

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | Supabase/PostgreSQL connection string (pooled) |
| `DIRECT_URL` | ✅ | Direct Supabase connection (for Prisma migrations) |
| `JWT_ACCESS_SECRET` | ✅ | Min 32 random chars — signs access tokens |
| `JWT_REFRESH_SECRET` | ✅ | Min 32 random chars — signs refresh tokens |
| `CORS_ORIGIN` | ✅ | Comma-separated allowed origins (e.g., `https://mindbloom-app-two.vercel.app,http://localhost:19006`) |
| `NODE_ENV` | ✅ | `production` on Render |
| `GEMINI_API_KEY` | Optional | Enables Aurora AI companion replies |
| `RESEND_API_KEY` | Optional | Enables email OTP delivery |
| `AFRICASTALKING_API_KEY` | Optional | Enables SMS OTP for Kenyan phone numbers |

### Frontend (Vercel)

| Variable | Required | Description |
|----------|----------|-------------|
| `EXPO_PUBLIC_API_URL` | ✅ | Backend base URL ending in `/api/v1` |

---

## Running the Test Suite

```bash
cd backend
npm run lint        # ESLint — zero lint errors
npm run typecheck   # tsc --noEmit — zero type errors
npm run build       # Compile TypeScript to dist/
npm test            # 23 integration tests (Node.js built-in test runner)
```

All 23 tests pass against the live Supabase database. Tests cover:
- Auth: register, login, token refresh, logout, duplicate prevention, weak password rejection
- Journal CRUD: create, list, get, update, delete, ownership enforcement
- Arcade: session save/update/delete, favourites toggle
- Community: space list, join/leave, message CRUD, reactions, reports
- Security: rate limiting, role guard (403 for non-admin on research endpoint)

---

## Frontend Folder Structure

```
frontend/src/
├── components/      # Shared UI components (Button, Modal, Card, etc.)
├── constants/       # App-wide constants (colors, fonts, layout)
├── core/            # Auth context, API client setup (Axios instance)
├── features/        # Feature-scoped hooks and logic
├── hooks/           # Custom React hooks (useAuth, useMood, useArcade, etc.)
├── navigation/      # React Navigation stack & tab definitions
├── screens/         # Screen components organized by feature
│   ├── auth/        # Welcome, Signup, Login, ForgotPassword, VerifyOTP
│   ├── home/        # HomeScreen, CompanionSection, MoodCheckIn
│   ├── journal/     # JournalScreen, MoodHistory, MoodDetail
│   ├── arcade/      # ArcadeScreen, game components
│   ├── chill-space/ # ChillSpace, Memes, Stories
│   ├── community/   # CommunityScreen, Baraza circles, chat
│   └── profile/     # ProfileScreen, Settings, DiscreetMode
├── services/        # API service classes (AuthService, JournalService, etc.)
├── store/           # Zustand global state stores
├── theme/           # Design tokens (colors, typography, spacing)
└── utils/           # Utility functions (passwordRules, formatDate, etc.)
```

Each screen has a co-located `.styles.js` file — styles are extracted from JSX for clean separation of concerns.

---

## Backend Folder Structure

```
backend/src/
├── config/          # env.ts (Zod-validated), database.ts (Prisma client), constants.ts
├── middleware/       # auth.middleware.ts, roleGuard.ts, rateLimiter.ts, validate.middleware.ts
├── modules/          # Feature modules (each has .routes, .controller, .service, .schema)
│   ├── auth/        # Registration, login, token refresh, OTP
│   ├── user/        # Profile management, discreet mode, PIN
│   ├── journal/     # Mood check-ins (full CRUD)
│   ├── arcade/      # Game sessions + favourites (full CRUD)
│   ├── community/   # Spaces, chat, wins, events, stories, moderation
│   ├── aurora/      # Gemini AI proxy
│   └── chill/       # Wellness resources
├── routes/          # index.ts — central router mounts all module routes
├── services/        # Cross-cutting services (circleStream SSE, notifications, storage)
├── types/           # TypeScript type definitions + Express augmentation (req.user)
└── utils/           # response.ts, errors.ts, pagination.ts, contentFilter.ts, contact.ts
```

This structure follows the **feature module pattern**: every module owns its own routes, controller, service, and schema. The controller handles HTTP concerns only; business logic lives in the service; Zod schemas enforce input shapes at the route level via `validate.middleware.ts`.
