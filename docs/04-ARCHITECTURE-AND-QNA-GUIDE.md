# MindBloom — Architecture, Terminology & Presentation Q&A Guide

## 3-Tier Architecture
1. **Frontend (`frontend/`) — Vercel (Web) & Expo (Android APK / iOS)**
2. **Backend (`mainrepo-backend/`) — Render (Node.js + Express + TypeScript)**
3. **Database — Supabase PostgreSQL (via Prisma ORM)**

## Key Terminologies
- **JWT & Refresh Token Rotation:** Short-lived Access Token (`Authorization: Bearer`) + rotating Refresh Token stored in PostgreSQL (`RefreshToken` table).
- **Argon2id:** Memory-hard password hashing; plain-text passwords are never stored.
- **Prisma ORM:** Type-safe parameterized SQL queries (prevents SQL injection).
- **Zod:** Request body/query validation middleware returning `422` on invalid input.
- **IDOR Protection:** Every user-owned `GET`/`PATCH`/`DELETE` route filters by `req.user.userId`.
- **RBAC (`roleGuard.ts`):** Restricts moderator/admin routes (`403 Forbidden` for regular `MEMBER`s).
- **SSE (`EventSource`):** Real-time Baraza circle chat updates over HTTP without WebSocket overhead.
- **On-Device Encryption (`encryptedStorage.js`):** Journals and Aurora chats stay encrypted locally (`XChaCha20-Poly1305` on native, `AES-GCM` on web).

## Why These Technologies Were Chosen
- **React Native + Expo** instead of Web-only React: one codebase powers Web + Android APK/iOS with native `SecureStore` & audio.
- **Express + TypeScript** instead of Flask: shared JS/TS ecosystem with frontend, async SSE support, and compile-time type safety.
- **PostgreSQL + Prisma** instead of MongoDB: relational foreign keys, cascades, and SQL injection safety.
- **Bearer Tokens + `SecureStore`** instead of cookies: works natively in Android APKs and avoids cross-domain third-party cookie blocking (`vercel.app` <-> `onrender.com`).
