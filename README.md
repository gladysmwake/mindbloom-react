# MindBloom 🌿 — Full-Stack Mental Wellness Sanctuary

> **"Polepole, your pace. A little breathing room, a little more belonging."**
>
> A digital mental health companion for East African youth, combining mood check-ins, calming games, encrypted journaling, cohort-safe peer circles (Baraza), and an AI reflection companion (Aurora).

---

## 🔗 Repository & Live Deployments

| | Link |
|--|------|
| 🌐 **Live Web App** | https://mindbloom-app-two.vercel.app |
| 🔧 **Live Backend API** | https://mainrepo-backend.onrender.com/api/v1 |
| ❤️ **Health Check** | https://mainrepo-backend.onrender.com/api/v1/health |
| 📦 **Full-Stack Monorepo** | https://github.com/gladysmwake/mindbloom-react *(this repo)* |
| 🖥️ **Frontend Repo** | https://github.com/minblooom/main-repo |
| ⚙️ **Backend Repo** | https://github.com/minblooom/mainrepo-backend |

> **Note:** The first request after the Render backend wakes from inactivity may take ~30 seconds. Subsequent requests are fast.

---

## 📂 Repository Structure

```
mindbloom-react/
├── frontend/           # React Native + Expo Web client
│   ├── src/
│   │   ├── screens/    # Feature screens (auth, home, journal, arcade, community, profile)
│   │   ├── components/ # Shared UI components
│   │   ├── services/   # API service classes (Axios)
│   │   ├── hooks/      # Custom React hooks
│   │   ├── navigation/ # React Navigation stack + tab configs
│   │   ├── store/      # Zustand global state
│   │   ├── theme/      # Design tokens (colors, typography, spacing)
│   │   └── utils/      # Shared utilities (passwordRules, formatDate, etc.)
│   ├── assets/         # Images, fonts, companion artwork
│   ├── App.js          # Entry point (asset preloading + navigator)
│   └── app.json        # Expo config (web, iOS, Android)
│
├── backend/            # Node.js + Express + TypeScript REST API
│   ├── src/
│   │   ├── modules/    # Feature modules: auth, user, journal, arcade, community, aurora, chill
│   │   ├── middleware/ # auth, roleGuard, rateLimiter, validate
│   │   ├── config/     # env validation, Prisma client, constants
│   │   ├── services/   # SSE circle stream, notifications, storage
│   │   ├── utils/      # response, errors, pagination, contentFilter
│   │   └── types/      # TypeScript types + Express augmentation
│   ├── prisma/
│   │   └── schema.prisma   # Database schema (12 models)
│   ├── tests/          # 23 integration tests
│   └── scripts/        # Seed scripts (community spaces)
│
└── docs/
    ├── 01-PROJECT-OVERVIEW-AND-LINKS.md   # Architecture, auth flow, DB schema map
    ├── 02-API-ROUTES-REFERENCE.md         # All 40+ endpoints with descriptions
    ├── 03-DATABASE-SCHEMA.sql             # DrawSQL-importable ER diagram SQL
    └── 04-ARCHITECTURE-AND-QNA.md         # Design decisions Q&A, folder structures
```

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| React Native + Expo SDK 57 | Cross-platform (iOS, Android, Web) UI |
| React Navigation v7 | Stack + Tab navigation with auth gating |
| Axios | HTTP client with token interceptor |
| Zustand | Lightweight global state management |
| `expo-secure-store` | Encrypted token storage on native |
| `AsyncStorage` | Token storage on web |
| `expo-audio` | In-app soundscapes and game audio |

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js + Express.js | HTTP server framework |
| TypeScript (ES2022) | Type-safe code, compile-time error catching |
| Prisma ORM | Type-safe PostgreSQL queries, schema migrations |
| PostgreSQL 15 (Supabase) | Relational database, 12 tables |
| Zod | Runtime input validation at all API boundaries |
| Argon2id | Password hashing (memory-hard, GPU-resistant) |
| JWT (HS256) | Short-lived access tokens + rotating refresh tokens |
| Helmet | HTTP security headers (HSTS, XSS, CSP, etc.) |
| express-rate-limit | Per-IP rate limiting on all endpoints |
| Server-Sent Events (SSE) | Real-time Baraza circle chat |
| Node.js test runner | 23 integration tests (no extra test framework needed) |

### External APIs
| API | Purpose |
|-----|---------|
| Google Gemini | Aurora AI companion replies (backend-proxied) |
| Resend | Transactional email OTP delivery |
| Africa's Talking | SMS OTP for Kenyan phone numbers |
| Open-Meteo | Weather data for home screen context |
| Quotable API | Daily wellness quotes |

---

## 🚀 Setup & Run Instructions

### Prerequisites
- Node.js v18+ (v22 recommended)
- npm v9+

### 1. Start the Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `.env`:
```env
DATABASE_URL="postgresql://..."      # Supabase pooled connection string
DIRECT_URL="postgresql://..."        # Supabase direct connection (for migrations)
JWT_ACCESS_SECRET="<32+ random chars>"
JWT_REFRESH_SECRET="<32+ random chars>"
CORS_ORIGIN="http://localhost:19006"
NODE_ENV="development"
# Optional: GEMINI_API_KEY, RESEND_API_KEY, AFRICASTALKING_API_KEY
```

```bash
npm run db:generate     # Generate Prisma client
npm run dev             # API available at http://localhost:5000/api/v1
```

