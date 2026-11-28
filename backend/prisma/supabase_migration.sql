

-- 1. Create enums idempotently; PostgreSQL CREATE TYPE has no IF NOT EXISTS clause.
DO $$ BEGIN
  CREATE TYPE "UserRole" AS ENUM ('GUEST', 'MEMBER', 'PEER_MENTOR', 'MODERATOR', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AgeBand" AS ENUM ('TEEN_13_17', 'YOUNG_ADULT_18_24', 'ADULT_25_PLUS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. User Table
CREATE TABLE IF NOT EXISTS "User" (
  "id"               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "nickname"         TEXT NOT NULL,
  "contact"          TEXT UNIQUE,
  "passwordHash"     TEXT NOT NULL,
  "role"             "UserRole" NOT NULL DEFAULT 'MEMBER',
  "ageBand"          "AgeBand",
  "gender"           "Gender",
  "genderCustom"     TEXT,
  "primaryStruggles" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "avatarId"         TEXT DEFAULT 'avatar-default',
  "bio"              TEXT DEFAULT '',
  "discreetMode"     BOOLEAN NOT NULL DEFAULT false,
  "discreetPhrase"   TEXT DEFAULT 'Study notes & calculus exercises',
  "discreetAppIcon"  TEXT DEFAULT 'calculator',
  "pinHash"          TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "User_contact_idx" ON "User"("contact");

-- Auto-update updatedAt trigger function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS
'BEGIN NEW."updatedAt" = CURRENT_TIMESTAMP; RETURN NEW; END;';

CREATE OR REPLACE TRIGGER "User_updatedAt_trg"
  BEFORE UPDATE ON "User"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 3. Refresh Tokens
CREATE TABLE IF NOT EXISTS "RefreshToken" (
  "id"        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tokenHash" TEXT UNIQUE NOT NULL,
  "userId"    TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "revoked"   BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- 4. Mood Check-In & Telemetry (For AI adaptation & research insights)
CREATE TABLE IF NOT EXISTS "MoodCheckIn" (
  "id"           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"       TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "moodScore"    INTEGER NOT NULL,
  "moodLabel"    TEXT NOT NULL,
  "energyLevel"  INTEGER,
  "triggers"     TEXT[] DEFAULT ARRAY[]::TEXT[],
  "toolsUsed"    TEXT[] DEFAULT ARRAY[]::TEXT[],
  "helpfulRating" INTEGER,
  "note"         TEXT,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "MoodCheckIn_userId_createdAt_idx" ON "MoodCheckIn"("userId", "createdAt");

-- 5. Game Sessions (Blooms Arcade Checkpoints & Saves)
CREATE TABLE IF NOT EXISTS "GameSession" (
  "id"            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"        TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "gameId"        TEXT NOT NULL,
  "gameTitle"     TEXT NOT NULL,
  "currentLevel"  INTEGER NOT NULL DEFAULT 1,
  "score"         INTEGER NOT NULL DEFAULT 0,
  "highScore"     INTEGER NOT NULL DEFAULT 0,
  "statePayload"  JSONB,
  "timeSpentSecs" INTEGER NOT NULL DEFAULT 0,
  "lastPlayedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GameSession_userId_gameId_key" UNIQUE ("userId", "gameId")
);

CREATE INDEX IF NOT EXISTS "GameSession_userId_lastPlayedAt_idx" ON "GameSession"("userId", "lastPlayedAt");

CREATE OR REPLACE TRIGGER "GameSession_updatedAt_trg"
  BEFORE UPDATE ON "GameSession"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 6. Favourite Games
CREATE TABLE IF NOT EXISTS "FavouriteGame" (
  "id"        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"    TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "gameId"    TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FavouriteGame_userId_gameId_key" UNIQUE ("userId", "gameId")
);

CREATE INDEX IF NOT EXISTS "FavouriteGame_userId_idx" ON "FavouriteGame"("userId");

-- 7. Small Wins (Persistent Trophy Vault)
CREATE TABLE IF NOT EXISTS "SmallWin" (
  "id"         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"     TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title"      TEXT NOT NULL,
  "category"   TEXT NOT NULL,
  "cheerCount" INTEGER NOT NULL DEFAULT 0,
  "isPublic"   BOOLEAN NOT NULL DEFAULT false,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "SmallWin_userId_createdAt_idx" ON "SmallWin"("userId", "createdAt");

-- ==============================================================
-- Row Level Security (RLS) - Users can only see their own data
-- ==============================================================
ALTER TABLE "User"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RefreshToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MoodCheckIn"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameSession"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FavouriteGame" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SmallWin"     ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (backend uses service key, so this is safe)
-- Frontend never touches these tables directly

-- Done!
SELECT 'MindBloom database migration complete.' AS status;
