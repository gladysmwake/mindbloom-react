# MindBloom — Project Overview, Links & Completeness

## Repositories & Live Deployments
- **Combined Full-Stack Repository:** https://github.com/gladysmwake/mindbloom-react
- **Frontend Repository:** https://github.com/minblooom/main-repo (`frontend/`)
- **Backend Repository:** https://github.com/minblooom/mainrepo-backend (`mainrepo-backend/`)
- **Live Web App (Vercel):** https://mindbloom-app-two.vercel.app
- **Live Backend API (Render):** https://mainrepo-backend.onrender.com/api/v1/health

## Folder Map (`c:\Users\Admin\Downloads\mental254\`)
- `frontend/` — React Native / Expo Web client app (Vercel)
- `mainrepo-backend/` — Node.js + Express + TypeScript + Prisma REST API (Render)
- `mindbloom-project-docs/` — Submission pitch, DrawSQL schema, and presentation Q&A guide

## Completeness Status
- **Authentication & Authorization:** Complete (`register`, `login`, `refresh`, `logout`, OTP password reset, strong password rules, Argon2id, `HS256` JWTs, IDOR ownership checks, RBAC `MODERATOR`/`ADMIN` guards, age-cohort isolation). **23/23** backend tests passing.
- **Database & Full CRUD:** Complete (12 PostgreSQL tables on Supabase via Prisma; full CRUD + pagination on Mood Check-Ins and Blooms Arcade, plus Community Spaces, Circle Chat with live SSE, Small Wins, Event RSVPs, Message Reports, and Stories).
- **Frontend & UX:** Complete (responsive web & mobile layouts, separated `.styles.js` files across all components, optimized companion cutouts, encrypted on-device journals, offline-capable calming games, and Aurora AI).
- **Known Limitations / Notes:**
  - Render free tier takes ~30–40s to wake on the first request after idle.
  - Signup OTP verification is intentionally skipped for smooth onboarding (password-reset OTP uses configured email/SMS providers).
  - In-app account deletion and full account export are not yet implemented.
