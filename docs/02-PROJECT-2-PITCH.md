# Project 2 Pitch: MindBloom — Full-Stack Mental Wellness & Daily Check-In Platform

**Phase 2 Scope:** Extending the Phase 1 MindBloom React/Expo frontend with a dedicated backend API, relational PostgreSQL database, user authentication, and persistent, user-owned data.

## 1. Business Problem Scenario

### The Problem
Young people and university students balancing academic deadlines, work pressure, and personal stress often struggle to consistently track their emotional well-being, daily habits, and coping routines. In Phase 1, MindBloom provided a responsive client-side interface for mood check-ins, calming mini-games, and external wellness resources, but data was limited to local device storage and external public APIs. Without user accounts and a persistent backend database, users lose their mood history across devices, cannot manage or edit their personal records reliably, and cannot safely interact with peers in a structured, moderated space.

### Target Users & Daily Frustrations
- **Primary Users:** Youth (`13–17`) and young adults (`18+`) across East Africa (students, early-career professionals, and young creatives).
- **Daily Frustrations:**
  - Existing wellness apps feel overly clinical, expensive, or culturally disconnected.
  - Switching between separate apps for mood tracking, journaling, calming exercises, and peer support creates friction and causes users to abandon the habit.
  - Lack of privacy controls and age-appropriate boundaries makes sharing or seeking support feel unsafe.

### Value Proposition & External API / AI Extension
- **Unified Daily Workflow:** Users log daily mood check-ins, track calming game progress, and reflect in one place with full persistence across sessions.
- **Reduced Friction & Safety:** Age-cohort isolation (`13–17` vs `18+`) and optional Discreet Mode PINs protect user privacy automatically behind the scenes.
- **External AI & API Integration:** In addition to Phase 1 public APIs (Open-Meteo, Mindfulness/Quotable APIs), the backend securely proxies **Google Gemini API** requests for **Aurora AI** without exposing API keys on the frontend.

### Primary Goals & User Stories
- *As a signed-in user,* I want to create, view, update, and delete my daily mood check-ins so I can track emotional patterns over time.
- *As a user playing calming games in Blooms Arcade,* I want my paused game checkpoints and favourites saved to my account so I can resume anytime.
- *As a community member,* I want to join age-appropriate Baraza circles, share Small Wins, and post stories to Chill Space so I can connect safely with peers.
- *As a user seeking reflection,* I want to chat with Aurora AI in Vent, Reflect, or Guide mode with reliable responses and graceful error handling.

## 2. Problem-Solving Process

### Step-by-Step Build Process (SDLC)
1. **Requirements & Relational Schema Design:** Map Phase 1 features to relational tables (`User`, `MoodCheckIn`, `GameSession`, `CommunitySpace`, `CircleMessage`, `SmallWin`, `Story`).
2. **Backend Setup & Database Modeling:** Initialize Node.js/Express + TypeScript (`mainrepo-backend`), configure Prisma ORM with PostgreSQL (Supabase), and add Zod validation.
3. **Authentication & Ownership Controls:** Build `/auth/register`, `/auth/login`, `/auth/refresh`, and `/auth/logout` with Argon2id hashing and `HS256` JWTs. Enforce `req.user.userId` ownership checks and RBAC (`ADMIN`/`MODERATOR`).
4. **CRUD, Pagination & Error Handling:** Implement full CRUD for Mood Check-Ins (`/journal/mood`) and Arcade Sessions (`/arcade/sessions`) with `?page=1&per_page=10` pagination, rate limiting, and safety filtering.
5. **Frontend Integration & Refactoring:** Connect React Native / Expo Web (`main-repo`) via Axios interceptors, add loading/empty/error states, and separate styles into `.styles.js` files.
6. **Testing, Deployment & Documentation:** Run automated tests (`tsx --test`), verify web bundling (`expo export --platform web`), deploy to Render & Vercel, and complete `README.md` docs.

## 3. Timeline and Scope

| Phase | Time Allocation | Key Deliverables & Activities |
| :--- | :--- | :--- |
| **1. Planning & Research** | **Days 1–2** | Finalize ERD & API contract; research JWT refresh rotation, Prisma pagination helpers, and Gemini API backend proxying. |
| **2. Backend Setup & Modeling** | **Days 3–5** | Set up Express + TypeScript + Prisma + Supabase PostgreSQL; implement Auth, User Profile, Mood CRUD, Arcade CRUD, Community endpoints, and pagination. |
| **3. Frontend Structure & Styling** | **Days 6–9** | Wire Phase 1 React/Expo screens to backend APIs; extract inline styles into `.styles.js` files; refine responsive mobile/web layouts. |
| **4. Debugging & Testing** | **Days 10–12** | Run backend security/IDOR/auth tests; test web bundle export; fix UI overflow and cold-start edge cases. |
| **5. README, Presentation & Reflection** | **Days 13–14** | Finalize `README.md` files, verify public GitHub repos and live Vercel/Render deploys, and prepare live walkthrough. |
