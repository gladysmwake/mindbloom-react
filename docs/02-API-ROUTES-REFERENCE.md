# MindBloom — Full API Routes Reference

Base URL (production): `https://mainrepo-backend.onrender.com/api/v1`
Base URL (local dev): `http://localhost:5000/api/v1`

> All protected endpoints require `Authorization: Bearer <accessToken>` header.
> SSE stream endpoint also accepts `?token=<accessToken>` for EventSource compatibility.

---

## 🔒 Authentication (`/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `POST` | `/auth/register` | No | Register with nickname, contact (email/phone), password, ageBand, gender |
| `POST` | `/auth/login` | No | Login with contact+password → `{accessToken, refreshToken, user}` |
| `POST` | `/auth/refresh` | No | Rotate refresh token → new `{accessToken, refreshToken}` |
| `POST` | `/auth/logout` | Yes | Revoke all refresh tokens for the authenticated user |
| `POST` | `/auth/request-otp` | No | Request OTP to verify email/phone contact |
| `POST` | `/auth/verify-otp` | No | Verify OTP code |
| `POST` | `/auth/forgot-password` | No | Request password-reset OTP |
| `POST` | `/auth/reset-password` | No | Reset password with OTP token |

---

## 👤 User & Privacy (`/user`)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/user/me` | Yes | Fetch authenticated user's full profile |
| `PATCH` | `/user/profile` | Yes | Update nickname, avatarId, bio, primaryStruggles (max 3), interests (max 5) |
| `PATCH` | `/user/discreet-privacy` | Yes | Configure Discreet Privacy Shield settings + PIN |
| `POST` | `/user/verify-pin` | Yes | Verify 4-digit security PIN (rate-limited: 5 req / 15 min) |

---

## 📓 Mood Journal (`/journal`) — Full CRUD + Pagination

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `POST` | `/journal/mood` | Yes | Log a mood check-in (score 1–10, label, energy, triggers[], toolsUsed[], note) |
| `GET` | `/journal/mood/history` | Yes | Paginated mood history (`?page=1&per_page=10`) |
| `GET` | `/journal/mood/:id` | Yes | Get a specific check-in (owner-only, 404 if not found) |
| `PATCH` | `/journal/mood/:id` | Yes | Update a check-in (owner-only) |
| `DELETE` | `/journal/mood/:id` | Yes | Delete a check-in (owner-only) |
| `GET` | `/journal/research-insights` | ADMIN/MOD | Anonymized aggregate mood insights for researchers |

---

## 🎮 Blooms Arcade (`/arcade`) — Full CRUD + Pagination

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/arcade/catalog` | Yes | Personalized therapeutic + universal game catalog (tailored by ageBand + primaryStruggles) |
| `GET` | `/arcade/sessions` | Yes | Paginated paused game checkpoints (`?page=1&per_page=10`) |
| `POST` | `/arcade/save-state` | Yes | Create or upsert a game checkpoint with serialized state (JSON) |
| `PATCH` | `/arcade/sessions/:gameId` | Yes | Update a checkpoint (owner-only) |
| `DELETE` | `/arcade/sessions/:gameId` | Yes | Dismiss/delete a checkpoint (owner-only) |
| `GET` | `/arcade/favourites` | Yes | List user's favourite game IDs |
| `POST` | `/arcade/favourites/toggle` | Yes | Toggle a game as favourite |

---

## 🌿 Community Sanctuary (`/community`)

### Baraza Spaces (Cohort-Isolated Circles)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/community/spaces` | Yes | List circles filtered to user's age cohort + universal (`all`) circles |
| `GET` | `/community/spaces/:spaceId` | Yes | Get a single space (403 COHORT_LOCKED if cohort/gender restricted) |
| `POST` | `/community/spaces/:spaceId/join` | Yes | Join a circle (enforces cohort/gender; auto-spawns `_part2` sibling at 12-member cap) |
| `DELETE` | `/community/spaces/:spaceId/join` | Yes | Leave a circle (decrements memberCount) |

