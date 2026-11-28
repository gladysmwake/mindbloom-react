-- Additive, idempotent sync for Supabase Postgres.
-- Safe to run when Supabase `public` contains extra tables referencing `auth.users`
-- (avoids Prisma P4002 introspection error from `prisma db push`).

-- 1. User columns added after initial supabase_migration.sql
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "contactVerified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "pushToken" TEXT;

-- Ensure updatedAt helper exists
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS
'BEGIN NEW."updatedAt" = CURRENT_TIMESTAMP; RETURN NEW; END;';

-- 2. OtpCode (6-digit email/phone verification & password reset)
CREATE TABLE IF NOT EXISTS "OtpCode" (
  "id"        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "contact"   TEXT NOT NULL,
  "codeHash"  TEXT NOT NULL,
  "purpose"   TEXT NOT NULL,
  "attempts"  INTEGER NOT NULL DEFAULT 0,
  "used"      BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "OtpCode_contact_purpose_createdAt_idx"
  ON "OtpCode"("contact", "purpose", "createdAt");

-- 3. CircleMessage (Baraza Circle Chat)
CREATE TABLE IF NOT EXISTS "CircleMessage" (
  "id"          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "circleId"    TEXT NOT NULL,
  "userId"      TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "senderName"  TEXT NOT NULL,
  "senderEmoji" TEXT NOT NULL DEFAULT '🌱',
  "text"        TEXT NOT NULL DEFAULT '',
  "voiceNote"   JSONB,
  "replyTo"     JSONB,
  "reactions"   JSONB NOT NULL DEFAULT '{}'::jsonb,
  "edited"      BOOLEAN NOT NULL DEFAULT false,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "CircleMessage_circleId_createdAt_idx"
  ON "CircleMessage"("circleId", "createdAt");
CREATE INDEX IF NOT EXISTS "CircleMessage_userId_idx"
  ON "CircleMessage"("userId");

CREATE OR REPLACE TRIGGER "CircleMessage_updatedAt_trg"
  BEFORE UPDATE ON "CircleMessage"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 4. EventRsvp (Wellness Event RSVPs)
CREATE TABLE IF NOT EXISTS "EventRsvp" (
  "id"        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "eventId"   TEXT NOT NULL,
  "userId"    TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventRsvp_userId_eventId_key" UNIQUE ("userId", "eventId")
);

CREATE INDEX IF NOT EXISTS "EventRsvp_eventId_idx"
  ON "EventRsvp"("eventId");

-- 5. MessageReport (Community Moderation Queue)
CREATE TABLE IF NOT EXISTS "MessageReport" (
  "id"         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "circleId"   TEXT NOT NULL,
  "messageId"  TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason"     TEXT NOT NULL DEFAULT 'safety',
  "details"    TEXT,
  "status"     TEXT NOT NULL DEFAULT 'OPEN',
  "reviewedBy" TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MessageReport_messageId_reporterId_key" UNIQUE ("messageId", "reporterId")
);

CREATE INDEX IF NOT EXISTS "MessageReport_status_createdAt_idx"
  ON "MessageReport"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "MessageReport_circleId_idx"
  ON "MessageReport"("circleId");

CREATE OR REPLACE TRIGGER "MessageReport_updatedAt_trg"
  BEFORE UPDATE ON "MessageReport"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 6. Community spaces (required by the Prisma CommunitySpace model)
CREATE TABLE IF NOT EXISTS "CommunitySpace" (
  "id"                TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "slug"              TEXT NOT NULL UNIQUE,
  "title"             TEXT NOT NULL,
  "category"          TEXT NOT NULL,
  "circlePurpose"     TEXT,
  "description"       TEXT,
  "ageGroup"          TEXT NOT NULL DEFAULT 'all',
  "allowedGenders"    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "issues"            TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "interests"         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "maxMembers"        INTEGER NOT NULL DEFAULT 12,
  "memberCount"       INTEGER NOT NULL DEFAULT 0,
  "activeNow"         INTEGER NOT NULL DEFAULT 0,
  "isSensitive"       BOOLEAN NOT NULL DEFAULT false,
  "requiresSafetyAck" BOOLEAN NOT NULL DEFAULT false,
  "isOverflowCohort"  BOOLEAN NOT NULL DEFAULT false,
  "parentCircleId"    TEXT,
  "cohortNumber"      INTEGER NOT NULL DEFAULT 1,
  "sortOrder"         INTEGER NOT NULL DEFAULT 0,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "CommunitySpace_ageGroup_idx" ON "CommunitySpace"("ageGroup");
CREATE INDEX IF NOT EXISTS "CommunitySpace_slug_idx" ON "CommunitySpace"("slug");

-- 7. Row Level Security
ALTER TABLE "OtpCode"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CircleMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventRsvp"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessageReport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CommunitySpace" ENABLE ROW LEVEL SECURITY;

SELECT 'MindBloom incremental Supabase sync complete.' AS status;
