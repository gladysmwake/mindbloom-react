# MindBloom 🌿 — Full-Stack Mental Wellness Sanctuary

> **"Polepole, your pace. A little breathing room, a little more belonging."**

MindBloom is a full-stack digital mental health sanctuary for East African youth (`13–17` and `18+`), combining daily mood check-ins, encrypted on-device journaling, calming mini-games (Blooms Arcade), cohort-isolated peer community circles (Baraza), Chill Space stories & events, and Gemini-powered reflection (Aurora AI).

## 🔗 Repository & Live Deployments
- **Full-Stack GitHub Repository:** https://github.com/gladysmwake/mindbloom-react
- **Live Web App (Vercel):** https://mindbloom-app-two.vercel.app
- **Live Backend API (Render):** https://mainrepo-backend.onrender.com/api/v1/health

## 📁 Repository Structure

```text
mindbloom-fullstack/
├── frontend/          # React Native / Expo Web client (React Navigation, Axios, .styles.js)
├── backend/           # Node.js + Express + TypeScript + Prisma + PostgreSQL REST API
└── docs/              # Project pitch, DrawSQL schema, and architecture notes
```

## 🛠️ Tech Stack
- **Frontend:** React Native, Expo SDK 57, React Navigation v7, Axios, `expo-secure-store`, `expo-audio`, `AsyncStorage`
- **Backend:** Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL (Supabase), Zod, Argon2id, JWT (`HS256`), Server-Sent Events (SSE)
- **External APIs:** Google Gemini API (backend-proxied for Aurora AI), Open-Meteo Weather API, Holistic Care Mindfulness API, Quotable API

## 🚀 Quick Start

### 1. Start the Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env   # Fill in DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, CORS_ORIGIN
npm run db:generate
npm run dev            # Runs at http://localhost:5000/api/v1
```

### 2. Start the Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run web            # Starts Expo Web (defaults to http://localhost:5000/api/v1 in dev)
```

### 3. Run Tests
```bash
cd backend
npm run lint && npm run typecheck && npm run build && npm test
```

## 📚 Detailed Documentation
- [Frontend README](frontend/README.md)
- [Backend README & API Routes](backend/README.md)
- [Project Overview & Architecture Docs](docs/01-PROJECT-OVERVIEW-AND-LINKS.md)