### 2. Start the Frontend

```bash
cd frontend
npm install
# Create frontend/.env:
# EXPO_PUBLIC_API_URL=http://localhost:5000/api/v1
npx expo start --web   # Web: http://localhost:19006
```

### 3. Run Tests

```bash
cd backend
npm run lint && npm run typecheck && npm run build && npm test
# Expected: 23 passed, 0 failed
```

### 4. Seed Community Spaces (optional)

```bash
cd backend
npm run seed:community   # Seeds 19 Baraza circle spaces
```

---

## ✨ Features & Functionality

### 🔐 Authentication & Security
- Register with nickname, email or phone, password, age band, and gender
- Login with email/phone + password → receives short-lived access token + rotating refresh token
- Password strength enforced at both backend (Zod) and frontend (live checklist): min 8 chars, uppercase, lowercase, number, special character
- OTP-based contact verification (email via Resend, SMS via Africa's Talking)
- Password reset via OTP
- Safe sign-out: revokes all refresh tokens on the server before clearing local storage

### 📓 Mood Journal (Full CRUD)
- Log daily mood check-ins with score (1–10), mood label, energy level, triggers, tools used, and optional note
- View paginated mood history
- Edit and delete your own check-ins
- Private journal diaries stay **100% on-device** (never uploaded)

### 🎮 Blooms Arcade
- Personalized therapeutic game catalog (tailored by age band and primary struggles)
- Pause and resume game sessions with serialized state
- Toggle game favourites
- Games: Bubble Breathing, Night Stargazer, Small Sparks, Grounding 5-4-3-2-1, Thought Detective, Worry Tree, and more

### 🌿 Community Sanctuary (Baraza)
- Age-cohort-isolated peer circles (13–17, 18–24, 25+, universal)
- Optional gender-aligned circles
- 12-member cap with automatic overflow circle creation
- 24-hour ephemeral circle chat with live SSE streaming
- Message reactions (hugs, hearts, pray, green)
- Crisis safety filter + message reporting + moderator queue
- Community Small Wins (immutable celebrations with cheers)
- Anonymous community stories scoped to age cohort
- Wellness event RSVPs with pass codes

### 🤖 Aurora AI Companion
- Warm, empathetic AI reflection companion powered by Google Gemini
- Backend-proxied: API key never exposed to the client
- Context-aware: sends up to 6 recent turns to Gemini for coherent multi-turn conversation

### 🌙 Chill Space
- Meme-therapy content (uplifting mental health memes)
- Peer community stories
- Themed wellness events

### 👤 Profile & Privacy
- Update nickname, avatar, bio, struggles (max 3), and interests (max 5)
- **Discreet Privacy Shield**: app disguises itself as "Study Notes" on shared family devices
- Optional 4-digit security PIN with rate-limited verification
- Age band locked after registration (prevents cohort-hopping)

---

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [`docs/01-PROJECT-OVERVIEW-AND-LINKS.md`](docs/01-PROJECT-OVERVIEW-AND-LINKS.md) | Architecture diagram, auth flow, security layers, DB table map, East African design decisions |
| [`docs/02-API-ROUTES-REFERENCE.md`](docs/02-API-ROUTES-REFERENCE.md) | All 40+ API endpoints with methods, auth requirements, descriptions, response envelopes |
| [`docs/03-DATABASE-SCHEMA.sql`](docs/03-DATABASE-SCHEMA.sql) | DrawSQL-importable SQL for ER diagram visualization |
| [`docs/04-ARCHITECTURE-AND-QNA.md`](docs/04-ARCHITECTURE-AND-QNA.md) | Design decision Q&A: why SSE, why Argon2id, how cohort isolation works, etc. |
| [`backend/README.md`](backend/README.md) | Backend-specific setup, all API routes, test instructions, environment variables |
| [`frontend/README.md`](frontend/README.md) | Frontend-specific setup, screen map, navigation structure |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Dev environment setup, coding standards, commit conventions, security notes |

---

## 🗄️ Database (12 Tables)

`User` · `RefreshToken` · `OtpCode` · `MoodCheckIn` · `GameSession` · `FavouriteGame` · `CommunitySpace` · `SmallWin` · `CircleMessage` · `EventRsvp` · `MessageReport` · `Story`

Full schema: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) | DrawSQL SQL: [`docs/03-DATABASE-SCHEMA.sql`](docs/03-DATABASE-SCHEMA.sql)

---

## 🧪 Testing

The backend has **23 integration tests** covering:
- Auth: register, login, token refresh/rotation, logout, duplicate prevention, weak password rejection
- Journal CRUD: create, read (paginated), read-by-id, update, delete — with owner enforcement
- Arcade: session save, update, delete, favourites
- Community: space listing, join/leave, circle messages CRUD, reactions, reports
- Security: role guard (403 for non-admin on research endpoint), rate limiting

```bash
cd backend && npm test
# ✓ 23 tests pass
```

---

## 🔒 Security Notes

- `.env` files are gitignored — secrets managed via Vercel and Render environment dashboards
- All DB queries via Prisma parameterized queries — zero SQL injection surface
- Tokens are Bearer JWTs, never cookies (avoids cross-domain third-party cookie issues)
- Content safety filter on all community-generated content
- Role-based access control on moderation and research endpoints

---

*Built with ❤️ for Moringa School Project 3 — Full-Stack Application with Auth*
