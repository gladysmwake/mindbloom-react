# MindBloom Backend (`mainrepo-backend`) 🌿

Backend REST API and privacy-preserving sync engine for **MindBloom** — a digital mental health sanctuary for East African youth.

## 🔗 Repositories & Live Deployments

- **Backend Repository:** [minblooom/mainrepo-backend](https://github.com/minblooom/mainrepo-backend)
- **Frontend Repository:** [minblooom/main-repo](https://github.com/minblooom/main-repo)
- **Live Backend API (Render):** https://mainrepo-backend.onrender.com/api/v1/health
- **Live Web App (Vercel):** https://mindbloom-app-two.vercel.app

## Overview of Core Functionality

1. **Authentication & Session Security**: Registration, login (email/phone/nickname), rotating refresh tokens (`HS256` pinned JWTs + Argon2id password hashing + constant-time login checks), and logout token revocation.
2. **User Profile & Discreet Mode**: Profile management (with immutable age cohort `ageBand` locked after registration), 4-digit PIN verification (rate-limited), and Discreet Privacy Shield settings.
3. **Mood & Telemetry Check-Ins (Full CRUD + Pagination)**: Authenticated users can log, view (paginated), inspect, update, and delete their own mood check-ins; staff/moderators can view anonymized aggregate insights. Private journal diaries stay encrypted on-device.
4. **Blooms Arcade (Full CRUD + Pagination)**: Personalized therapeutic + universal game catalog, paginated paused game checkpoints, state updates, dismissal, and favourites.
5. **Community Sanctuary (`/community`)**:
   - **Baraza Spaces**: Cohort-isolated (`13-17`, `18-24`, `25+`, `all`) & gender-aligned peer spaces with automatic 12-member cap overflow (`_part2` sibling circles), join/leave, and a 19-space seed script (`npm run seed:community`).
   - **Baraza Circle Chat**: Ephemeral 24-hour circle messaging (list, create, owner-scoped edit/delete, reactions, safety crisis filter, user reporting, moderator queue, and live SSE streaming).
   - **Community Small Wins (Immutable + Pagination)**: Celebrate and cheer Small Wins with paginated feeds (immutable by design — no edit or delete).
   - **Wellness Event RSVPs & Community Stories**: Toggle event RSVPs with pass codes, and share/like anonymous age-cohort-scoped community stories.

---

## Technologies Used

- **Runtime & Language:** Node.js + TypeScript (`ES2022` / `NodeNext`)
- **Framework:** Express.js
- **Database & ORM:** PostgreSQL + Prisma ORM
- **Validation & Security:** Zod, `argon2`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`
- **Testing:** Node.js built-in test runner (`tsx --test`)

---

## Setup & Run Instructions

1. Navigate to the backend directory:
   ```bash
   cd mainrepo-backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL`, `JWT_ACCESS_SECRET` (min 32 random chars), `JWT_REFRESH_SECRET` (min 32 random chars), and `CORS_ORIGIN`.
   For production email OTP delivery, configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` with a sender domain verified by Resend. For Africa's Talking SMS, set `AFRICASTALKING_API_KEY` and `AFRICASTALKING_USERNAME` in Render; optionally set `AFRICASTALKING_SENDER_ID` after Africa's Talking has approved your sender ID. The backend sends Kenyan phone numbers in international format using Africa's Talking's SMS API. To test against their sandbox, set `AFRICASTALKING_USERNAME=sandbox` and `AFRICASTALKING_API_URL=https://api.sandbox.africastalking.com/version1/messaging`; use the live API URL for production (the default). Alternatively, `OTP_WEBHOOK_URL` remains available for a custom SMS provider. Never put SMS credentials in the frontend or commit them. Add the exact Vercel app origin(s) to `CORS_ORIGIN` and set `EXPO_PUBLIC_API_URL` in the Vercel project to the Render API URL ending in `/api/v1`.

   To enable Aurora's live AI replies, create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey), then add `GEMINI_API_KEY` to the Render backend service's Environment settings and redeploy. The backend defaults to `GEMINI_MODEL=gemini-3.5-flash-lite`; set that variable only if you choose another currently supported model. Never put the key in Vercel, the frontend, or source control. Aurora sends the current message and up to 6 recent messages to Gemini to generate replies. The backend does not persist chat transcripts in the account database, but Google processes the request; review Google's current terms and your privacy/consent requirements before enabling this for real users, especially minors.

   Contact OTP verification is temporarily disabled during signup for both email and phone contacts. Email syntax and domain MX records are checked, but this does not prove that the specific inbox exists or belongs to the user. Accounts receive a session immediately. Password-reset OTP remains enabled and still uses the configured email delivery provider.
4. Provision the Supabase database. This repository does not yet contain a Prisma migration history, so do not run `prisma migrate dev` against production. In the Supabase SQL Editor, run these scripts in order:
   - `prisma/supabase_migration.sql` (initial tables and enums)
   - `prisma/supabase_sync_latest.sql` (incremental tables, including `CommunitySpace`)

   For an existing database, run the incremental sync script to add any missing tables. Then generate Prisma Client and seed any missing default circles:
   ```bash
   npm run db:generate
   npm run seed:community
   ```
   `seed:community` only inserts circles whose slugs are not already present. The server also applies a small set of additive compatibility columns and creates `Story` on startup; that is not a replacement for the SQL setup scripts.
5. Start the server or run tests:
   ```bash
   # Development server (http://localhost:5000)
   npm run dev

   # Validate Prisma schema and compile TypeScript
   npx prisma validate
   npm run build

   # Backend tests
   npm test
   ```

### Running Backend + Frontend Together & Verifying

1. **Start the Backend** (Terminal 1, in `mainrepo-backend`):
   ```bash
   npm run dev
   ```
   Verify the API is online:
   ```bash
   curl http://localhost:5000/api/v1/health
   # Expected: {"status":"online","sanctuary":"MindBloom API","version":"1.0.0",...}
   ```
2. **Start the Frontend** (Terminal 2, in `frontend`):
   ```bash
   cd ../frontend
   npm install
   npm run web   # or npm run dev / npm run android / npm run ios
   ```
   In development (`NODE_ENV !== 'production'`), `frontend/src/core/api/client.js` points to `http://localhost:5000/api/v1` (Web/iOS) or `http://10.0.2.2:5000/api/v1` (Android emulator). Production uses `EXPO_PUBLIC_API_URL` or the deployed Render API URL.
   > Make sure `CORS_ORIGIN` in the backend `.env` includes your Expo web origin (e.g. `http://localhost:8081`).
3. **Verify End-to-End**:
   - **Auth**: Register or log in via the app and confirm tokens are stored without network/CORS errors in the browser console or Metro terminal.
   - **Community Spaces**: Open the Community screen and check the backend terminal for `GET /api/v1/community/spaces` returning `200` with spaces filtered to your account's age cohort (`13-17`, `18-24`, `25+`, or `all`).
   - **Join / Leave & Chat**: Join a Baraza circle (`POST /api/v1/community/spaces/:spaceId/join`), send/edit/react/delete a message, or post a Small Win and confirm `200`/`201` responses in the backend logs and UI updates in the app.

### Deployment and database checks

- Render sits behind one trusted proxy hop. Production configures Express to trust that hop so rate limits use the forwarded client address instead of treating all users as the Render proxy.
- The Render health endpoint confirms the API process is responding; it does not by itself prove every database table or authenticated feature works.
- To check that the database has the Baraza table, run `SELECT to_regclass('public."CommunitySpace"');` in the Supabase SQL Editor. The expected result is `CommunitySpace`. If it is missing, apply `prisma/supabase_sync_latest.sql`, then run `npm run seed:community` from an environment connected to the same database.
- A successful Prisma connection does not establish that the database schema is complete. Validate the schema (`npx prisma validate`), check required tables, and smoke-test authenticated routes after deployment.

---

## API Endpoints Reference

Base URL: `/api/v1`

### Health
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/health` | No | API health status check |

### Authentication (`/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | No | Register a new account (rate-limited) |
| `POST` | `/auth/login` | No | Login with nickname, email, or phone (rate-limited) |
| `POST` | `/auth/refresh` | No | Rotate refresh token & issue new token pair |
| `POST` | `/auth/logout` | Yes | Revoke user refresh tokens |

### User & Privacy (`/user`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/user/me` | Yes | Get authenticated user profile |
| `PATCH` | `/user/profile` | Yes | Update nickname, avatar, bio, up to 3 primary struggles, or up to 5 interests (`ageBand` and gender are immutable) |
| `PATCH` | `/user/discreet-privacy` | Yes | Configure Discreet Privacy Shield & PIN |
| `POST` | `/user/verify-pin` | Yes | Verify 4-digit security PIN (rate-limited: 5 req/15 min) |

### Mood Check-Ins (`/journal`) — Full CRUD + Pagination
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/journal/mood` | Yes | Log a new mood check-in |
| `GET` | `/journal/mood/history?page=1&per_page=10` | Yes | Get paginated mood history for authenticated user |
| `GET` | `/journal/mood/:id` | Yes | Get a specific mood check-in (owner-only) |
| `PATCH` | `/journal/mood/:id` | Yes | Update a mood check-in (owner-only) |
| `DELETE` | `/journal/mood/:id` | Yes | Delete a mood check-in (owner-only) |
| `GET` | `/journal/research-insights` | Role (`ADMIN`/`MODERATOR`) | Anonymized aggregate mood insights |

### Blooms Arcade (`/arcade`) — Full CRUD + Pagination
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/arcade/catalog` | Yes | Get tailored therapeutic + universal game catalog |
| `GET` | `/arcade/sessions?page=1&per_page=10` | Yes | List paginated paused game checkpoints |
| `POST` | `/arcade/save-state` | Yes | Create or upsert a game checkpoint |
| `PATCH` | `/arcade/sessions/:gameId` | Yes | Update an existing game session (owner-only) |
| `DELETE` | `/arcade/sessions/:gameId` | Yes | Dismiss a paused game session (owner-only) |
| `GET` | `/arcade/favourites` | Yes | List favourite game IDs |
| `POST` | `/arcade/favourites/toggle` | Yes | Toggle a game favourite |

### Community Sanctuary (`/community`)

#### Baraza Spaces (Cohort-Isolated & Overflow-Managed)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/community/spaces` | Yes | List spaces filtered to the user's age cohort (plus `all`) |
| `GET` | `/community/spaces/:spaceId` | Yes | Get a single space (returns `403 COHORT_LOCKED` if cohort/gender restricted) |
| `POST` | `/community/spaces/:spaceId/join` | Yes | Join a circle (enforces cohort/gender; auto-spawns `_part2` at 12-member cap) |
| `DELETE` | `/community/spaces/:spaceId/join` | Yes | Leave a circle and decrement `memberCount` |

#### Baraza Circle Chat (24h Ephemeral + Live SSE)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/community/circles/:circleId/messages?page=1&per_page=30` | Yes | List paginated messages from the last 24 hours |
| `GET` | `/community/circles/:circleId/stream` | Yes | Subscribe to live SSE updates (`?token=` supported for `EventSource`) |
| `POST` | `/community/circles/:circleId/messages` | Yes | Post a text/voice-note message (rate-limited + crisis safety filter) |
| `PATCH` | `/community/circles/:circleId/messages/:msgId` | Yes | Edit own message (owner-only, rate-limited) |
| `DELETE` | `/community/circles/:circleId/messages/:msgId` | Yes | Delete own message (owner-only) |
| `POST` | `/community/circles/:circleId/messages/:msgId/react` | Yes | Toggle reaction (`hugs`, `hearts`, `pray`, `green`) |
| `POST` | `/community/circles/:circleId/messages/:msgId/report` | Yes | Report a message (`safety`, `harassment`, `spam`, `self_harm`, `other`) |

#### Moderation Queue
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/community/reports` | Role (`ADMIN`/`MODERATOR`) | List reported circle messages |
| `PATCH` | `/community/reports/:reportId` | Role (`ADMIN`/`MODERATOR`) | Dismiss report or remove reported message |

#### Community Small Wins (Immutable + Pagination)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/community/wins?page=1&per_page=10` | Yes | List paginated public & user Small Wins |
| `POST` | `/community/wins` | Yes | Create an immutable Small Win (rate-limited + safety filtered) |
| `POST` | `/community/wins/:id/cheer` | Yes | Increment cheer count on a visible Small Win |

#### Wellness Event RSVPs & Community Stories
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/community/events/rsvps` | Yes | Get RSVP counts and user's pass codes |
| `POST` | `/community/events/:eventId/rsvp` | Yes | Toggle RSVP for an event |
| `GET` | `/community/stories` | Yes | List anonymous stories scoped to user's age cohort |
| `POST` | `/community/stories` | Yes | Share an anonymous story (rate-limited + safety filtered) |
| `POST` | `/community/stories/:storyId/like` | Yes | Like a community story |