### Baraza Circle Chat (24h Ephemeral + Live SSE)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/community/circles/:circleId/messages` | Yes | Paginated messages from last 24 hours (`?page=1&per_page=30`) |
| `GET` | `/community/circles/:circleId/stream` | Yes | SSE stream for live updates (`?token=` supported for EventSource) |
| `POST` | `/community/circles/:circleId/messages` | Yes | Post a message (rate-limited + crisis safety filter) |
| `PATCH` | `/community/circles/:circleId/messages/:msgId` | Yes | Edit own message (owner-only, rate-limited) |
| `DELETE` | `/community/circles/:circleId/messages/:msgId` | Yes | Delete own message (owner-only) |
| `POST` | `/community/circles/:circleId/messages/:msgId/react` | Yes | Toggle reaction (hugs / hearts / pray / green) |
| `POST` | `/community/circles/:circleId/messages/:msgId/report` | Yes | Report a message (safety / harassment / spam / self_harm / other) |

### Moderation Queue (Staff Only)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/community/reports` | ADMIN/MOD | List all reported messages |
| `PATCH` | `/community/reports/:reportId` | ADMIN/MOD | Dismiss report or remove reported message |

### Small Wins (Immutable + Pagination)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/community/wins` | Yes | Paginated public + user small wins (`?page=1&per_page=10`) |
| `POST` | `/community/wins` | Yes | Create an immutable small win (rate-limited + safety filtered) |
| `POST` | `/community/wins/:id/cheer` | Yes | Increment cheer count |

### Events & Stories

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/community/events/rsvps` | Yes | RSVP counts + user's event pass codes |
| `POST` | `/community/events/:eventId/rsvp` | Yes | Toggle RSVP for an event |
| `GET` | `/community/stories` | Yes | Age-cohort-scoped anonymous community stories |
| `POST` | `/community/stories` | Yes | Share an anonymous story (rate-limited + safety filtered) |
| `POST` | `/community/stories/:storyId/like` | Yes | Like a community story |

---

## 🤖 Aurora AI Companion (`/aurora`)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `POST` | `/aurora/chat` | Yes | Send a message; backend proxies to Gemini API with up to 6 turns of context |

> Aurora uses Google Gemini on the backend. Set `GEMINI_API_KEY` in Render environment variables. Never put the key in the frontend.

---

## 🌙 Chill Space (`/chill`)

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/chill/resources` | Yes | Curated wellness resources (breathing exercises, meditations, quotes) |

---

## ❤️ Health

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| `GET` | `/health` | No | Liveness probe → `{status: "online", sanctuary: "MindBloom API", version: "1.0.0"}` |

---

## 📄 Standard Response Envelopes

### Success
```json
{
  "success": true,
  "data": { ... },
  "message": "..."
}
```

### Paginated Success
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "perPage": 10,
    "total": 42,
    "totalPages": 5,
    "hasMore": true
  }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "message": "Human-readable description",
    "code": "MACHINE_READABLE_CODE",
    "details": null
  }
}
```

### Common Error Codes

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `VALIDATION_ERROR` | Zod schema validation failed |
| 401 | `AUTH_REQUIRED` | Missing Authorization header |
| 401 | `TOKEN_EXPIRED` | Access token expired — call `/auth/refresh` |
| 401 | `INVALID_TOKEN` | Malformed or tampered token |
| 403 | `FORBIDDEN` | Authenticated but insufficient role |
| 403 | `COHORT_LOCKED` | Circle restricted to a different age cohort |
| 404 | `NOT_FOUND` | Resource does not exist or owner mismatch |
| 409 | `CONFLICT` | Duplicate resource (e.g., already joined circle) |
| 422 | `UNPROCESSABLE` | Business rule violation (e.g., weak password) |
| 429 | `RATE_LIMITED` | Too many requests — back off and retry |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected error (details logged server-side only) |
